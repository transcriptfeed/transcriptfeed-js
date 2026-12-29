# transcriptfeed-js

Official zero-dependency TypeScript & JavaScript SDK for the [TranscriptFeed](https://transcriptfeed.com) YouTube Transcript API (v1.0.0).

Built on native `fetch` for Node 18+, Bun, Deno, and Edge runtimes.

- Homepage: <https://transcriptfeed.com>
- API Docs & OpenAPI 3.1: <https://transcriptfeed.com/docs>
- Pricing: <https://transcriptfeed.com/pricing>
- MCP Server Guide: <https://transcriptfeed.com/mcp-guide>
- Dify Marketplace Plugin: <https://marketplace.dify.ai/plugin/transcriptfeed/transcriptfeed>

> TranscriptFeed is an independent API service unaffiliated with Google LLC or YouTube.

## Installation

Install from GitHub (`v0.1.0`), npm (`transcriptfeed`), or JSR (`@transcriptfeed/transcriptfeed`) once published:

```bash
npm install github:transcriptfeed/transcriptfeed-js#v0.1.0
```

Requires Node 18+ (or Bun / Deno / Edge with global `fetch`).

## Quickstart

```ts
import { TranscriptFeedClient } from "transcriptfeed";

const client = new TranscriptFeedClient({
  apiKey: process.env.TRANSCRIPTFEED_API_KEY!,
});

const transcript = await client.getTranscript(
  {
    video: "M7lc1UVf-VE",
    lang: "en,auto",
    format: "json",
    strip_noise: true,
    chunk_tokens: 512,
    overlap_tokens: 64,
    include_segments: false,
  },
  { idempotencyKey: "ingest-M7lc1UVf-VE-v1" },
);

console.log(transcript.title, transcript.chunks?.length, transcript.credits_charged);
```

## Covered Endpoints

- `getAccount()` — `GET /v1/account` (`0 cr`)
- `getTranscript()` — `GET /v1/youtube/transcript` (`1 cr` live / `0.5 cr` cached; returns string for `markdown`/`srt`/`text`)
- `batchTranscripts()` — `POST /v1/youtube/transcripts/batch` (mutually exclusive `video_ids`, `playlist`, or `channel`; `0 cr` discovery)
- `getVideo()` — `GET /v1/youtube/video` (`1 cr` live / `0.5 cr` cached)
- `getChannelLatest()` — `GET /v1/youtube/channel/latest` (`0 cr` direct RSS)
- `listChannelVideos()` — `GET /v1/youtube/channel/videos` (`1 cr` live / `0.5 cr` cached)
- `getPlaylist()` — `GET /v1/youtube/playlist` (`1 cr` live / `0.5 cr` cached)
- `searchVideos()` — `GET /v1/youtube/search` (`1 cr` live / `0.5 cr` cached)
- `getComments()` — `GET /v1/youtube/comments` (`1 cr` live / `0.5 cr` cached; `0 cr` when disabled)
- `listMonitors()`, `createMonitor()`, `getMonitor()`, `updateMonitor()`, `deleteMonitor()`, `testMonitor()`, `listMonitorDeliveries()`, `rotateMonitorSecret()` — `/v1/monitors` (Beta, `0.125 cr/poll`)

Pass `authMode: "x-api-key"` to authenticate with `X-API-Key` (the default is `Authorization: Bearer`). Pass `{ idempotencyKey, onResponseMeta, signal }` on any call.

## Error Handling

Non-2xx responses throw `TranscriptFeedError` with `statusCode`, `code`, `message`, `requestId`, `creditsCharged`, `operationId`, `retryAfter`, `availableLanguages`, `details`, `upgradeUrl`, `creditsRemaining`, and `recommendedPack`.

- On confirmed non-billed 4xx/5xx responses, `creditsCharged === 0`.
- On unconfirmed billing settlement responses (HTTP `503` or HTTP `409 idempotency_settlement_pending`), `creditsCharged` is `undefined` and `operationId` is populated. Retry safely using the same `idempotencyKey`.

## Pricing Summary

- **Trial:** `100 cr` for 90 days, no card required.
- **Non-expiring PAYG packs:** `$10 / 5K cr` (`$2.00/1K`), `$35 / 25K cr` (`$1.40/1K`), `$110 / 100K cr` (`$1.10/1K`), `$450 / 500K cr` (`$0.90/1K`).
- **Cache hits:** `0.5 cr` (50% discount).
- **Direct RSS & confirmed errors:** `0 cr` on confirmed 4xx/5xx errors and direct `GET /v1/youtube/channel/latest` lookups (within daily caps).
- **Opt-in Whisper STT fallback:** `6 cr/min` (`0.1 cr/s`, 10s minimum, up to 45 min) on paid accounts.
- **Channel Monitors (Beta):** `0.125 cr/poll`.

## Development

```bash
npm run typecheck
npm run build
npm test
```

## License

MIT
