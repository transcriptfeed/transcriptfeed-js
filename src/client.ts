import { parseApiError, parseRetryAfterSeconds } from "./errors.ts";
import type {
  AccountInfoResponse,
  AuthMode,
  BatchTranscriptRequest,
  BatchTranscriptResponse,
  ChannelLatestParams,
  ChannelLatestResponse,
  ChannelMonitor,
  ChannelMonitorWithSecretResponse,
  ChannelVideosParams,
  ChannelVideosResponse,
  CommentsParams,
  CommentsResponse,
  CreateMonitorRequest,
  MonitorDeliveriesParams,
  MonitorDeliveriesResponse,
  MonitorListResponse,
  MonitorTestResponse,
  PlaylistParams,
  PlaylistResponse,
  RequestOptions,
  ResponseMeta,
  SearchVideosParams,
  SearchVideosResponse,
  TranscriptFeedClientOptions,
  TranscriptParams,
  TranscriptResponse,
  UpdateMonitorRequest,
  VideoMetadata,
  VideoParams,
} from "./types.ts";

export const DEFAULT_BASE_URL = "https://transcriptfeed.com";
export const VERSION = "0.1.0";
export const DEFAULT_USER_AGENT = `transcriptfeed-js/${VERSION}`;

function parseOptionalNumber(raw: string | null): number | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : undefined;
}

function parseResponseMeta(headers: Headers): ResponseMeta {
  return {
    requestId: headers.get("X-Request-Id") ?? "",
    cache: headers.get("X-Cache") ?? "",
    cacheAgeSeconds: parseOptionalNumber(headers.get("X-Cache-Age")),
    creditsUsed: parseOptionalNumber(headers.get("X-Credits-Used")),
    creditsRemaining: parseOptionalNumber(headers.get("X-Credits-Remaining")),
    rateLimitLimit: parseOptionalNumber(headers.get("X-RateLimit-Limit")),
    rateLimitRemaining: parseOptionalNumber(headers.get("X-RateLimit-Remaining")),
    rateLimitReset: parseOptionalNumber(headers.get("X-RateLimit-Reset")),
    idempotentReplayed: headers.get("Idempotent-Replayed")?.trim().toLowerCase() === "true",
    retryAfter: parseRetryAfterSeconds(headers.get("Retry-After")),
  };
}

function appendQuery(
  url: URL,
  params: Record<string, string | number | boolean | undefined>,
): void {
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) continue;
    if (typeof value === "string") {
      const trimmed = value.trim();
      if (trimmed) url.searchParams.set(key, trimmed);
    } else {
      url.searchParams.set(key, String(value));
    }
  }
}

function validateMonitorId(monitorId: string): string {
  const trimmed = monitorId.trim();
  if (!trimmed) {
    throw new Error("transcriptfeed: monitorId is required");
  }
  return encodeURIComponent(trimmed);
}

/** Zero-dependency fetch client for the TranscriptFeed YouTube Transcript API. */
export class TranscriptFeedClient {
  readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly authMode: AuthMode;
  private readonly timeoutMs: number;
  private readonly userAgent: string;
  private readonly fetchImpl: typeof globalThis.fetch;

  constructor(options: TranscriptFeedClientOptions) {
    this.apiKey = options.apiKey.trim();
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).trim().replace(/\/+$/, "") || DEFAULT_BASE_URL;
    this.authMode = options.authMode ?? "bearer";
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.userAgent = options.userAgent?.trim() || DEFAULT_USER_AGENT;
    this.fetchImpl = options.fetch ?? globalThis.fetch;
  }

  /** GET /v1/account — Inspect balance, rate tier, and STT availability (0 credits). */
  getAccount(options?: RequestOptions): Promise<AccountInfoResponse> {
    return this.requestJson<AccountInfoResponse>("GET", "/v1/account", undefined, undefined, options);
  }

  /**
   * GET /v1/youtube/transcript — Fetch a timestamped transcript or RAG chunks.
   * Returns a string when `format` is `"markdown"`, `"srt"`, or `"text"`.
   */
  async getTranscript(
    params: TranscriptParams & { format: "markdown" | "srt" | "text" },
    options?: RequestOptions,
  ): Promise<string>;
  async getTranscript(
    params: TranscriptParams & { format?: "json" },
    options?: RequestOptions,
  ): Promise<TranscriptResponse>;
  async getTranscript(
    params: TranscriptParams,
    options?: RequestOptions,
  ): Promise<TranscriptResponse | string>;
  async getTranscript(
    params: TranscriptParams,
    options?: RequestOptions,
  ): Promise<TranscriptResponse | string> {
    if (!params.video.trim()) {
      throw new Error("transcriptfeed: video is required");
    }
    const response = await this.execute(
      "GET",
      "/v1/youtube/transcript",
      {
        video: params.video,
        lang: params.lang,
        format: params.format,
        strip_noise: params.strip_noise,
        include_timestamps: params.include_timestamps,
        chunk_tokens: params.chunk_tokens,
        overlap_tokens: params.overlap_tokens,
        include_segments: params.include_segments,
        stt_fallback: params.stt_fallback,
        fresh: params.fresh,
      },
      undefined,
      options,
    );
    const contentType = response.headers.get("Content-Type")?.toLowerCase() ?? "";
    if (!contentType.includes("application/json")) {
      return response.text();
    }
    return (await response.json()) as TranscriptResponse;
  }

  /** POST /v1/youtube/transcripts/batch — Batch up to 100 videos by video_ids, playlist, or channel. */
  batchTranscripts(
    body: BatchTranscriptRequest,
    options?: RequestOptions,
  ): Promise<BatchTranscriptResponse> {
    const sources = [
      "video_ids" in body && Array.isArray(body.video_ids) && body.video_ids.length > 0,
      "playlist" in body && typeof body.playlist === "string" && body.playlist.trim().length > 0,
      "channel" in body && typeof body.channel === "string" && body.channel.trim().length > 0,
    ].filter(Boolean).length;
    if (sources !== 1) {
      throw new Error("transcriptfeed: exactly one of video_ids, playlist, or channel is required");
    }
    return this.requestJson<BatchTranscriptResponse>(
      "POST",
      "/v1/youtube/transcripts/batch",
      undefined,
      body,
      options,
    );
  }

  /** GET /v1/youtube/video — Fetch structured public video metadata. */
  getVideo(params: VideoParams, options?: RequestOptions): Promise<VideoMetadata> {
    if (!params.video.trim()) {
      throw new Error("transcriptfeed: video is required");
    }
    return this.requestJson<VideoMetadata>(
      "GET",
      "/v1/youtube/video",
      { video: params.video, fresh: params.fresh },
      undefined,
      options,
    );
  }

  /** GET /v1/youtube/channel/latest — Latest 15 uploads via Atom RSS (0 credits direct lookup). */
  getChannelLatest(
    params: ChannelLatestParams,
    options?: RequestOptions,
  ): Promise<ChannelLatestResponse> {
    if (!params.channel.trim()) {
      throw new Error("transcriptfeed: channel is required");
    }
    return this.requestJson<ChannelLatestResponse>(
      "GET",
      "/v1/youtube/channel/latest",
      {
        channel: params.channel,
        include_shorts: params.include_shorts,
        fresh: params.fresh,
      },
      undefined,
      options,
    );
  }

  /** GET /v1/youtube/channel/videos — List paginated channel uploads. */
  listChannelVideos(
    params: ChannelVideosParams,
    options?: RequestOptions,
  ): Promise<ChannelVideosResponse> {
    if (!params.channel.trim()) {
      throw new Error("transcriptfeed: channel is required");
    }
    return this.requestJson<ChannelVideosResponse>(
      "GET",
      "/v1/youtube/channel/videos",
      {
        channel: params.channel,
        tab: params.tab,
        sort: params.sort,
        cursor: params.cursor,
        limit: params.limit,
        fresh: params.fresh,
      },
      undefined,
      options,
    );
  }

  /** GET /v1/youtube/playlist — Fetch paginated playlist items. */
  getPlaylist(params: PlaylistParams, options?: RequestOptions): Promise<PlaylistResponse> {
    if (!params.playlist.trim()) {
      throw new Error("transcriptfeed: playlist is required");
    }
    return this.requestJson<PlaylistResponse>(
      "GET",
      "/v1/youtube/playlist",
      {
        playlist: params.playlist,
        cursor: params.cursor,
        limit: params.limit,
        fresh: params.fresh,
      },
      undefined,
      options,
    );
  }

  /** GET /v1/youtube/search — Search public YouTube videos and Shorts. */
  searchVideos(
    params: SearchVideosParams,
    options?: RequestOptions,
  ): Promise<SearchVideosResponse> {
    if (!params.q.trim()) {
      throw new Error("transcriptfeed: q is required");
    }
    return this.requestJson<SearchVideosResponse>(
      "GET",
      "/v1/youtube/search",
      {
        q: params.q,
        type: params.type,
        sort: params.sort,
        upload_date: params.upload_date,
        duration: params.duration,
        cursor: params.cursor,
        limit: params.limit,
        fresh: params.fresh,
      },
      undefined,
      options,
    );
  }

  /** GET /v1/youtube/comments — Fetch paginated top-level public video comments. */
  getComments(params: CommentsParams, options?: RequestOptions): Promise<CommentsResponse> {
    if (!params.video.trim()) {
      throw new Error("transcriptfeed: video is required");
    }
    return this.requestJson<CommentsResponse>(
      "GET",
      "/v1/youtube/comments",
      {
        video: params.video,
        sort: params.sort,
        cursor: params.cursor,
        limit: params.limit,
        fresh: params.fresh,
      },
      undefined,
      options,
    );
  }

  /** GET /v1/monitors — List channel monitors and tier quota limits (0 credits). */
  listMonitors(options?: RequestOptions): Promise<MonitorListResponse> {
    return this.requestJson<MonitorListResponse>("GET", "/v1/monitors", undefined, undefined, options);
  }

  /** POST /v1/monitors — Create a channel monitor (Beta) and return its one-time signing_secret. */
  createMonitor(
    body: CreateMonitorRequest,
    options?: RequestOptions,
  ): Promise<ChannelMonitorWithSecretResponse> {
    if (!body.channel.trim()) {
      throw new Error("transcriptfeed: channel is required");
    }
    if (!body.webhook_url.trim()) {
      throw new Error("transcriptfeed: webhook_url is required");
    }
    return this.requestJson<ChannelMonitorWithSecretResponse>(
      "POST",
      "/v1/monitors",
      undefined,
      body,
      options,
    );
  }

  /** GET /v1/monitors/{monitorId} — Get a single channel monitor. */
  getMonitor(monitorId: string, options?: RequestOptions): Promise<ChannelMonitor> {
    return this.requestJson<ChannelMonitor>(
      "GET",
      `/v1/monitors/${validateMonitorId(monitorId)}`,
      undefined,
      undefined,
      options,
    );
  }

  /** PATCH /v1/monitors/{monitorId} — Update channel monitor settings or webhook URL. */
  updateMonitor(
    monitorId: string,
    body: UpdateMonitorRequest,
    options?: RequestOptions,
  ): Promise<ChannelMonitor> {
    if (Object.keys(body).length === 0) {
      throw new Error("transcriptfeed: at least one field is required to update a monitor");
    }
    return this.requestJson<ChannelMonitor>(
      "PATCH",
      `/v1/monitors/${validateMonitorId(monitorId)}`,
      undefined,
      body,
      options,
    );
  }

  /** DELETE /v1/monitors/{monitorId} — Delete a channel monitor and its delivery history. */
  async deleteMonitor(monitorId: string, options?: RequestOptions): Promise<void> {
    await this.execute(
      "DELETE",
      `/v1/monitors/${validateMonitorId(monitorId)}`,
      undefined,
      undefined,
      options,
    );
  }

  /** POST /v1/monitors/{monitorId}/test — Send a signed monitor.test webhook (0 credits). */
  testMonitor(monitorId: string, options?: RequestOptions): Promise<MonitorTestResponse> {
    return this.requestJson<MonitorTestResponse>(
      "POST",
      `/v1/monitors/${validateMonitorId(monitorId)}/test`,
      undefined,
      undefined,
      options,
    );
  }

  /** GET /v1/monitors/{monitorId}/deliveries — List cursor-paginated webhook deliveries. */
  listMonitorDeliveries(
    monitorId: string,
    params?: MonitorDeliveriesParams,
    options?: RequestOptions,
  ): Promise<MonitorDeliveriesResponse> {
    return this.requestJson<MonitorDeliveriesResponse>(
      "GET",
      `/v1/monitors/${validateMonitorId(monitorId)}/deliveries`,
      params
        ? {
            limit: params.limit,
            cursor: params.cursor,
          }
        : undefined,
      undefined,
      options,
    );
  }

  /** POST /v1/monitors/{monitorId}/rotate-secret — Rotate the HMAC-SHA256 signing secret. */
  rotateMonitorSecret(
    monitorId: string,
    options?: RequestOptions,
  ): Promise<ChannelMonitorWithSecretResponse> {
    return this.requestJson<ChannelMonitorWithSecretResponse>(
      "POST",
      `/v1/monitors/${validateMonitorId(monitorId)}/rotate-secret`,
      undefined,
      undefined,
      options,
    );
  }

  private async requestJson<T>(
    method: string,
    path: string,
    query: Record<string, string | number | boolean | undefined> | undefined,
    body: unknown,
    options?: RequestOptions,
  ): Promise<T> {
    const response = await this.execute(method, path, query, body, options);
    return (await response.json()) as T;
  }

  private async execute(
    method: string,
    path: string,
    query: Record<string, string | number | boolean | undefined> | undefined,
    body: unknown,
    options?: RequestOptions,
  ): Promise<Response> {
    const url = new URL(`${this.baseUrl}${path}`);
    if (query) {
      appendQuery(url, query);
    }

    const headers = new Headers();
    if (this.apiKey) {
      if (this.authMode === "x-api-key") {
        headers.set("X-API-Key", this.apiKey);
      } else {
        headers.set("Authorization", `Bearer ${this.apiKey}`);
      }
    }
    headers.set("User-Agent", this.userAgent);
    if (body !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    if (options?.idempotencyKey?.trim()) {
      headers.set("Idempotency-Key", options.idempotencyKey.trim());
    }
    if (options?.headers) {
      for (const [k, v] of Object.entries(options.headers)) {
        headers.set(k, v);
      }
    }

    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onAbort = () => controller.abort(options?.signal?.reason);
    if (options?.signal) {
      if (options.signal.aborted) {
        controller.abort(options.signal.reason);
      } else {
        options.signal.addEventListener("abort", onAbort, { once: true });
      }
    }
    if (this.timeoutMs > 0) {
      timer = setTimeout(() => controller.abort(new Error("Request timed out")), this.timeoutMs);
    }

    try {
      const response = await this.fetchImpl(url, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });

      options?.onResponseMeta?.(parseResponseMeta(response.headers));

      if (!response.ok) {
        const rawBody = await response.text();
        throw parseApiError(response, rawBody);
      }
      return response;
    } finally {
      if (timer !== undefined) clearTimeout(timer);
      if (options?.signal) {
        options.signal.removeEventListener("abort", onAbort);
      }
    }
  }
}
