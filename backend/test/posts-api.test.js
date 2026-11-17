import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { once } from "node:events";
import { POST_FIELDS, normalizeOfficialPost, normalizeOfficialResponse, normalizeSamplePost } from "../normalizer.js";
import { createOfficialClient, OfficialSearchError, OFFICIAL_SEARCH_URL } from "../official-client.js";
import { createPostsService, loadSamplePosts } from "../posts-service.js";
import { createApiServer } from "../server.js";
import { readConfig } from "../config.js";

const testSecret = randomUUID(); // Ephemeral mock credential, never a real Access Secret.
const config = readConfig({});
const samples = loadSamplePosts();
function item(id = "official-answer-1", overrides = {}) {
  return {
    ContentID: id,
    ContentType: "Answer",
    Title: "如何学习 <em>Node.js</em>？",
    Headline: "公开签名",
    ContentText: "只使用官方 <em>摘要</em> &amp; 来源。",
    Url: `https://www.zhihu.com/answer/${id}?utm_source=openapi`,
    AuthorName: "公开作者",
    AuthorAvatar: "https://picx.zhimg.com/example.jpg",
    VoteUpCount: "12",
    CommentCount: 3,
    CreateTime: Date.parse("2025-01-01T00:00:00Z") / 1000,
    EditTime: Date.parse("2025-02-01T00:00:00Z") / 1000,
    AuthorBadge: "must not leak",
    CommentInfoList: [{ Content: "not part of the contract" }],
    ...overrides,
  };
}
function payload(items = [item()]) {
  return { Code: 0, Message: "success", Data: { Items: items, HasMore: false } };
}
function officialService(fetchImpl, options = {}) {
  return createPostsService({
    officialClient: createOfficialClient({ accessSecret: testSecret, fetchImpl, timeoutMs: 100 }),
    hasCredentials: true,
    samplePosts: samples,
    ...options,
  });
}
function assertSchema(post, isSample) {
  assert.deepEqual(Object.keys(post), POST_FIELDS);
  for (const field of POST_FIELDS.filter((key) => !["tags", "isSample", "voteUpCount", "commentCount"].includes(key))) {
    assert.equal(typeof post[field], "string", field);
  }
  assert.equal(typeof post.voteUpCount, "number");
  assert.equal(typeof post.commentCount, "number");
  assert.ok(Array.isArray(post.tags));
  assert.ok(post.tags.every((tag) => typeof tag === "string"));
  assert.equal(post.isSample, isSample);
}
async function startServer(t, service, serverConfig = config) {
  const server = createApiServer({ config: serverConfig, service });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(async () => {
    const closed = new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    server.closeAllConnections();
    await closed;
  });
  return `http://127.0.0.1:${server.address().port}`;
}

test("the 14 fields match the unmodified shared contract and sample data", () => {
  const contract = readFileSync(new URL("../../docs/原帖数据包.md", import.meta.url), "utf8");
  const example = JSON.parse(contract.match(/```json\s*([\s\S]*?)```/)[1]);
  assert.deepEqual(POST_FIELDS, Object.keys(example));
  assert.equal(samples.length, 6);
  samples.forEach((post) => assertSchema(post, true));
});

test("official PascalCase JSON maps to exactly 14 fields and plain-text summary", () => {
  const post = normalizeOfficialPost(item());
  assertSchema(post, false);
  assert.equal(post.contentType, "answer");
  assert.equal(post.title, "如何学习 Node.js？");
  assert.equal(post.summary, "只使用官方 摘要 & 来源。");
  assert.equal(post.headline, "公开签名");
  assert.equal(post.voteUpCount, 12);
  assert.equal(post.createTime, "2025-01-01T00:00:00.000Z");
  assert.equal(post.editTime, "2025-02-01T00:00:00.000Z");
  assert.match(post.url, /utm_source=openapi$/);
  assert.deepEqual(post.tags, []);
});

test("missing optional metadata stays empty, counters are safe, no inferred content", () => {
  const post = normalizeOfficialPost(item("x", {
    Headline: null, AuthorAvatar: "javascript:alert(1)", CreateTime: null,
    EditTime: "invalid", VoteUpCount: -9, CommentCount: "NaN", Tags: ["not documented"],
  }));
  assertSchema(post, false);
  assert.equal(post.headline, "");
  assert.equal(post.authorAvatar, "");
  assert.equal(post.createTime, "");
  assert.equal(post.editTime, "");
  assert.equal(post.voteUpCount, 0);
  assert.equal(post.commentCount, 0);
  assert.deepEqual(post.tags, []);
});

test("unsafe or missing source identity is rejected rather than fabricated", () => {
  for (const overrides of [
    { ContentID: "" }, { ContentID: Number.MAX_SAFE_INTEGER + 1 },
    { ContentType: "" }, { Url: "javascript:alert(1)" }, { Url: "https://user:password@zhihu.com/" },
  ]) assert.throws(() => normalizeOfficialPost(item("x", overrides)));
  assert.equal(normalizeOfficialPost(item("1903044959663284716")).contentId, "1903044959663284716");
});

test("HTML highlighting and entities become text; sample marker cannot be overridden", () => {
  const post = normalizeSamplePost({ ...samples[0], isSample: false,
    summary: "<script>bad()</script><em>摘要</em>&#x4e2d;&#25991;&nbsp;",
    tags: ["示意", "示意", "<em>标签</em>", null],
  });
  assertSchema(post, true);
  assert.equal(post.summary, "摘要中文");
  assert.deepEqual(post.tags, ["示意", "标签"]);
});

test("official response validation preserves successful empty results and deduplicates IDs", () => {
  assert.deepEqual(normalizeOfficialResponse(payload([])), []);
  assert.equal(normalizeOfficialResponse(payload([item("x"), item("x")] )).length, 1);
  for (const invalid of [null, {}, { Code: 0, Data: {} }, { Code: 20001, Data: { Items: [] } }]) {
    assert.throws(() => normalizeOfficialResponse(invalid));
  }
});

test("official HTTP adapter uses the verified endpoint, encoded Query/Count and server-only headers", async () => {
  let request;
  const client = createOfficialClient({ accessSecret: testSecret, fetchImpl: async (url, options) => {
    request = { url, options };
    return Response.json(payload());
  } });
  const posts = await client.search("Node.js & 中文", 50);
  assert.equal(request.url.origin + request.url.pathname, OFFICIAL_SEARCH_URL);
  assert.equal(request.url.searchParams.get("Query"), "Node.js & 中文");
  assert.equal(request.url.searchParams.get("Count"), "10");
  assert.equal(request.options.method, "GET");
  assert.equal(request.options.redirect, "error");
  assert.equal(request.options.headers.Authorization, `Bearer ${testSecret}`);
  const timestamp = Number(request.options.headers["X-Request-Timestamp"]);
  assert.ok(Math.abs(timestamp * 1000 - Date.now()) < 2000);
  assert.ok(!JSON.stringify(posts).includes(testSecret));
  posts.forEach((post) => assertSchema(post, false));
});

test("missing credentials cause no official request", async () => {
  let called = false;
  const client = createOfficialClient({ accessSecret: "", fetchImpl: () => { called = true; } });
  await assert.rejects(client.search("开店", 10), { reason: "missing_credentials" });
  assert.equal(called, false);
  const service = createPostsService({ officialClient: client, hasCredentials: false });
  const result = await service.search("开店", 2);
  assert.equal(result.posts.length, 2);
  assert.equal(result.meta.mode, "sample");
  assert.equal(result.meta.fallbackReason, "missing_credentials");
  assert.equal(called, false);
  result.posts.forEach((post) => assertSchema(post, true));
});

for (const [reason, fetchImpl] of [
  ["http_error", async () => new Response(testSecret, { status: 401 })],
  ["api_error", async () => Response.json({ Code: 20001, Message: testSecret })],
  ["network_error", async () => { throw new Error(testSecret); }],
  ["invalid_response", async () => new Response("not JSON")],
  ["invalid_response", async () => Response.json({ Code: 0, Data: {} })],
  ["invalid_response", async () => Response.json(payload([item("", {})]))],
  ["invalid_response", async () => new Response("large", { headers: { "content-length": "3000000" } })],
]) {
  test(`official failure falls back with sanitized reason: ${reason}`, async () => {
    const service = officialService(fetchImpl);
    const result = await service.search("开店", 3);
    assert.equal(result.meta.mode, "sample");
    assert.equal(result.meta.fallbackReason, reason);
    assert.equal(result.posts.length, 3);
    result.posts.forEach((post) => assertSchema(post, true));
    assert.equal(service.health().mode, "sample");
    assert.ok(!JSON.stringify(result).includes(testSecret));
  });
}

test("official timeout aborts and falls back without hanging", async () => {
  const client = createOfficialClient({ accessSecret: testSecret, timeoutMs: 20,
    fetchImpl: (_url, { signal }) => new Promise((_resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("test guard")), 1000);
      signal.addEventListener("abort", () => { clearTimeout(timer); reject(signal.reason); }, { once: true });
    }),
  });
  const service = createPostsService({ officialClient: client, hasCredentials: true });
  const result = await service.search("开店", 2);
  assert.equal(result.meta.fallbackReason, "timeout");
  assert.equal(result.meta.mode, "sample");
});

test("successful official empty list does not fabricate sample results", async () => {
  const service = officialService(async () => Response.json(payload([])));
  const result = await service.search("开店", 10);
  assert.deepEqual(result.posts, []);
  assert.equal(result.meta.mode, "official");
  assert.equal(service.health().mode, "official");
});

test("sample search filters keywords, title phrases, tags and unmatched queries", async () => {
  const service = createPostsService({ hasCredentials: false });
  assert.equal((await service.search("完全不相关的天文学关键词", 10)).posts.length, 0);
  assert.equal((await service.search("手里有50万，要不要辞职去开店？", 10)).posts.length, 6);
  assert.equal((await service.search("不同看法", 10)).posts.length, 3);
  assert.equal((await service.search("开店 风险", 10)).posts.length, 3);
  assert.equal((await service.search("！！！", 10)).posts.length, 0);
});

test("related results exclude current source BEFORE applying sample limit", async () => {
  const service = createPostsService({ hasCredentials: false });
  const result = await service.search("开店", 5, samples[0].contentId);
  assert.equal(result.posts.length, 5);
  assert.ok(result.posts.every((post) => post.contentId !== samples[0].contentId));
});

test("official related retrieves one extra candidate and caches original source", async () => {
  let requestedCount;
  const service = officialService(async (url) => {
    requestedCount = url.searchParams.get("Count");
    return Response.json(payload([item("original"), item("other-1"), item("other-2")]));
  });
  const result = await service.search("Node", 2, "original");
  assert.equal(requestedCount, "3");
  assert.deepEqual(result.posts.map((post) => post.contentId), ["other-1", "other-2"]);
  assertSchema(service.getPost("original").post, false);
});

test("health recovers after failure; detail mode reflects its own data source", async () => {
  let failing = true;
  const service = officialService(async () => {
    if (failing) throw new Error("offline");
    return Response.json(payload());
  });
  assert.equal(service.health().mode, "official");
  await service.search("开店", 10);
  assert.equal(service.health().mode, "sample");
  failing = false;
  await service.search("Node", 10);
  assert.equal(service.health().mode, "official");
  assert.equal(service.getPost(samples[0].contentId).meta.mode, "sample");
  assert.equal(service.getPost("official-answer-1").meta.mode, "official");
});

test("recent cache is bounded, expiring, mutation-safe and never downgraded by sample fallback", async () => {
  let clock = 1000;
  let ids = [samples[0].contentId, "old"];
  let failing = false;
  const service = officialService(async () => {
    if (failing) throw new OfficialSearchError("network_error");
    return Response.json(payload(ids.map((id) => item(id))));
  }, { cacheMaxEntries: 2, cacheTtlMs: 100, now: () => clock });
  const result = await service.search("Node", 2);
  result.posts[0].summary = "mutated";
  assert.notEqual(service.getPost(samples[0].contentId).post.summary, "mutated");
  failing = true;
  await service.search("开店", 1);
  // The bound can evict entries during a fallback; a single-item sample fixture
  // below verifies that a retained official ID is never overwritten.
  ids = ["new-1", "new-2"];
  failing = false;
  await service.search("Node", 2);
  assert.equal(service.getPost("old"), null);
  clock += 101;
  assert.equal(service.getPost("new-1"), null);
  assert.equal(service.getPost(samples[0].contentId).meta.mode, "sample");
  const collision = officialService(async () => {
    if (failing) throw new Error("offline");
    return Response.json(payload([item(samples[0].contentId)]));
  }, { samplePosts: [samples[0]] });
  await collision.search("Node", 1);
  failing = true;
  await collision.search("开店", 1);
  assert.equal(collision.getPost(samples[0].contentId).meta.mode, "official");
});

test("HTTP search, related, detail and health share one API envelope and CORS", async (t) => {
  const base = await startServer(t, createPostsService({ hasCredentials: false }));
  const search = await fetch(`${base}/api/posts/search?q=${encodeURIComponent("开店")}`, { headers: { Origin: "chrome-extension://test" } });
  assert.equal(search.status, 200);
  assert.equal(search.headers.get("access-control-allow-origin"), "*");
  assert.match(search.headers.get("content-type"), /application\/json/);
  const result = await search.json();
  assert.equal(result.meta.limit, 10);
  assert.equal(result.meta.returned, 6);
  result.posts.forEach((post) => assertSchema(post, true));
  const related = await (await fetch(`${base}/api/posts/related?q=${encodeURIComponent("开店")}&excludeContentId=${samples[0].contentId}`)).json();
  assert.equal(related.meta.limit, 5);
  assert.equal(related.posts.length, 5);
  assert.ok(related.posts.every((post) => post.contentId !== samples[0].contentId));
  const detail = await (await fetch(`${base}/api/posts/${samples[0].contentId}`)).json();
  assertSchema(detail.post, true);
  const health = await (await fetch(`${base}/api/health`)).json();
  assert.deepEqual(health, { status: "ok", mode: "sample", fallbackReason: "missing_credentials" });
});

test("HTTP detail uses recent official search cache without additional upstream requests", async (t) => {
  let calls = 0;
  const service = officialService(async () => { calls++; return Response.json(payload()); });
  const base = await startServer(t, service);
  await fetch(`${base}/api/posts/search?q=Node`);
  const response = await fetch(`${base}/api/posts/official-answer-1`);
  assert.equal(response.status, 200);
  const result = await response.json();
  assertSchema(result.post, false);
  assert.equal(result.meta.mode, "official");
  assert.equal(calls, 1);
  assert.ok(!JSON.stringify(result).includes(testSecret));
});

test("HTTP invalid parameters, defaults, clamping, missing posts and unknown routes", async (t) => {
  const base = await startServer(t, createPostsService({ hasCredentials: false }));
  for (const route of [
    "/api/posts/search", "/api/posts/search?q=", "/api/posts/search?q=x&limit=0",
    "/api/posts/search?q=x&limit=-1", "/api/posts/search?q=x&limit=1.5", "/api/posts/search?q=x&limit=abc",
    "/api/posts/search?q=x&limit=", "/api/posts/search?q=x&q=y", "/api/posts/search?q=x&limit=1&limit=2",
    `/api/posts/search?q=${"x".repeat(301)}`, "/api/posts/related?q=x&excludeContentId=",
    "/api/posts/%ZZ", "/api/posts/evil%2Fid",
  ]) assert.equal((await fetch(base + route)).status, 400, route);
  const clamped = await (await fetch(`${base}/api/posts/search?q=x&limit=99`)).json();
  assert.equal(clamped.meta.limit, 10);
  for (const route of ["/api/posts/missing", "/unknown", "/.env", "/backend/.env", "/web/index.html"]) {
    assert.equal((await fetch(base + route)).status, 404, route);
  }
  const post = await fetch(`${base}/api/posts/search?q=x`, { method: "POST" });
  assert.equal(post.status, 405);
  assert.equal(post.headers.get("allow"), "GET, OPTIONS");
});

test("CORS supports preflight/private network and optional explicit origin allowlist", async (t) => {
  const base = await startServer(t, createPostsService({ hasCredentials: false }), {
    ...config, corsOrigins: ["http://localhost:5173", "chrome-extension://test"],
  });
  const preflight = await fetch(`${base}/api/posts/search`, {
    method: "OPTIONS", headers: { Origin: "chrome-extension://test", "Access-Control-Request-Private-Network": "true" },
  });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get("access-control-allow-origin"), "chrome-extension://test");
  assert.equal(preflight.headers.get("access-control-allow-private-network"), "true");
  assert.equal(preflight.headers.get("access-control-allow-methods"), "GET, OPTIONS");
  assert.equal(await preflight.text(), "");
  const blocked = await fetch(`${base}/api/health`, { headers: { Origin: "https://untrusted.example" } });
  assert.equal(blocked.headers.get("access-control-allow-origin"), null);
  assert.equal(blocked.headers.get("vary"), "Origin");
});

test("unexpected internal errors return sanitized JSON, not raw exceptions", async (t) => {
  const base = await startServer(t, { search: async () => { throw new Error(testSecret); } });
  const response = await fetch(`${base}/api/posts/search?q=x`);
  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), { error: { code: "internal_error", message: "Unable to process request" } });
});

test("small cache prioritizes returned related posts over excluded candidates", async () => {
  const service = officialService(async () => Response.json(payload([item("returned"), item("excluded")])), {
    cacheMaxEntries: 1,
  });
  const result = await service.search("Node", 1, "excluded");
  assert.equal(result.posts[0].contentId, "returned");
  assertSchema(service.getPost("returned").post, false);
});

test("explicit CORS allowlist rejects untrusted searches before consuming official quota", async (t) => {
  let calls = 0;
  const service = officialService(async () => { calls++; return Response.json(payload()); });
  const base = await startServer(t, service, { ...config, corsOrigins: ["http://localhost:5173"] });
  const denied = await fetch(`${base}/api/posts/search?q=Node`, { headers: { Origin: "https://untrusted.example" } });
  assert.equal(denied.status, 403);
  assert.equal(calls, 0);
  const preflight = await fetch(`${base}/api/posts/search`, {
    method: "OPTIONS", headers: { Origin: "https://untrusted.example", "Access-Control-Request-Private-Network": "true" },
  });
  assert.equal(preflight.status, 403);
  assert.equal(preflight.headers.get("access-control-allow-private-network"), null);
});

test("streamed oversized official body falls back without relying on content-length", async () => {
  const service = officialService(async () => new Response(new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(1024 * 1024));
      controller.enqueue(new Uint8Array(1024 * 1024 + 1));
      controller.close();
    },
  })));
  const result = await service.search("开店", 1);
  assert.equal(result.meta.mode, "sample");
  assert.equal(result.meta.fallbackReason, "invalid_response");
});

test("timeout applies while reading official response body after headers arrive", async () => {
  const client = createOfficialClient({ accessSecret: testSecret, timeoutMs: 20,
    fetchImpl: async (_url, { signal }) => new Response(new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"Code":0'));
        const timer = setTimeout(() => controller.error(new Error("test guard")), 1000);
        signal.addEventListener("abort", () => { clearTimeout(timer); controller.error(signal.reason); }, { once: true });
      },
    })),
  });
  const service = createPostsService({ officialClient: client, hasCredentials: true });
  assert.equal((await service.search("开店", 1)).meta.fallbackReason, "timeout");
});

test("configuration keeps established secret naming and validates tunable limits", () => {
  assert.equal(config.port, 3000);
  assert.equal(config.host, "127.0.0.1");
  assert.equal(config.accessSecret, "");
  assert.deepEqual(config.corsOrigins, ["*"]);
  assert.equal(readConfig({ ZHIHU_ACCESS_SECRET: ` ${testSecret} ` }).accessSecret, testSecret);
  for (const env of [{ PORT: "abc" }, { PORT: "0" }, { ZHIHU_TIMEOUT_MS: "-1" }, { POST_CACHE_MAX_ENTRIES: "0" }]) {
    assert.throws(() => readConfig(env));
  }
});
