export type TranscriptFormat = "json" | "markdown" | "srt" | "text";
export type ChannelTab = "videos" | "shorts" | "streams";
export type ChannelSort = "latest" | "popular" | "oldest";
export type SearchType = "video" | "shorts";
export type SearchSort = "relevance" | "views";
export type SearchUploadDate = "hour" | "today" | "week" | "month" | "year";
export type SearchDuration = "short" | "medium" | "long";
export type CommentsSort = "top" | "newest";
export type AuthMode = "bearer" | "x-api-key";

export interface ResponseMeta {
  requestId: string;
  cache: string;
  cacheAgeSeconds?: number;
  creditsUsed?: number;
  creditsRemaining?: number;
  rateLimitLimit?: number;
  rateLimitRemaining?: number;
  rateLimitReset?: number;
  idempotentReplayed: boolean;
  retryAfter?: number;
}

export interface RequestOptions {
  idempotencyKey?: string;
  signal?: AbortSignal;
  headers?: Record<string, string>;
  onResponseMeta?: (meta: ResponseMeta) => void;
}

export interface TranscriptFeedClientOptions {
  apiKey: string;
  baseUrl?: string;
  authMode?: AuthMode;
  timeoutMs?: number;
  userAgent?: string;
  fetch?: typeof globalThis.fetch;
}

export interface AccountRateLimit {
  qps: number;
  concurrency: number;
  upstream_concurrency?: number;
}

export interface AccountInfoResponse {
  person_id: string;
  email: string;
  tier: string;
  account_tier: "standard" | "internal" | "enterprise";
  balance_credits: number;
  balance_micro_credits: number;
  unsettled_debt_credits?: number;
  unsettled_debt_micro_credits?: number;
  lifetime_purchased_cents: number;
  qualifying_180d_cents?: number;
  entitlement_window_days?: number;
  paid_baseline_active?: boolean;
  daily_free_rss_limit?: number;
  credits_expire: boolean;
  trial_expires_at: string | null;
  rate_limit: AccountRateLimit;
  stt_fallback_enabled: boolean;
  stt_configured: boolean;
  billing_exempt: boolean;
  suspended: boolean;
}

export interface TranscriptCue {
  start: number;
  duration: number;
  text: string;
}

export interface VideoChapter {
  title: string;
  start_seconds: number;
}

export interface TranscriptChunk {
  index: number;
  start: number;
  end: number;
  timestamp_url: string;
  approx_tokens: number;
  chapter_title?: string;
  text: string;
}

export interface TranscriptParams {
  video: string;
  lang?: string;
  format?: TranscriptFormat;
  strip_noise?: boolean;
  include_timestamps?: boolean;
  chunk_tokens?: number;
  overlap_tokens?: number;
  include_segments?: boolean;
  stt_fallback?: boolean;
  fresh?: boolean;
}

export interface TranscriptResponse {
  video_id: string;
  title: string;
  channel: string;
  channel_id?: string;
  language: string;
  requested_language?: string;
  transcript_source: "native_caption" | "auto_caption" | "stt_fallback";
  duration_seconds: number;
  format: TranscriptFormat;
  segments?: TranscriptCue[];
  chunks?: TranscriptChunk[];
  content?: string;
  available_languages?: string[];
  chapters?: VideoChapter[];
  cached: boolean;
  cache_age_seconds?: number;
  stt_billed_seconds?: number;
  credits_charged: number;
}

export interface SharedBatchTranscriptOptions {
  lang?: string;
  format?: TranscriptFormat;
  strip_noise?: boolean;
  include_timestamps?: boolean;
  chunk_tokens?: number;
  overlap_tokens?: number;
  include_segments?: boolean;
  stt_fallback?: boolean;
  max_stt_credits?: number;
  fresh?: boolean;
}

export type BatchTranscriptRequest =
  | ({ video_ids: string[] } & SharedBatchTranscriptOptions)
  | ({ playlist: string; limit?: number } & SharedBatchTranscriptOptions)
  | ({
      channel: string;
      tab?: ChannelTab;
      sort?: ChannelSort;
      limit?: number;
    } & SharedBatchTranscriptOptions);

export interface BatchItemError {
  code: string;
  message: string;
  available_languages?: string[];
}

export interface BatchTranscriptItem {
  video_id: string;
  status: "ok" | "error";
  transcript?: TranscriptResponse;
  error?: BatchItemError;
  cached: boolean;
  credits_charged: number;
}

export interface BatchSourceMetadata {
  type: "video_ids" | "playlist" | "channel";
  id?: string;
  title?: string;
  tab?: ChannelTab;
  sort?: ChannelSort;
  truncated?: boolean;
}

export interface BatchSummary {
  total: number;
  succeeded: number;
  failed: number;
  cached: number;
}

export interface BatchTranscriptResponse {
  results: BatchTranscriptItem[];
  summary: BatchSummary;
  format: TranscriptFormat;
  source?: BatchSourceMetadata;
  credits_charged: number;
}

export interface VideoParams {
  video: string;
  fresh?: boolean;
}

export interface VideoMetadata {
  video_id: string;
  title: string;
  description?: string;
  channel_id: string;
  channel_title: string;
  published_at: string | null;
  duration_seconds: number;
  view_count: number | null;
  thumbnail_url?: string;
  available_languages: string[];
  chapters: VideoChapter[];
  cached: boolean;
  cache_age_seconds?: number;
  credits_charged: number;
}

export interface ChannelLatestParams {
  channel: string;
  include_shorts?: boolean;
  fresh?: boolean;
}

export interface ChannelLatestItem {
  video_id: string;
  title: string;
  url: string;
  published_at: string;
  updated_at?: string;
  description?: string;
  thumbnail_url?: string;
  view_count?: number;
  like_count_estimate?: number;
  is_short: boolean;
}

export interface ChannelLatestResponse {
  channel_id: string;
  handle?: string;
  title?: string;
  count: number;
  fetched_at: string;
  items: ChannelLatestItem[];
  cached: boolean;
  cache_age_seconds?: number;
  credits_charged: number;
}

export interface ChannelVideosParams {
  channel: string;
  tab?: ChannelTab;
  sort?: ChannelSort;
  cursor?: string;
  limit?: number;
  fresh?: boolean;
}

export interface ChannelVideoItem {
  video_id: string;
  title: string;
  channel_id?: string;
  channel_title?: string;
  published_text?: string;
  duration_seconds?: number;
  duration_text?: string;
  view_count?: number;
  view_count_text?: string;
  thumbnail_url?: string;
}

export interface ChannelVideosResponse {
  channel_id: string;
  handle?: string;
  title?: string;
  tab?: ChannelTab;
  sort?: ChannelSort;
  items: ChannelVideoItem[];
  next_cursor: string | null;
  has_more: boolean;
  cached: boolean;
  cache_age_seconds?: number;
  credits_charged: number;
}

export interface PlaylistParams {
  playlist: string;
  cursor?: string;
  limit?: number;
  fresh?: boolean;
}

export interface PlaylistVideoItem {
  video_id: string;
  title: string;
  channel_id?: string;
  channel_title?: string;
  published_text?: string;
  duration_seconds?: number;
  duration_text?: string;
  view_count?: number;
  view_count_text?: string;
  thumbnail_url?: string;
  position?: number;
}

export interface PlaylistResponse {
  playlist_id: string;
  title?: string;
  channel_id?: string;
  channel_title?: string;
  item_count?: number;
  items: PlaylistVideoItem[];
  next_cursor: string | null;
  has_more: boolean;
  cached: boolean;
  cache_age_seconds?: number;
  credits_charged: number;
}

export interface SearchVideosParams {
  q: string;
  type?: SearchType;
  sort?: SearchSort;
  upload_date?: SearchUploadDate;
  duration?: SearchDuration;
  cursor?: string;
  limit?: number;
  fresh?: boolean;
}

export interface SearchFilters {
  type: SearchType;
  sort: SearchSort;
  upload_date?: SearchUploadDate;
  duration?: SearchDuration;
}

export interface SearchVideoItem {
  video_id: string;
  title: string;
  channel_id?: string;
  channel_title?: string;
  published_text?: string;
  duration_seconds?: number;
  duration_text?: string;
  view_count?: number;
  view_count_text?: string;
  description_snippet?: string;
  thumbnail_url?: string;
}

export interface SearchVideosResponse {
  query: string;
  filters?: SearchFilters;
  items: SearchVideoItem[];
  next_cursor: string | null;
  has_more: boolean;
  cached: boolean;
  cache_age_seconds?: number;
  credits_charged: number;
}

export interface CommentsParams {
  video: string;
  sort?: CommentsSort;
  cursor?: string;
  limit?: number;
  fresh?: boolean;
}

export interface CommentItem {
  comment_id: string;
  text: string;
  published_text: string;
  author_name: string;
  author_channel_id?: string;
  author_avatar_url?: string;
  author_is_verified: boolean;
  author_is_creator: boolean;
  like_count?: number;
  like_count_text?: string;
  reply_count: number;
  is_pinned: boolean;
  is_hearted: boolean;
}

export interface CommentsResponse {
  video_id: string;
  sort: CommentsSort;
  comments_disabled: boolean;
  total_comment_count: number | null;
  total_comment_count_text?: string;
  items: CommentItem[];
  next_cursor: string | null;
  has_more: boolean;
  cached: boolean;
  cache_age_seconds?: number;
  credits_charged: number;
}

export interface MonitorTierLimits {
  tier: string;
  max_monitors: number;
  min_poll_interval_minutes: number;
  auto_transcript_allowed: boolean;
}

export interface ChannelMonitor {
  id: string;
  channel_id: string;
  channel_handle: string | null;
  channel_title: string | null;
  webhook_url: string;
  signing_secret_prefix: string;
  signing_secret_version: number;
  destination_version: number;
  include_shorts: boolean;
  auto_transcript: boolean;
  transcript_lang: string;
  chunk_tokens: number | null;
  enabled: boolean;
  poll_interval_minutes: number;
  last_polled_at: string | null;
  next_poll_at: string;
  last_error: string | null;
  consecutive_failures: number;
  delivery_consecutive_failures: number;
  circuit_open_until: string | null;
  created_at: string;
  updated_at: string;
}

export interface ChannelMonitorWithSecretResponse {
  monitor: ChannelMonitor;
  signing_secret: string;
}

export interface MonitorListResponse {
  items: ChannelMonitor[];
  limits: MonitorTierLimits;
  active_count: number;
  total_count: number;
}

export interface CreateMonitorRequest {
  channel: string;
  webhook_url: string;
  include_shorts?: boolean;
  auto_transcript?: boolean;
  transcript_lang?: string;
  chunk_tokens?: number | null;
  poll_interval_minutes?: number;
}

export interface UpdateMonitorRequest {
  webhook_url?: string;
  include_shorts?: boolean;
  auto_transcript?: boolean;
  transcript_lang?: string;
  chunk_tokens?: number | null;
  enabled?: boolean;
  poll_interval_minutes?: number;
}

export interface WebhookDelivery {
  id: string;
  monitor_id: string;
  event_type: "video.published" | "monitor.test";
  video_id: string | null;
  destination_version: number;
  status: "preparing" | "pending" | "retrying" | "delivered" | "failed" | "cancelled";
  transcript_status:
    | "not_requested"
    | "available"
    | "captions_unavailable"
    | "insufficient_credits"
    | "plan_ineligible"
    | "upstream_error"
    | "too_large"
    | null;
  http_status: number | null;
  attempts: number;
  next_attempt_at: string | null;
  latency_ms: number | null;
  error_message: string | null;
  payload_summary: Record<string, unknown>;
  created_at: string;
  delivered_at: string | null;
  terminal_at: string | null;
}

export interface MonitorDeliveriesParams {
  limit?: number;
  cursor?: string;
}

export interface MonitorDeliveriesResponse {
  monitor_id: string;
  items: WebhookDelivery[];
  next_cursor: string | null;
  has_more: boolean;
}

export interface MonitorTestResponse {
  delivery: WebhookDelivery;
  delivered: boolean;
  http_status: number | null;
  latency_ms: number | null;
  error_message: string | null;
}
