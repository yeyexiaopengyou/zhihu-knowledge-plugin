import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { once } from "node:events";
import {
  POST_FIELDS, normalizeOfficialPost, normalizeOfficialResponse, normalizeSamplePost,
  normalizeQuestionAnswer, normalizeQuestionAnswersResponse, questionUrlFromSource,
} from "../normalizer.js";
import { createOfficialClient, OfficialSearchError, OFFICIAL_SEARCH_URL, OFFICIAL_ANSWERS_URL } from "../official-client.js";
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

test("questionnaire entry without trailing slash redirects to the page directory", async (t) => {
  const base = await startServer(t);
  const result = await fetch(base + "/questionnaire?q=test", { redirect: "manual" });
  assert.equal(result.status, 308);
  assert.equal(result.headers.get("location"), "/questionnaire/?q=test");
});

test("questionnaire uses the gateway's configured Zhihu Access Secret", async (t) => {
  for (const accessSecret of ["", testSecret]) {
    const base = await startServer(t, undefined, { ...config, accessSecret });
    const result = await fetch(base + "/api/v1/topic-context/model/status");
    assert.equal(result.status, 200);
    const status = await result.json();
    assert.equal(status.configured, Boolean(accessSecret));
    assert.ok(!JSON.stringify(status).includes(testSecret));
  }
});

test("questionnaire calls Zhida with the dedicated model key when both keys are set", async (t) => {
  const localFetch = globalThis.fetch;
  const modelKey = randomUUID();
  const base = await startServer(t, undefined, { ...config, accessSecret: testSecret, zhidaKey: modelKey });
  const upstream = t.mock.method(globalThis, "fetch", () => new Response(null, { status: 401 }));
  const headers = { "X-Zhitan-Client": "questionnaire", "Content-Type": "application/json" };
  const session = await localFetch(base + "/api/v1/topic-context/session", { method: "POST", headers, body: "{}" });
  headers.Authorization = "Bearer " + (await session.json()).token;
  await localFetch(base + "/api/v1/topic-context/model/resolve", {
    method: "POST", headers, body: JSON.stringify({ query: "深圳午餐怎么选" }),
  });
  assert.equal(upstream.mock.callCount(), 1);
  const [url, request] = upstream.mock.calls[0].arguments;
  assert.equal(url, "https://developer.zhihu.com/v1/chat/completions");
  assert.equal(request.headers.Authorization, "Bearer " + modelKey);
});

test("local app serves its HTML dependencies, cover, font and cursors", async (t) => {
  const base = await startServer(t);
  const page = await fetch(base + "/app/");
  assert.equal(page.status, 200);
  const html = await page.text();
  const assets = new Set(Array.from(html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g), match => match[1]));
  for (const asset of ["fonts/fusion-pixel-12px-zh_hans.woff2", "cursors/pointer.png", "cursors/zoom.png", "data/sample-posts.json"]) assets.add(asset);
  for (const asset of assets) {
    const response = await fetch(new URL(asset, page.url));
    assert.equal(response.status, 200, asset);
    await response.arrayBuffer();
  }
});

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
  ["quota_exhausted", async () => Response.json({ Code: 30002 })],
  ["rate_or_quota_limited", async () => Response.json({ Code: 30001 })],
  ["rate_or_quota_limited", async () => new Response("limited", { status: 429 })],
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

test("results search extends the presentation while legacy detail stays on the post schema", async t => {
  const base = await startServer(t, createPostsService({ hasCredentials: false }));
  const { posts, sort, default_compare_tab } = await (await fetch(base + "/api/posts/search?q=" + encodeURIComponent("开店") + "&sort=votes")).json();
  assert.equal(sort, "votes");
  assert.equal(default_compare_tab, "timeline");
  assert.ok(posts.length);
  assert.ok(posts.every((p,i) => p.summary_title && p.excerpt === p.summary && !Object.hasOwn(p,"match_score") && (!i || posts[i-1].voteUpCount >= p.voteUpCount)));
  assert.equal((await fetch(base + "/api/posts/search?q=test&sort=bad")).status, 400);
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
  assert.equal(preflight.headers.get("access-control-allow-methods"), "GET, POST, OPTIONS");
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

const questionUrl = "https://www.zhihu.com/question/123";
function answerItem(token = "456") {
  return { ContentType: "answer", ContentToken: token, Url: `${questionUrl}/answer/${token}`, Summary: "官方<em>回答摘要</em>" };
}
function answersPayload(items = [answerItem()]) { return { Code: 0, Data: { Items: items, Paging: { IsEnd: false, NextOffset: 2 } } }; }

test("question answers map documented fields only, keeping unknown metadata empty", () => {
  const post = normalizeQuestionAnswer(answerItem(), { questionTitle: "问题标题" });
  assertSchema(post, false);
  assert.equal(post.contentId, "456");
  assert.equal(post.title, "问题标题");
  assert.equal(post.summary, "官方回答摘要");
  assert.equal(post.authorName, "");
  assert.equal(post.voteUpCount, 0);
  assert.equal(post.createTime, "");
  assert.deepEqual(normalizeQuestionAnswersResponse(answersPayload([])), []);
  assert.throws(() => normalizeQuestionAnswer({ ...answerItem(), Summary: "" }));
});

test("answer tokens reconcile to search ContentID by source URL and retain public metadata", () => {
  const known = normalizeOfficialPost(item("-5492477500316978090", { Url: `${questionUrl}/answer/456?utm_source=openapi` }));
  const post = normalizeQuestionAnswer(answerItem(), { knownPosts: [known], questionTitle: "标题" });
  assertSchema(post, false);
  assert.equal(post.contentId, known.contentId);
  assert.equal(post.authorName, known.authorName);
  assert.equal(post.url, known.url);
  assert.equal(post.summary, "官方回答摘要");
});

test("question URL validation rejects external hosts, credentials and non-question paths", () => {
  assert.equal(questionUrlFromSource(`${questionUrl}/answer/456?x=1`), questionUrl);
  for (const url of ["https://evil.example/question/123", "https://www.zhihu.com.evil.example/question/123", "https://u:p@www.zhihu.com/question/123", "https://www.zhihu.com/people/user", "javascript:alert(1)"]) {
    assert.equal(questionUrlFromSource(url), "");
  }
});

test("official HTTP question answers uses canonical QuestionUrl, Offset and Limit", async () => {
  let requested;
  const client = createOfficialClient({ accessSecret: testSecret, fetchImpl: async (url) => {
    requested = url;
    return Response.json(answersPayload());
  } });
  const posts = await client.answers(questionUrl, 99, { questionTitle: "标题" });
  assert.equal(requested.origin + requested.pathname, OFFICIAL_ANSWERS_URL);
  assert.equal(requested.searchParams.get("QuestionUrl"), questionUrl);
  assert.equal(requested.searchParams.get("Offset"), "0");
  assert.equal(requested.searchParams.get("Limit"), "50");
  posts.forEach((post) => assertSchema(post, false));
  await assert.rejects(client.answers("https://evil.example/question/123", 1), { reason: "invalid_question_url" });
});

test("CLI bridge uses argument arrays and process-only env credentials for both abilities", async () => {
  const calls = [];
  const client = createOfficialClient({ accessSecret: testSecret, cliPath: "C:/mock/zhihu-cli.exe", transport: "cli",
    execFileImpl: (file, args, options, callback) => {
      calls.push({ file, args, options });
      callback(null, JSON.stringify(args[0] === "search" ? payload() : answersPayload()));
    },
  });
  await client.search("开店 & $(do-not-execute)", 2);
  await client.answers(questionUrl, 2);
  assert.equal(calls.length, 2);
  assert.deepEqual(calls[0].args.slice(0, 3), ["search", "zhihu", "--query"]);
  assert.deepEqual(calls[1].args.slice(0, 3), ["question", "answers", "--question-url"]);
  for (const call of calls) {
    assert.equal(call.options.shell, false);
    assert.equal(call.options.env.ZHIHU_ACCESS_SECRET, testSecret);
    assert.ok(!JSON.stringify(call.args).includes(testSecret));
    assert.equal(call.options.maxBuffer, 2 * 1024 * 1024);
  }
});

test("no .env credentials never spawn CLI even when a keychain may exist", async () => {
  let called = false;
  const client = createOfficialClient({ accessSecret: "", transport: "cli", cliPath: "C:/mock/cli.exe", execFileImpl: () => { called = true; } });
  await assert.rejects(client.search("开店", 2), { reason: "missing_credentials" });
  const service = createPostsService({ officialClient: client, hasCredentials: false });
  const result = await service.related("开店", 5, samples[0].contentId);
  assert.equal(result.posts.length, 5);
  assert.equal(called, false);
  result.posts.forEach((post) => assertSchema(post, true));
});

for (const [reason, error, output] of [
  ["quota_exhausted", { code: 4 }, { Code: 30002 }],
  ["rate_or_quota_limited", { code: 4 }, { Code: 30001 }],
  ["cli_unavailable", { code: "ENOENT" }, null],
  ["timeout", { killed: true }, null],
  ["invalid_response", null, "not JSON"],
]) test(`CLI failure produces safe sample fallback: ${reason}`, async () => {
  const client = createOfficialClient({ accessSecret: testSecret, transport: "cli", cliPath: "C:/mock/cli.exe",
    execFileImpl: (_file, _args, _options, callback) => callback(error, typeof output === "string" ? output : JSON.stringify(output)),
  });
  const service = createPostsService({ officialClient: client, hasCredentials: true });
  const result = await service.search("开店", 1);
  assert.equal(result.meta.mode, "sample");
  assert.equal(result.meta.fallbackReason, reason);
  assert.ok(!JSON.stringify(result).includes(testSecret));
});

test("related uses cached question, excludes both opaque ID and source token and preserves cache", async () => {
  const known = normalizeOfficialPost(item("opaque-id", { Url: `${questionUrl}/answer/456?utm_source=test` }));
  let searches = 0;
  const client = {
    search: async () => { searches++; return [known]; },
    answers: async (_url, _limit, context) => normalizeQuestionAnswersResponse(answersPayload([answerItem(), answerItem("789")]), context),
  };
  const service = createPostsService({ officialClient: client, hasCredentials: true });
  await service.search("开店", 1);
  const result = await service.related("开店", 5, known.contentId);
  assert.equal(searches, 1);
  assert.equal(result.posts.length, 1);
  assert.equal(result.posts[0].contentId, "789");
  assertSchema(service.getPost("789").post, false);
  assertSchema(service.getPost(known.contentId).post, false);
});

test("legacy related title discovers question and article-only related still returns search results", async () => {
  let answers = 0;
  const known = normalizeOfficialPost(item("opaque-id", { Url: `${questionUrl}/answer/456` }));
  const service = createPostsService({ hasCredentials: true, officialClient: {
    search: async () => [known],
    answers: async (_url, _limit, context) => { answers++; return normalizeQuestionAnswersResponse(answersPayload(), context); },
  } });
  const result = await service.related("开店", 5);
  assert.equal(answers, 1);
  assert.equal(result.meta.mode, "official");
  assert.equal(result.posts[0].contentId, known.contentId);
  const article = normalizeOfficialPost(item("article", { ContentType: "Article", Url: "https://zhuanlan.zhihu.com/p/1" }));
  const articles = createPostsService({ hasCredentials: true, officialClient: { search: async () => [article] } });
  assert.equal((await articles.related("文章", 5)).posts[0].contentId, "article");
});

test("answer API failure falls back without mixing official and sample data; cooldown avoids repeat quota calls", async () => {
  let time = 1000;
  let calls = 0;
  const service = createPostsService({ hasCredentials: true, now: () => time, officialClient: {
    search: async () => [normalizeOfficialPost(item("x", { Url: `${questionUrl}/answer/456` }))],
    answers: async () => { calls++; throw new OfficialSearchError("rate_or_quota_limited"); },
  } });
  const first = await service.related("开店", 5);
  assert.equal(first.meta.mode, "sample");
  first.posts.forEach((post) => assertSchema(post, true));
  await service.related("开店", 5);
  assert.equal(calls, 1);
  time += 30001;
  await service.related("开店", 5);
  assert.equal(calls, 2);
});

test("existing related HTTP route accepts optional questionUrl without changing envelope", async (t) => {
  const service = createPostsService({ hasCredentials: true, officialClient: {
    answers: async (_url, _count, context) => normalizeQuestionAnswersResponse(answersPayload(), context),
  } });
  const base = await startServer(t, service);
  const response = await fetch(`${base}/api/posts/related?q=${encodeURIComponent("开店")}&questionUrl=${encodeURIComponent(questionUrl)}&excludeContentId=456`);
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.meta.mode, "official");
  assert.deepEqual(result.posts, []);
  assert.equal((await fetch(`${base}/api/posts/related?q=x&questionUrl=https://evil.example/question/123`)).status, 400);
});

test("numeric opaque search IDs do not collide with unrelated answer tokens", async () => {
  const unrelated = normalizeOfficialPost(item("unrelated-id", { Url: "https://www.zhihu.com/question/321/answer/456" }));
  const actual = normalizeOfficialPost(item("456", { Url: `${questionUrl}/answer/999` }));
  let searched = 0;
  let requestedUrl;
  const service = createPostsService({ hasCredentials: true, officialClient: {
    search: async () => { searched++; return searched === 1 ? [unrelated] : [actual]; },
    answers: async (url, _count, context) => { requestedUrl = url; return normalizeQuestionAnswersResponse(answersPayload([answerItem("999"), answerItem("888")]), context); },
  } });
  await service.search("其他", 1);
  const result = await service.related("开店", 5, "456");
  assert.equal(searched, 2);
  assert.equal(requestedUrl, questionUrl);
  assert.equal(result.posts.length, 1);
  assert.equal(result.posts[0].contentId, "888");
});

test("cold related chooses current ContentID even when another question ranks first", async () => {
  let requestedUrl;
  const wrong = normalizeOfficialPost(item("other", { Url: "https://www.zhihu.com/question/321/answer/555" }));
  const current = normalizeOfficialPost(item("current", { Url: `${questionUrl}/answer/456` }));
  const service = createPostsService({ hasCredentials: true, officialClient: {
    search: async () => [wrong, current],
    answers: async (url, _count, context) => { requestedUrl = url; return normalizeQuestionAnswersResponse(answersPayload(), context); },
  } });
  const result = await service.related("开店", 5, "current");
  assert.equal(requestedUrl, questionUrl);
  assert.deepEqual(result.posts, []);
});

test("explicit question URL never reuses a title from another cached question", async () => {
  const current = normalizeOfficialPost(item("current", { Title: "问题A", Url: `${questionUrl}/answer/456` }));
  const otherUrl = "https://www.zhihu.com/question/321";
  const service = createPostsService({ hasCredentials: true, officialClient: {
    search: async () => [current],
    answers: async (_url, _count, context) => normalizeQuestionAnswersResponse(answersPayload([
      { ...answerItem("789"), Url: `${otherUrl}/answer/789` },
    ]), context),
  } });
  await service.search("问题A", 1);
  const result = await service.related("问题B", 5, "current", otherUrl);
  assert.notEqual(result.posts[0].title, current.title);
  assert.equal(result.posts[0].url, `${otherUrl}/answer/789`);
});

test("auto missing CLI uses official HTTP; auth/quota errors do not cross-transport retry", async () => {
  let httpCalls = 0;
  let missing = true;
  const client = createOfficialClient({ accessSecret: testSecret, transport: "auto", cliPath: "C:/mock/missing.exe",
    execFileImpl: (_file, _args, _options, callback) => missing
      ? callback({ code: "ENOENT" }, "") : callback({ code: 4 }, JSON.stringify({ Code: 30001 })),
    fetchImpl: async () => { httpCalls++; return Response.json(payload()); },
  });
  assertSchema((await client.search("开店", 1))[0], false);
  assert.equal(httpCalls, 1);
  missing = false;
  await assert.rejects(client.search("开店", 1), { reason: "rate_or_quota_limited" });
  assert.equal(httpCalls, 1);
});

test("configuration keeps established secret naming and validates tunable limits", () => {
  assert.equal(config.port, 3000);
  assert.equal(config.host, "127.0.0.1");
  assert.equal(config.accessSecret, "");
  assert.deepEqual(config.corsOrigins, ["*"]);
  assert.equal(readConfig({ ZHIHU_ACCESS_SECRET: ` ${testSecret} ` }).accessSecret, testSecret);
  for (const env of [{ PORT: "abc" }, { PORT: "0" }, { ZHIHU_TIMEOUT_MS: "-1" }, { POST_CACHE_MAX_ENTRIES: "0" },
    { ZHIHU_TRANSPORT: "unknown" }, { ZHIHU_CLI_PATH: "relative.exe" }]) {
    assert.throws(() => readConfig(env));
  }
});

test("entry lookup returns the exact answer and caches it for the detail route", async (t) => {
  const seen = [];
  const service = officialService(async (url) => {
    seen.push(String(url));
    return Response.json(answersPayload([answerItem("456"), answerItem("789")]));
  });
  const base = await startServer(t, service);
  const url = `${questionUrl}/answer/789`;
  const result = await (await fetch(`${base}/api/posts/entry?url=${encodeURIComponent(url)}&title=${encodeURIComponent("问题标题")}`)).json();
  assert.equal(result.meta.found, true);
  assert.equal(result.meta.from, "answers");
  assertSchema(result.post, false);
  assert.equal(result.post.summary, "官方回答摘要");
  assert.equal(result.post.url, url);
  assert.deepEqual(result.siblings, []);
  // 已经进缓存：详情路由不该再打一次上游
  const detail = await (await fetch(`${base}/api/posts/${result.post.contentId}`)).json();
  assert.equal(detail.post.contentId, "789");
  assert.equal(seen.length, 1);
});

test("entry lookup falls back to sibling answers when the exact post is missing", async (t) => {
  const service = officialService(async () => Response.json(answersPayload([answerItem("456"), answerItem("789")])));
  const base = await startServer(t, service);
  const url = `${questionUrl}/answer/999`;
  const result = await (await fetch(`${base}/api/posts/entry?url=${encodeURIComponent(url)}&title=${encodeURIComponent("问题标题")}`)).json();
  assert.equal(result.meta.found, false);
  assert.equal(result.post, null);
  assert.equal(result.siblings.length, 2);
  result.siblings.forEach((post) => assertSchema(post, false));
  assert.ok(result.siblings.every((post) => post.url !== url));
});

test("entry lookup rejects missing or duplicated url parameters", async (t) => {
  const base = await startServer(t, createPostsService({ hasCredentials: false }));
  for (const route of ["/api/posts/entry", "/api/posts/entry?url=", "/api/posts/entry?url=a&url=b"]) {
    assert.equal((await fetch(base + route)).status, 400, route);
  }
  // 没有凭据时也必须是 JSON，而不是崩掉
  const sample = await (await fetch(`${base}/api/posts/entry?url=${encodeURIComponent(`${questionUrl}/answer/1`)}`)).json();
  assert.equal(sample.meta.found, false);
  assert.equal(sample.meta.reason, "missing_credentials");
});

test("demo video page and MP4 stream support GET, HEAD and byte Range requests", async (t) => {
  const base = await startServer(t);
  for (const route of ["/demo", "/demo/"]) {
    const page = await fetch(base + route);
    assert.equal(page.status, 200, route);
    assert.match(page.headers.get("content-type") || "", /^text\/html/i);
    const html = await page.text();
    assert.ok(html.includes('src="/demo/video.mp4"'));
  }
  const head = await fetch(base + "/demo/video.mp4", { method: "HEAD" });
  assert.equal(head.status, 200);
  assert.equal(head.headers.get("content-type"), "video/mp4");
  assert.equal(head.headers.get("accept-ranges"), "bytes");
  const total = Number(head.headers.get("content-length"));
  assert.ok(total > 1000);

  const partial = await fetch(base + "/demo/video.mp4", { headers: { Range: "bytes=0-1023" } });
  assert.equal(partial.status, 206);
  assert.equal(partial.headers.get("content-range"), `bytes 0-1023/${total}`);
  assert.equal(partial.headers.get("content-length"), "1024");
  assert.equal((await partial.arrayBuffer()).byteLength, 1024);

  const badRange = await fetch(base + "/demo/video.mp4", { headers: { Range: `bytes=${total}-` } });
  assert.equal(badRange.status, 416);
  assert.equal(badRange.headers.get("content-range"), `bytes */${total}`);
});
