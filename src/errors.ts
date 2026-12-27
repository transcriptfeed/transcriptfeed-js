export interface TranscriptFeedErrorOptions {
  statusCode: number;
  code?: string;
  message: string;
  requestId?: string;
  creditsCharged?: number;
  operationId?: string;
  retryAfter?: number;
  availableLanguages?: string[];
  details?: Record<string, unknown>;
  upgradeUrl?: string;
  creditsRemaining?: number;
  recommendedPack?: string;
  rawBody?: string;
}

/**
 * Error thrown when the TranscriptFeed API returns an HTTP 4xx/5xx response.
 *
 * `creditsCharged` is `0` on confirmed non-billed errors and `undefined` on
 * unconfirmed billing settlement responses (HTTP 503 and HTTP 409
 * `idempotency_settlement_pending`), where `operationId` identifies the logical
 * billing operation.
 */
export class TranscriptFeedError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly requestId: string;
  readonly creditsCharged?: number;
  readonly operationId?: string;
  readonly retryAfter?: number;
  readonly availableLanguages?: string[];
  readonly details?: Record<string, unknown>;
  readonly upgradeUrl?: string;
  readonly creditsRemaining?: number;
  readonly recommendedPack?: string;
  readonly rawBody: string;

  constructor(options: TranscriptFeedErrorOptions) {
    const label = options.code
      ? `HTTP ${options.statusCode} (${options.code})`
      : `HTTP ${options.statusCode}`;
    super(`transcriptfeed: ${label}: ${options.message}`);
    this.name = "TranscriptFeedError";
    this.statusCode = options.statusCode;
    this.code = options.code ?? "";
    this.requestId = options.requestId ?? "";
    this.creditsCharged = options.creditsCharged;
    this.operationId = options.operationId;
    this.retryAfter = options.retryAfter;
    this.availableLanguages = options.availableLanguages;
    this.details = options.details;
    this.upgradeUrl = options.upgradeUrl;
    this.creditsRemaining = options.creditsRemaining;
    this.recommendedPack = options.recommendedPack;
    this.rawBody = options.rawBody ?? "";
  }
}

export function parseRetryAfterSeconds(raw: string | null): number | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (/^\d+$/.test(trimmed)) {
    const seconds = Number.parseInt(trimmed, 10);
    return Number.isFinite(seconds) && seconds > 0 ? seconds : undefined;
  }
  const dateMs = Date.parse(trimmed);
  if (Number.isFinite(dateMs)) {
    const delta = Math.ceil((dateMs - Date.now()) / 1000);
    return delta > 0 ? delta : undefined;
  }
  return undefined;
}

function parseHeaderNumber(raw: string | null): number | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : undefined;
}

export function parseApiError(response: Response, rawBody: string): TranscriptFeedError {
  let code = "";
  let message = "";
  let requestId = response.headers.get("X-Request-Id") ?? "";
  let creditsCharged: number | undefined;
  let operationId: string | undefined;
  let retryAfter = parseRetryAfterSeconds(response.headers.get("Retry-After"));
  let availableLanguages: string[] | undefined;
  let details: Record<string, unknown> | undefined;
  let upgradeUrl: string | undefined;
  let creditsRemaining: number | undefined;
  let recommendedPack: string | undefined;

  try {
    const parsed = JSON.parse(rawBody) as { error?: Record<string, unknown> };
    const err = parsed?.error;
    if (err && typeof err === "object") {
      if (typeof err.code === "string") code = err.code;
      if (typeof err.message === "string") message = err.message;
      if (typeof err.request_id === "string" && err.request_id) {
        requestId = err.request_id;
      }
      if (typeof err.credits_charged === "number") {
        creditsCharged = err.credits_charged;
      }
      if (typeof err.operation_id === "string") {
        operationId = err.operation_id;
      }
      if (retryAfter === undefined && typeof err.retry_after_seconds === "number" && err.retry_after_seconds > 0) {
        retryAfter = err.retry_after_seconds;
      }
      if (Array.isArray(err.available_languages)) {
        availableLanguages = err.available_languages.map((lang) => String(lang));
      }
      if (err.details && typeof err.details === "object" && !Array.isArray(err.details)) {
        details = err.details as Record<string, unknown>;
      }
      if (typeof err.upgrade_url === "string") {
        upgradeUrl = err.upgrade_url;
      }
      if (typeof err.credits_remaining === "number") {
        creditsRemaining = err.credits_remaining;
      }
      if (typeof err.recommended_pack === "string") {
        recommendedPack = err.recommended_pack;
      }
    }
  } catch {
    // Fall back to raw body or HTTP status text.
  }

  if (creditsCharged === undefined) {
    creditsCharged = parseHeaderNumber(response.headers.get("X-Credits-Used"));
  }
  if (creditsRemaining === undefined) {
    creditsRemaining = parseHeaderNumber(response.headers.get("X-Credits-Remaining"));
  }
  if (!message) {
    message = rawBody.trim() || response.statusText || `HTTP ${response.status}`;
  }

  return new TranscriptFeedError({
    statusCode: response.status,
    code,
    message,
    requestId,
    creditsCharged,
    operationId,
    retryAfter,
    availableLanguages,
    details,
    upgradeUrl,
    creditsRemaining,
    recommendedPack,
    rawBody,
  });
}
