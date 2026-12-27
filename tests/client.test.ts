import assert from "node:assert/strict";
import { test } from "node:test";

import { TranscriptFeedClient, TranscriptFeedError } from "../src/index.ts";

const SAMPLE_MONITOR = {
  id: "mon_1",
  channel_id: "UC_x5XG1OV2P6uZZ5FSM9Ttw",
  channel_handle: "@GoogleDevelopers",
  channel_title: "Google for Developers",
  webhook_url: "https://example.com/hook",
  signing_secret_prefix: "whsec_tf_ab",
  signing_secret_version: 1,
  destination_version: 1,
  include_shorts: true,
  auto_transcript: false,
  transcript_lang: "en,auto",
  chunk_tokens: null,
  enabled: true,
  poll_interval_minutes: 30,
  last_polled_at: null,
  next_poll_at: "2026-01-01T00:30:00Z",
  last_error: null,
  consecutive_failures: 0,
  delivery_consecutive_failures: 0,
  circuit_open_until: null,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

function createMockFetch(): typeof globalThis.fetch {
  return async (input, init) => {
    const url = input instanceof URL ? input : new URL(String(input));
    const method = init?.method ?? "GET";
    const headers = new Headers(init?.headers);

    if (url.pathname === "/v1/account" && method === "GET") {
      assert.equal(headers.get("Authorization"), "Bearer tf_test");
      return Response.json(
        {
          person_id: "per_1",
          email: "dev@example.com",
          tier: "Starter",
          account_tier: "standard",
          balance_credits: 100,
          balance_micro_credits: 100000,
          lifetime_purchased_cents: 1000,
          credits_expire: false,
          trial_expires_at: null,
          rate_limit: { qps: 5, concurrency: 6, upstream_concurrency: 4 },
          stt_fallback_enabled: true,
          stt_configured: true,
          billing_exempt: false,
          suspended: false,
        },
        { headers: { "X-Request-Id": "req_acct", "X-Credits-Used": "0" } },
      );
    }

    if (url.pathname === "/v1/youtube/transcript" && method === "GET") {
      if (url.searchParams.get("format") === "markdown") {
        return new Response("# Demo\n\n[00:00] Hello", {
          headers: { "Content-Type": "text/markdown; charset=utf-8" },
        });
      }
      if (url.searchParams.get("video") === "unconfirmed") {
        return Response.json(
          {
            error: {
              code: "settlement_unconfirmed",
              message: "Retry safely with same Idempotency-Key",
              request_id: "req_503",
              operation_id: "op_999",
            },
          },
          { status: 503 },
        );
      }
      assert.equal(headers.get("Idempotency-Key"), "idem-1");
      assert.equal(url.searchParams.get("chunk_tokens"), "512");
      assert.equal(url.searchParams.get("include_segments"), "false");
      return Response.json(
        {
          video_id: "M7lc1UVf-VE",
          title: "Demo",
          channel: "Google for Developers",
          language: "en",
          transcript_source: "native_caption",
          duration_seconds: 120,
          format: "json",
          chunks: [
            {
              index: 0,
              start: 0,
              end: 30,
              timestamp_url: "https://www.youtube.com/watch?v=M7lc1UVf-VE&t=0s",
              approx_tokens: 18,
              text: "Hello",
            },
          ],
          cached: true,
          credits_charged: 0.5,
        },
        { headers: { "Idempotent-Replayed": "true", "X-Cache": "HIT" } },
      );
    }

    if (url.pathname === "/v1/youtube/transcripts/batch" && method === "POST") {
      const body = JSON.parse(String(init?.body ?? "{}")) as { playlist?: string; limit?: number };
      assert.equal(body.playlist, "PL123");
      assert.equal(body.limit, 10);
      assert.equal(headers.get("Idempotency-Key"), "batch-1");
      return Response.json({
        results: [{ video_id: "M7lc1UVf-VE", status: "ok", cached: true, credits_charged: 0.5 }],
        summary: { total: 1, succeeded: 1, failed: 0, cached: 1 },
        format: "json",
        source: { type: "playlist", id: "PL123" },
        credits_charged: 0.5,
      });
    }

    if (url.pathname === "/v1/youtube/video") {
      if (url.searchParams.get("video") === "limited") {
        return Response.json(
          {
            error: {
              code: "rate_limited",
              message: "Slow down",
              request_id: "req_429",
              credits_charged: 0,
              recommended_pack: "growth_pack",
            },
          },
          { status: 429, headers: { "Retry-After": "5" } },
        );
      }
      return Response.json({
        video_id: "M7lc1UVf-VE",
        title: "Demo",
        channel_id: "UC1",
        channel_title: "Ch",
        published_at: null,
        duration_seconds: 120,
        view_count: 500,
        available_languages: ["en"],
        chapters: [],
        cached: false,
        credits_charged: 1,
      });
    }

    if (url.pathname === "/v1/youtube/channel/latest") {
      return Response.json({
        channel_id: "UC1",
        count: 0,
        fetched_at: "2026-01-01T00:00:00Z",
        items: [],
        cached: false,
        credits_charged: 0,
      });
    }

    if (url.pathname === "/v1/youtube/channel/videos") {
      return Response.json({
        channel_id: "UC1",
        items: [],
        next_cursor: null,
        has_more: false,
        cached: false,
        credits_charged: 1,
      });
    }

    if (url.pathname === "/v1/youtube/playlist") {
      return Response.json({
        playlist_id: "PL123",
        items: [],
        next_cursor: null,
        has_more: false,
        cached: false,
        credits_charged: 1,
      });
    }

    if (url.pathname === "/v1/youtube/search") {
      assert.equal(url.searchParams.get("duration"), "long");
      return Response.json({
        query: "rag",
        items: [],
        next_cursor: null,
        has_more: false,
        cached: false,
        credits_charged: 1,
      });
    }

    if (url.pathname === "/v1/youtube/comments") {
      return Response.json({
        video_id: "M7lc1UVf-VE",
        sort: "top",
        comments_disabled: true,
        total_comment_count: 0,
        items: [],
        next_cursor: null,
        has_more: false,
        cached: false,
        credits_charged: 0,
      });
    }

    if (url.pathname === "/v1/monitors" && method === "GET") {
      return Response.json({
        items: [SAMPLE_MONITOR],
        limits: {
          tier: "Starter",
          max_monitors: 5,
          min_poll_interval_minutes: 30,
          auto_transcript_allowed: true,
        },
        active_count: 1,
        total_count: 1,
      });
    }

    if (url.pathname === "/v1/monitors" && method === "POST") {
      return Response.json(
        { monitor: SAMPLE_MONITOR, signing_secret: "whsec_tf_secret" },
        { status: 201 },
      );
    }

    if (url.pathname === "/v1/monitors/mon_1" && method === "GET") {
      return Response.json(SAMPLE_MONITOR);
    }

    if (url.pathname === "/v1/monitors/mon_1" && method === "PATCH") {
      const payload = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
      assert.equal("chunk_tokens" in payload, true);
      assert.equal(payload.chunk_tokens, null);
      return Response.json(SAMPLE_MONITOR);
    }

    if (url.pathname === "/v1/monitors/mon_1" && method === "DELETE") {
      return new Response(null, { status: 204 });
    }

    if (url.pathname === "/v1/monitors/mon_1/test" && method === "POST") {
      return Response.json(
        {
          delivery: {
            id: "del_1",
            monitor_id: "mon_1",
            event_type: "monitor.test",
            video_id: null,
            destination_version: 1,
            status: "delivered",
            transcript_status: "not_requested",
            http_status: 200,
            attempts: 1,
            next_attempt_at: null,
            latency_ms: 25,
            error_message: null,
            payload_summary: {},
            created_at: "2026-01-01T00:00:00Z",
            delivered_at: "2026-01-01T00:00:00Z",
            terminal_at: "2026-01-01T00:00:00Z",
          },
          delivered: true,
          http_status: 200,
          latency_ms: 25,
          error_message: null,
        },
        { status: 202 },
      );
    }

    if (url.pathname === "/v1/monitors/mon_1/deliveries" && method === "GET") {
      return Response.json({
        monitor_id: "mon_1",
        items: [],
        next_cursor: null,
        has_more: false,
      });
    }

    if (url.pathname === "/v1/monitors/mon_1/rotate-secret" && method === "POST") {
      return Response.json({ monitor: SAMPLE_MONITOR, signing_secret: "whsec_tf_rotated" });
    }

    return Response.json({ error: { code: "not_found", message: url.pathname } }, { status: 404 });
  };
}

test("all endpoints, idempotency, raw formats, and response meta", async () => {
  const client = new TranscriptFeedClient({
    apiKey: "tf_test",
    fetch: createMockFetch(),
  });

  let requestId = "";
  const acct = await client.getAccount({
    onResponseMeta: (meta) => {
      requestId = meta.requestId;
    },
  });
  assert.equal(acct.balance_credits, 100);
  assert.equal(requestId, "req_acct");

  let replayed = false;
  const tr = await client.getTranscript(
    {
      video: "M7lc1UVf-VE",
      lang: "en,auto",
      format: "json",
      strip_noise: true,
      chunk_tokens: 512,
      overlap_tokens: 64,
      include_segments: false,
    },
    {
      idempotencyKey: "idem-1",
      onResponseMeta: (meta) => {
        replayed = meta.idempotentReplayed;
      },
    },
  );
  assert.equal(tr.credits_charged, 0.5);
  assert.equal(replayed, true);

  const md = await client.getTranscript({ video: "M7lc1UVf-VE", format: "markdown" });
  assert.equal(md.startsWith("# Demo"), true);

  const batch = await client.batchTranscripts(
    { playlist: "PL123", limit: 10 },
    { idempotencyKey: "batch-1" },
  );
  assert.equal(batch.summary.succeeded, 1);

  assert.equal((await client.getVideo({ video: "M7lc1UVf-VE" })).duration_seconds, 120);
  assert.equal((await client.getChannelLatest({ channel: "@GoogleDevelopers" })).credits_charged, 0);
  assert.equal((await client.listChannelVideos({ channel: "UC1", tab: "videos" })).has_more, false);
  assert.equal((await client.getPlaylist({ playlist: "PL123", limit: 50 })).playlist_id, "PL123");
  assert.equal((await client.searchVideos({ q: "rag", duration: "long" })).query, "rag");
  assert.equal((await client.getComments({ video: "M7lc1UVf-VE" })).comments_disabled, true);

  assert.equal((await client.listMonitors()).active_count, 1);
  const created = await client.createMonitor({
    channel: "@demo",
    webhook_url: "https://example.com/hook",
  });
  assert.equal(created.signing_secret, "whsec_tf_secret");
  assert.equal((await client.getMonitor("mon_1")).id, "mon_1");
  assert.equal((await client.updateMonitor("mon_1", { chunk_tokens: null })).id, "mon_1");
  assert.equal((await client.testMonitor("mon_1")).delivered, true);
  assert.equal((await client.listMonitorDeliveries("mon_1", { limit: 10 })).monitor_id, "mon_1");
  assert.equal((await client.rotateMonitorSecret("mon_1")).signing_secret, "whsec_tf_rotated");
  await client.deleteMonitor("mon_1");
});

test("typed errors distinguish confirmed zero-charge vs unconfirmed settlement", async () => {
  const client = new TranscriptFeedClient({
    apiKey: "tf_test",
    fetch: createMockFetch(),
  });

  await assert.rejects(
    () => client.getVideo({ video: "limited" }),
    (err: unknown) => {
      assert.ok(err instanceof TranscriptFeedError);
      assert.equal(err.statusCode, 429);
      assert.equal(err.creditsCharged, 0);
      assert.equal(err.retryAfter, 5);
      assert.equal(err.recommendedPack, "growth_pack");
      return true;
    },
  );

  await assert.rejects(
    () => client.getTranscript({ video: "unconfirmed" }),
    (err: unknown) => {
      assert.ok(err instanceof TranscriptFeedError);
      assert.equal(err.statusCode, 503);
      assert.equal(err.creditsCharged, undefined);
      assert.equal(err.operationId, "op_999");
      return true;
    },
  );
});

test("x-api-key auth mode", async () => {
  const client = new TranscriptFeedClient({
    apiKey: "tf_alt",
    authMode: "x-api-key",
    fetch: async (_input, init) => {
      const headers = new Headers(init?.headers);
      assert.equal(headers.get("X-API-Key"), "tf_alt");
      assert.equal(headers.get("Authorization"), null);
      return Response.json({
        items: [],
        limits: {
          tier: "Trial",
          max_monitors: 1,
          min_poll_interval_minutes: 180,
          auto_transcript_allowed: false,
        },
        active_count: 0,
        total_count: 0,
      });
    },
  });
  const res = await client.listMonitors();
  assert.equal(res.limits.tier, "Trial");
});
