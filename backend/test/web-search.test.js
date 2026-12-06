import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import {
  WEB_RESULT_FIELDS, normalizeWebResult, normalizeWebResponse, webSourceKey,
} from "../web-normalizer.js";
import { createOfficialClient, OfficialSearchError } from "../official-client.js";
import { createWebSearchService } from "../web-search-service.js";
import { createPostsService } from "../posts-service.js";
import { normalizeOfficialPost, normalizeQuestionAnswersResponse, POST_FIELDS } from "../normalizer.js";
import { createApiServer } from "../server.js";
import { readConfig } from "../config.js";

// 仅使用随机生成的临时 mock 凭证，不读取环境变量或真实凭证。
const testSecret = randomUUID();
const config = readConfig({});
const fields = ["id", "title", "summary", "url", "sourceDomain", "updatedAt", "contentType", "authorityLevel"];
const maxResponseBytes = 2 * 1024 * 1024;

function item(id = "opaque-web-id", overrides = {}) {
  return {
    ContentID: id,
    ContentType: "Article",
    AuthorityLevel: "3",
    Title: "如何使用 <em>Node.js</em>？",
    ContentText: "<script>不可保留()</script>官方 <em>摘要</em> &amp; &#x4e2d;&#25991;&nbsp;",
    Url: `https://docs.example/answer/${id}?utm_source=openapi&lang=zh#summary`,
    EditTime: Date.parse("2025-02-01T00:00:00Z") / 1000,
    AuthorName: "不在全网结果契约内",
    AccessSecret: testSecret,
    ...overrides,
  };
}
function payload(items = [item()]) {
  return { Code: 0, Message: "success", Data: { Items: items, HasMore: false } };
}
function assertSchema(result) {
  assert.deepEqual(Object.keys(result), fields);
  assert.ok(result.id === null || typeof result.id === "string");
  for (const field of fields.filter((key) => !["id", "authorityLevel"].includes(key))) {
    assert.equal(typeof result[field], "string", field);
  }
  assert.ok(result.authorityLevel === null || [1, 2, 3, 4].includes(result.authorityLevel));
  assert.equal(Object.hasOwn(result, "isSample"), false);
  assert.equal(JSON.stringify(result).includes(testSecret), false);
}
function assertEnvelope(result, {
  query, limit = 5, mode = "official", reason = null, cached = false,
}) {
  assert.deepEqual(Object.keys(result).sort(), ["meta", "results"]);
  assert.ok(Array.isArray(result.results));
  result.results.forEach(assertSchema);
  assert.equal(result.meta.searchType, "web_search");
  assert.equal(result.meta.mode, mode);
  assert.equal(result.meta.query, query);
  assert.equal(result.meta.limit, limit);
  assert.equal(result.meta.returned, result.results.length);
  assert.equal(result.meta.fallbackReason, reason);
  assert.equal(result.meta.cached, cached);
  assert.equal(JSON.stringify(result).includes(testSecret), false);
  if (mode !== "official") assert.deepEqual(result.results, []);
}
function httpClient(fetchImpl, options = {}) {
  return createOfficialClient({
    accessSecret: testSecret,
    timeoutMs: 100,
    transport: "http",
    cliPath: "",
    execFileImpl: () => assert.fail("全网搜索不得执行 CLI"),
    fetchImpl,
    ...options,
  });
}
function officialService(fetchImpl, options = {}) {
  return createWebSearchService({
    officialClient: httpClient(fetchImpl), hasCredentials: true, ...options,
  });
}
function mockService(webSearch, options = {}) {
  return createWebSearchService({
    officialClient: { webSearch }, hasCredentials: true, ...options,
  });
}
function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((accept, fail) => { resolve = accept; reject = fail; });
  return { promise, resolve, reject };
}
async function startServer(t, webService, service = createPostsService({
  hasCredentials: false, samplePosts: [],
}), serverConfig = config) {
  const server = createApiServer({ config: serverConfig, service, webService });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(async () => {
    const closed = new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
    server.closeAllConnections();
    await closed;
  });
  return `http://127.0.0.1:${server.address().port}`;
}
async function responseJson(url, options) {
  const response = await fetch(url, options);
  return { response, body: await response.json() };
}

// 归一化只映射官方字段，URL 比较不复用知乎回答 token 的去重规则。
test("全网结果八字段含上游类型与等级，正文与标题仅作纯文本清洗", () => {
  assert.deepEqual(WEB_RESULT_FIELDS, fields);
  const result = normalizeWebResult(item());
  assertSchema(result);
  assert.equal(result.id, "opaque-web-id");
  assert.equal(result.title, "如何使用 Node.js？");
  assert.equal(result.summary, "官方 摘要 & 中文");
  assert.equal(result.sourceDomain, "docs.example");
  assert.equal(result.updatedAt, "2025-02-01T00:00:00.000Z");
  assert.equal(result.url, item().Url);
  assert.equal(result.contentType, "article");
  assert.equal(result.authorityLevel, 3);
});

test("类型仅清洗并小写，缺失不推断新闻或官网", () => {
  for (const value of [undefined, null, 1, {}, [], true, "", "  "]) {
    assert.equal(normalizeWebResult(item("x", { ContentType: value })).contentType, "");
  }
  for (const [value, expected] of [[" Answer ", "answer"], ["Article", "article"], ["<em>WebPage</em>", "webpage"]]) {
    assert.equal(normalizeWebResult(item("x", { ContentType: value })).contentType, expected);
  }
  const absent = normalizeWebResult({ Url: "https://nodejs.org/docs/", sourceType: "official" });
  assert.equal(absent.contentType, "");
  assert.equal(absent.authorityLevel, null);
  assert.equal(Object.hasOwn(absent, "isVerified"), false);
});

test("权威等级只接受上游1至4，非法或缺失为null而非低权威", () => {
  for (const rank of [1, 2, 3, 4, "1", "2", "3", "4", " 3 "]) {
    assert.equal(normalizeWebResult(item("x", { AuthorityLevel: rank })).authorityLevel, Number(rank));
  }
  for (const rank of [undefined, null, "", " ", 0, -1, 5, 1.5, NaN, Infinity,
    true, false, {}, [], "high", "高权威", "03", "3.0", "3e0", "+3", "0x3"]) {
    assert.equal(normalizeWebResult(item("x", { AuthorityLevel: rank })).authorityLevel, null);
  }
  const alternate = normalizeWebResult({ Url: "https://docs.example/", authorityLevel: 4 });
  assert.equal(alternate.authorityLevel, null);
});

test("新字段经HTTP与缓存透传但不改旧六字段或元信息", async (t) => {
  let calls = 0;
  const service = officialService(async () => {
    calls++;
    return Response.json(payload([item()]));
  });
  const base = await startServer(t, service);
  const first = await responseJson(`${base}/api/web/search?q=Node.js`);
  assert.equal(first.response.status, 200);
  assertEnvelope(first.body, { query: "Node.js" });
  const result = first.body.results[0];
  assert.equal(result.contentType, "article");
  assert.equal(result.authorityLevel, 3);
  const oldFields = fields.slice(0, 6);
  const projection = Object.fromEntries(oldFields.map((key) => [key, result[key]]));
  first.body.results[0].authorityLevel = 1;
  first.body.results[0].contentType = "mutated";
  const cached = await responseJson(`${base}/api/web/search?q=Node.js`);
  assertEnvelope(cached.body, { query: "Node.js", cached: true });
  assert.equal(cached.body.results[0].authorityLevel, 3);
  assert.equal(cached.body.results[0].contentType, "article");
  assert.deepEqual(Object.fromEntries(oldFields.map((key) => [key, cached.body.results[0][key]])), projection);
  assert.equal(calls, 1);
});

test("缺失 ID 为 null，不从 URL 或其他字段发明 ID", () => {
  for (const id of [undefined, null, Number.MAX_SAFE_INTEGER + 1, 1.5, NaN, Infinity, true, {}]) {
    const result = normalizeWebResult(item(id, { ContentID: id }));
    assert.equal(result.id, null);
    assertSchema(result);
  }
  for (const id of ["1903044959663284716", "opaque-id", 0, 42, -7, Number.MAX_SAFE_INTEGER]) {
    assert.equal(normalizeWebResult(item("x", { ContentID: id })).id, String(id));
  }
  assert.equal(normalizeWebResult({ Url: "https://docs.example/answer/123", ID: "invented" }).id, null);
});

test("可选文本缺失为空，日期必须是有效 Unix 秒而非任意日期文本", () => {
  const result = normalizeWebResult({ Url: "http://docs.example:8080/source" });
  assertSchema(result);
  assert.equal(result.title, "");
  assert.equal(result.summary, "");
  assert.equal(result.updatedAt, "");
  assert.equal(result.sourceDomain, "docs.example");
  for (const value of [undefined, null, "", "invalid", "2025-02-01T00:00:00Z", NaN, Infinity, 1e20, {}]) {
    assert.equal(normalizeWebResult(item("x", { EditTime: value })).updatedAt, "");
  }
  const cleaned = normalizeWebResult(item("x", {
    Title: "<style>不应保留</style><em>标题</em> &lt;示例&gt;",
    ContentText: null,
  }));
  assert.equal(cleaned.title, "标题 <示例>");
  assert.equal(cleaned.summary, "");
});

test("URL 原样保留完整 query、顺序、重复参数与 fragment", () => {
  const url = "HTTPS://Docs.Example:443/answer/123?b=2&utm_source=test&a=1&a=3#摘要";
  const result = normalizeWebResult(item("x", { Url: url }));
  assert.equal(result.url, url);
  assert.equal(result.sourceDomain, "docs.example");
});

for (const url of [
  undefined, null, "", "/relative/path", "//docs.example/path", "https:docs.example/path",
  "http:/docs.example/path", "javascript:alert(1)", "file:///tmp/test", "ftp://docs.example/path",
  "https://user:password@docs.example/path", "https://user@docs.example/path",
  "https://:password@docs.example/path", "https://docs.example/a\nb", "https://docs.example/a\tb",
  "https://docs.example/a\rb", "https://docs.example/a\u0000b", "https://docs.example/a\u007fb",
  "https://", 123,
]) test(`非法或不完整 URL 拒绝整条结果：${JSON.stringify(url)}`, () => {
  assert.throws(() => normalizeWebResult(item("x", { Url: url })));
});

test("响应要求 Code 0 和 Data.Items，任一非法结果导致全批失败", () => {
  assert.deepEqual(normalizeWebResponse(payload([])), []);
  for (const invalid of [
    null, {}, { Data: { Items: [] } }, { Code: "0", Data: { Items: [] } },
    { Code: 0 }, { Code: 0, Data: {} }, { Code: 0, Data: { Items: null } },
    { Code: 0, Data: { Items: {} } }, { Code: 20001, Data: { Items: [] } },
    payload([item(), item("bad", { Url: "javascript:alert(1)" })]), payload([null]), payload([[]]),
  ]) assert.throws(() => normalizeWebResponse(invalid));
});

test("同完整 URL 不同 ID 保留第一条且不修改输入", () => {
  const first = item("first", { Url: "https://docs.example/answer/123?utm_source=x#first" });
  const second = item("second", { Url: first.Url });
  const input = payload([first, second]);
  const before = structuredClone(input);
  const results = normalizeWebResponse(input);
  assert.deepEqual(input, before);
  assert.equal(results.length, 1);
  assert.equal(results[0].id, "first");
  assert.equal(results[0].url, first.Url);
  assert.equal(webSourceKey(first.Url), webSourceKey(second.Url));
});

test("fragment 可能是 SPA 文章路由，必须保留而非误合并", () => {
  const urls = [
    "https://docs.example/#/article/1",
    "https://docs.example/#/article/2",
    "https://docs.example/page#first",
    "https://docs.example/page#second",
  ];
  const results = normalizeWebResponse(payload(urls.map((url) => item("same-id", { Url: url }))));
  assert.equal(results.length, urls.length);
  assert.deepEqual(results.map((result) => result.url), urls);
});

test("query 的内容、顺序和 utm 均保留，不能合并同路径不同网站或协议", () => {
  const urls = [
    "https://docs.example/answer/456?utm_source=a&b=2",
    "https://docs.example/answer/456?utm_source=b&b=2",
    "https://docs.example/answer/456?b=2&utm_source=a",
    "https://docs.example/answer/456?utm_source=a&b=2&b=3",
    "https://other.example/answer/456?utm_source=a&b=2",
    "https://www.zhihu.com/answer/456?utm_source=a&b=2",
    "http://docs.example/answer/456?utm_source=a&b=2",
    "https://docs.example:8443/answer/456?utm_source=a&b=2",
  ];
  assert.equal(new Set(urls.map(webSourceKey)).size, urls.length);
  const results = normalizeWebResponse(payload(urls.map((url) => item("same-opaque-id", { Url: url }))));
  assert.equal(results.length, urls.length);
  assert.deepEqual(results.map((result) => result.url), urls);
});

test("无 ID 的不同 URL 都保留，重复 URL 仍只保留第一条", () => {
  const results = normalizeWebResponse(payload([
    item("x", { ContentID: undefined, Url: "https://docs.example/a#one" }),
    item("x", { ContentID: undefined, Url: "https://docs.example/b" }),
    item("different", { Url: "https://docs.example/a#one" }),
  ]));
  assert.deepEqual(results.map((result) => result.id), [null, null]);
  assert.deepEqual(results.map((result) => result.url), ["https://docs.example/a#one", "https://docs.example/b"]);
});

// 客户端只允许注入的 HTTP mock，无 CLI 执行或外部网络。
for (const transport of ["http", "cli", "auto"]) {
  test(`全网客户端强制 HTTP，不受旧 transport=${transport} 或 cliPath 影响`, async () => {
    const requests = [];
    const client = httpClient(async (url, options) => {
      requests.push({ url: new URL(url), options });
      return Response.json(payload());
    }, { transport, cliPath: "C:/mock/not-executed/zhihu-cli.exe" });
    const results = await client.webSearch("Node.js & 中文 $(不执行)", 99);
    assert.equal(requests.length, 1);
    const { url, options } = requests[0];
    assert.equal(url.origin, "https://developer.zhihu.com");
    assert.equal(url.pathname, "/api/v1/content/global_search");
    assert.deepEqual([...url.searchParams.keys()].sort(), ["Count", "Query"]);
    assert.equal(url.searchParams.get("Query"), "Node.js & 中文 $(不执行)");
    assert.equal(url.searchParams.get("Count"), "20");
    assert.equal(options.method, "GET");
    assert.equal(options.redirect, "error");
    assert.equal(options.headers.Authorization, `Bearer ${testSecret}`);
    assert.ok(options.signal instanceof AbortSignal);
    assert.ok(Math.abs(Number(options.headers["X-Request-Timestamp"]) * 1000 - Date.now()) < 2000);
    results.forEach(assertSchema);
  });
}

test("客户端 Count 默认 5，显式值可大于旧帖子上限 10", async () => {
  const counts = [];
  const client = httpClient(async (url) => {
    counts.push(new URL(url).searchParams.get("Count"));
    return Response.json(payload([]));
  });
  assert.deepEqual(await client.webSearch("关键词"), []);
  await client.webSearch("关键词", 1);
  await client.webSearch("关键词", 15);
  await client.webSearch("关键词", 20);
  assert.deepEqual(counts, ["5", "1", "15", "20"]);
});

test("客户端无凭证时不调用 HTTP 或 CLI，服务默认 unavailable 且没有 health", async () => {
  let calls = 0;
  const client = httpClient(async () => { calls++; assert.fail("缺失凭证不得联网"); }, {
    accessSecret: "", transport: "cli", cliPath: "C:/mock/unused.exe",
  });
  await assert.rejects(client.webSearch("开店"), { reason: "missing_credentials" });
  const service = createWebSearchService({ officialClient: { webSearch: () => { calls++; } } });
  assert.equal(typeof service.health, "undefined");
  assert.deepEqual(Object.keys(service), ["search"]);
  assertEnvelope(await service.search("开店"), {
    query: "开店", mode: "unavailable", reason: "missing_credentials",
  });
  assertEnvelope(await service.search("开店"), {
    query: "开店", mode: "unavailable", reason: "missing_credentials",
  });
  assert.equal(calls, 0);
});

const httpFailures = [
  ["API 20001", "auth_error", async () => Response.json({ Code: 20001, Message: testSecret })],
  ["HTTP 401", "auth_error", async () => new Response(testSecret, { status: 401 })],
  ["HTTP 403", "permission_denied", async () => new Response(testSecret, { status: 403 })],
  ["HTTP 429", "rate_or_quota_limited", async () => new Response(testSecret, { status: 429 })],
  ["API 30002", "quota_exhausted", async () => Response.json({ Code: 30002, Message: testSecret })],
  ["API 30001", "rate_or_quota_limited", async () => Response.json({ Code: 30001, Message: testSecret })],
  ["HTTP 500", "http_error", async () => new Response(testSecret, { status: 500 })],
  ["HTTP 302", "http_error", async () => new Response(null, { status: 302, headers: { Location: "https://external.example/" } })],
  ["其他 API 错误", "api_error", async () => Response.json({ Code: 99999, Message: testSecret })],
  ["网络错误", "network_error", async () => { throw new Error(testSecret); }],
  ["非 JSON", "invalid_response", async () => new Response("not JSON")],
  ["缺失 Items", "invalid_response", async () => Response.json({ Code: 0, Data: {} })],
  ["缺失 Code", "invalid_response", async () => Response.json({ Data: { Items: [] } })],
  ["非法 URL", "invalid_response", async () => Response.json(payload([item("bad", { Url: "javascript:alert(1)" })]))],
  ["空响应体", "invalid_response", async () => new Response(null)],
];
for (const [label, reason, fetchImpl] of httpFailures) {
  test(`HTTP 上游失败保持安全原因且不跨 transport 重试：${label}`, async () => {
    let calls = 0;
    const client = httpClient(async (...args) => { calls++; return fetchImpl(...args); }, {
      transport: "auto", cliPath: "C:/mock/unused.exe",
    });
    await assert.rejects(client.webSearch("关键词", 5), { reason });
    assert.equal(calls, 1);
    const service = createWebSearchService({ officialClient: client, hasCredentials: true });
    const mode = ["auth_error", "permission_denied"].includes(reason) ? "unavailable" : "degraded";
    assertEnvelope(await service.search("关键词"), { query: "关键词", mode, reason });
    assert.equal(calls, 2);
  });
}

test("头声明大小超过 2MiB 时取消响应体且安全拒绝", async () => {
  let cancelled = false;
  const client = httpClient(async () => new Response(new ReadableStream({
    cancel() { cancelled = true; },
  }), { headers: { "content-length": String(maxResponseBytes + 1) } }));
  await assert.rejects(client.webSearch("关键词"), { reason: "invalid_response" });
  assert.equal(cancelled, true);
});

for (const declaredLength of [null, "8"]) {
  test(`流式响应超过 2MiB 不依赖 content-length=${declaredLength}`, async () => {
    let cancelled = false;
    const client = httpClient(async () => new Response(new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(1024 * 1024));
        controller.enqueue(new Uint8Array(1024 * 1024 + 1));
      },
      cancel() { cancelled = true; },
    }), { headers: declaredLength === null ? {} : { "content-length": declaredLength } }));
    await assert.rejects(client.webSearch("关键词"), { reason: "invalid_response" });
    assert.equal(cancelled, true);
  });
}

test("恰好 2MiB 的合法 JSON 响应仍被接受", async () => {
  const json = JSON.stringify(payload([]));
  const body = json + " ".repeat(maxResponseBytes - Buffer.byteLength(json));
  const client = httpClient(async () => new Response(body, {
    headers: { "content-length": String(maxResponseBytes) },
  }));
  assert.deepEqual(await client.webSearch("关键词"), []);
});

test("请求头前超时中止 mock 请求并返回 timeout", async () => {
  let aborted = false;
  const client = httpClient((_url, { signal }) => new Promise((_resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("测试兜底")), 1000);
    signal.addEventListener("abort", () => {
      aborted = true;
      clearTimeout(timer);
      reject(signal.reason);
    }, { once: true });
  }), { timeoutMs: 20 });
  await assert.rejects(client.webSearch("关键词"), { reason: "timeout" });
  assert.equal(aborted, true);
});

test("收到头后读取 body 同样受超时控制", async () => {
  let aborted = false;
  const client = httpClient(async (_url, { signal }) => new Response(new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('{"Code":0'));
      const timer = setTimeout(() => controller.error(new Error("测试兜底")), 1000);
      signal.addEventListener("abort", () => {
        aborted = true;
        clearTimeout(timer);
        controller.error(signal.reason);
      }, { once: true });
    },
  })), { timeoutMs: 20 });
  const service = createWebSearchService({ officialClient: client, hasCredentials: true });
  assertEnvelope(await service.search("关键词"), { query: "关键词", mode: "degraded", reason: "timeout" });
  assert.equal(aborted, true);
});

// 服务的缓存按关键词与数量隔离，失败结果没有示例数据或旧结果回退。
for (const reason of [
  "missing_credentials", "auth_error", "permission_denied", "quota_exhausted", "rate_or_quota_limited",
  "timeout", "network_error", "http_error", "api_error", "invalid_response", "official_unavailable",
]) {
  test(`服务失败模式与安全原因：${reason}`, async () => {
    const service = mockService(async () => { throw new OfficialSearchError(reason); });
    const mode = ["missing_credentials", "auth_error", "permission_denied"].includes(reason)
      ? "unavailable" : "degraded";
    assertEnvelope(await service.search("开店", 3), { query: "开店", limit: 3, mode, reason });
  });
}

for (const error of [
  new Error(testSecret), new OfficialSearchError(testSecret), { reason: testSecret, message: testSecret },
  testSecret, null,
]) test("未知异常及未知 OfficialSearchError.reason 不泄漏原文", async () => {
  const service = mockService(async () => { throw error; });
  assertEnvelope(await service.search("关键词"), {
    query: "关键词", mode: "degraded", reason: "official_unavailable",
  });
});

test("成功空结果也是 official，并按请求缓存", async () => {
  let calls = 0;
  const service = officialService(async () => { calls++; return Response.json(payload([])); });
  const first = await service.search("无匹配");
  assertEnvelope(first, { query: "无匹配" });
  assert.deepEqual(first.results, []);
  assertEnvelope(await service.search("无匹配"), { query: "无匹配", cached: true });
  assert.equal(calls, 1);
});

test("缓存命中同 query/limit，不同数量与关键词独立且键无拼接碰撞", async () => {
  const requests = [];
  const service = mockService(async (query, limit) => {
    requests.push([query, limit]);
    return [normalizeWebResult(item())];
  });
  assertEnvelope(await service.search("关键词", 5), { query: "关键词" });
  assertEnvelope(await service.search("关键词", 5), { query: "关键词", cached: true });
  assertEnvelope(await service.search("关键词", 1), { query: "关键词", limit: 1 });
  assertEnvelope(await service.search("其他词", 5), { query: "其他词" });
  await service.search("x:1", 2);
  await service.search("x", 12);
  assert.deepEqual(requests, [["关键词", 5], ["关键词", 1], ["其他词", 5], ["x:1", 2], ["x", 12]]);
});

test("缓存 TTL 到期重新请求，默认 TTL 为五分钟且命中不延长 TTL", async () => {
  let clock = 1000;
  let calls = 0;
  const service = mockService(async () => {
    calls++;
    return [normalizeWebResult(item(String(calls)))];
  }, { now: () => clock });
  assertEnvelope(await service.search("关键词"), { query: "关键词" });
  clock += 299999;
  assertEnvelope(await service.search("关键词"), { query: "关键词", cached: true });
  clock += 1;
  const refreshed = await service.search("关键词");
  assertEnvelope(refreshed, { query: "关键词" });
  assert.equal(refreshed.results[0].id, "2");
  assert.equal(calls, 2);
});

test("自定义 TTL 到期失败不得回退到过期结果，恢复后不读失败缓存", async () => {
  let clock = 1000;
  let calls = 0;
  let failing = false;
  const service = mockService(async () => {
    calls++;
    if (failing) throw new OfficialSearchError("network_error");
    return [normalizeWebResult(item(String(calls)))];
  }, { now: () => clock, cacheTtlMs: 100 });
  await service.search("关键词", 1);
  clock += 100;
  failing = true;
  assertEnvelope(await service.search("关键词", 1), {
    query: "关键词", limit: 1, mode: "degraded", reason: "network_error",
  });
  failing = false;
  const restored = await service.search("关键词", 1);
  assertEnvelope(restored, { query: "关键词", limit: 1 });
  assert.equal(restored.results[0].id, "3");
  assert.equal(calls, 3);
});

test("缓存有界且为 LRU，命中提升保留优先级而非 FIFO", async () => {
  const calls = [];
  const service = mockService(async (query) => {
    calls.push(query);
    return [normalizeWebResult(item(query))];
  }, { cacheMaxEntries: 2 });
  await service.search("A");
  await service.search("B");
  assertEnvelope(await service.search("A"), { query: "A", cached: true });
  await service.search("C");
  assertEnvelope(await service.search("A"), { query: "A", cached: true });
  assertEnvelope(await service.search("B"), { query: "B" });
  assert.deepEqual(calls, ["A", "B", "C", "B"]);
});

test("默认最多缓存 200 个请求条目", async () => {
  let calls = 0;
  const service = mockService(async () => { calls++; return []; });
  for (let index = 0; index < 201; index++) await service.search(`q-${index}`);
  assertEnvelope(await service.search("q-1"), { query: "q-1", cached: true });
  assertEnvelope(await service.search("q-0"), { query: "q-0" });
  assert.equal(calls, 202);
});

test("缓存及上游结果 clone 隔离，首个响应与缓存响应均不能污染后续结果", async () => {
  const upstream = [normalizeWebResult(item())];
  let calls = 0;
  const service = mockService(async () => { calls++; return upstream; });
  const first = await service.search("关键词");
  const expected = structuredClone(first.results);
  first.results[0].summary = "首个响应污染";
  first.results.push(normalizeWebResult(item("extra")));
  first.meta.mode = "unavailable";
  first.meta.query = "已修改";
  upstream[0].title = "上游对象污染";
  const cached = await service.search("关键词");
  assertEnvelope(cached, { query: "关键词", cached: true });
  assert.deepEqual(cached.results, expected);
  cached.results[0].title = "缓存响应污染";
  cached.meta.returned = 999;
  const again = await service.search("关键词");
  assert.deepEqual(again.results, expected);
  assertEnvelope(again, { query: "关键词", cached: true });
  assert.equal(calls, 1);
});

test("同请求并发 coalesce，上游至多一次且每个返回结果独立", async () => {
  const gate = deferred();
  let calls = 0;
  const service = mockService(async () => { calls++; return gate.promise; });
  const pending = Array.from({ length: 12 }, () => service.search("关键词", 3));
  gate.resolve([normalizeWebResult(item())]);
  const results = await Promise.all(pending);
  assert.equal(calls, 1);
  results.forEach((result) => assertEnvelope(result, { query: "关键词", limit: 3 }));
  results[0].results[0].summary = "并发污染";
  results[0].meta.query = "并发污染";
  assert.notEqual(results[1].results[0].summary, "并发污染");
  assert.equal(results[1].meta.query, "关键词");
  assertEnvelope(await service.search("关键词", 3), { query: "关键词", limit: 3, cached: true });
});

test("不同关键词或数量的并发请求不得合并", async () => {
  const gate = deferred();
  const requests = [];
  const service = mockService(async (query, limit) => {
    requests.push([query, limit]);
    await gate.promise;
    return [];
  });
  const pending = [service.search("A", 1), service.search("A", 2), service.search("B", 1)];
  gate.resolve();
  await Promise.all(pending);
  assert.deepEqual(requests, [["A", 1], ["A", 2], ["B", 1]]);
});

test("失败并发也只请求一次，清理 inflight 后同请求立即恢复", async () => {
  const gate = deferred();
  let calls = 0;
  const service = mockService(async () => {
    calls++;
    if (calls === 1) return gate.promise;
    return [normalizeWebResult(item("restored"))];
  });
  const pending = [service.search("关键词"), service.search("关键词")];
  gate.reject(new OfficialSearchError("network_error"));
  const failed = await Promise.all(pending);
  failed.forEach((result) => assertEnvelope(result, {
    query: "关键词", mode: "degraded", reason: "network_error",
  }));
  assert.equal(calls, 1);
  assertEnvelope(await service.search("关键词"), { query: "关键词" });
  assert.equal(calls, 2);
});

for (const reason of ["auth_error", "permission_denied", "network_error", "http_error", "api_error", "invalid_response", "timeout"]) {
  test(`普通失败不缓存、不建立额度冷却，下一次请求可恢复：${reason}`, async () => {
    let calls = 0;
    const service = mockService(async () => {
      calls++;
      if (calls === 1) throw new OfficialSearchError(reason);
      return [];
    });
    await service.search("关键词");
    assertEnvelope(await service.search("关键词"), { query: "关键词" });
    assert.equal(calls, 2);
  });
}

for (const reason of ["quota_exhausted", "rate_or_quota_limited"]) {
  test(`额度冷却独立于结果缓存，跨 query/limit 持续三十秒且之后恢复：${reason}`, async () => {
    let clock = 1000;
    let calls = 0;
    const service = mockService(async (query) => {
      calls++;
      if (query === "cached") return [normalizeWebResult(item())];
      if (calls === 2) throw new OfficialSearchError(reason);
      return [];
    }, { now: () => clock });
    await service.search("cached");
    assertEnvelope(await service.search("limited"), { query: "limited", mode: "degraded", reason });
    assertEnvelope(await service.search("cached"), { query: "cached", cached: true });
    assertEnvelope(await service.search("different", 1), {
      query: "different", limit: 1, mode: "degraded", reason,
    });
    clock += 29999;
    assertEnvelope(await service.search("limited"), { query: "limited", mode: "degraded", reason });
    assert.equal(calls, 2);
    clock += 1;
    assertEnvelope(await service.search("limited"), { query: "limited" });
    assert.equal(calls, 3);
  });
}

// HTTP 路由只访问本机 loopback；两类服务均显式注入。
test("HTTP 全网搜索默认 5、trim 关键词、放宽至 20 且保持新 envelope", async (t) => {
  const requests = [];
  const webService = mockService(async (query, limit) => {
    requests.push([query, limit]);
    return [normalizeWebResult(item())];
  });
  const base = await startServer(t, webService);
  const { response, body } = await responseJson(`${base}/api/web/search?q=${encodeURIComponent("  Node.js & 中文  ")}`, {
    headers: { Origin: "chrome-extension://test" },
  });
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type"), /application\/json/);
  assert.equal(response.headers.get("access-control-allow-origin"), "*");
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assertEnvelope(body, { query: "Node.js & 中文" });
  for (const [raw, limit] of [["1", 1], ["15", 15], ["20", 20], ["99", 20], [String(Number.MAX_SAFE_INTEGER), 20]]) {
    const result = await responseJson(`${base}/api/web/search?q=x-${raw}&limit=${raw}`);
    assert.equal(result.response.status, 200);
    assertEnvelope(result.body, { query: `x-${raw}`, limit });
  }
  assert.deepEqual(requests.map((entry) => entry[1]), [5, 1, 15, 20, 20, 20]);
  const longest = "x".repeat(300);
  const accepted = await responseJson(`${base}/api/web/search?q=${longest}`);
  assert.equal(accepted.response.status, 200);
  assertEnvelope(accepted.body, { query: longest });
});

test("HTTP 参数缺失、重复、非法整数或未知筛选均 400，不调用上游", async (t) => {
  let calls = 0;
  const base = await startServer(t, mockService(async () => { calls++; return []; }));
  const invalidRoutes = [
    "/api/web/search", "/api/web/search?q", "/api/web/search?q=", "/api/web/search?q=%20%09%20",
    `/api/web/search?q=${"x".repeat(301)}`, "/api/web/search?q=x&q=y", "/api/web/search?q=x&q=x",
    "/api/web/search?q=x&limit", "/api/web/search?q=x&limit=", "/api/web/search?q=x&limit=0",
    "/api/web/search?q=x&limit=-1", "/api/web/search?q=x&limit=1.5", "/api/web/search?q=x&limit=NaN",
    "/api/web/search?q=x&limit=Infinity", "/api/web/search?q=x&limit=abc", "/api/web/search?q=x&limit=1e2",
    "/api/web/search?q=x&limit=0x10", "/api/web/search?q=x&limit=%2B1", "/api/web/search?q=x&limit=%201%20",
    "/api/web/search?q=x&limit=9007199254740992", "/api/web/search?q=x&limit=1&limit=2",
    "/api/web/search?q=x&limit=1&limit=1", "/api/web/search?q=x&filter=webpage",
    "/api/web/search?q=x&site=docs.example", "/api/web/search?q=x&SearchDB=web",
    "/api/web/search?q=x&Filter=webpage", "/api/web/search?q=x&unknown=1",
    "/api/web/search?q=x&filter", "/api/web/search?q=x&Query=y",
  ];
  for (const route of invalidRoutes) {
    const { response, body } = await responseJson(base + route);
    assert.equal(response.status, 400, route);
    assert.equal(body.error.code, "invalid_parameter", route);
    assert.equal(JSON.stringify(body).includes(testSecret), false);
  }
  assert.equal(calls, 0);
});

test("HTTP 非 GET/OPTIONS 返回现有 405，OPTIONS 204 不搜索并支持 private-network", async (t) => {
  let calls = 0;
  const base = await startServer(t, mockService(async () => { calls++; return []; }));
  for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
    const { response, body } = await responseJson(`${base}/api/web/search?q=x`, { method });
    assert.equal(response.status, 405);
    assert.equal(response.headers.get("allow"), "GET, OPTIONS");
    assert.equal(body.error.code, "method_not_allowed");
  }
  const head = await fetch(`${base}/api/web/search?q=x`, { method: "HEAD" });
  assert.equal(head.status, 405);
  assert.equal(await head.text(), "");
  const preflight = await fetch(`${base}/api/web/search`, {
    method: "OPTIONS",
    headers: { Origin: "chrome-extension://test", "Access-Control-Request-Private-Network": "true" },
  });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get("access-control-allow-origin"), "*");
  assert.equal(preflight.headers.get("access-control-allow-methods"), "GET, POST, OPTIONS");
  assert.equal(preflight.headers.get("access-control-allow-private-network"), "true");
  assert.equal(await preflight.text(), "");
  assert.equal(calls, 0);
});

test("CORS 白名单拒绝未授权 GET 与预检，不消耗上游请求", async (t) => {
  let calls = 0;
  const base = await startServer(t, mockService(async () => { calls++; return []; }), undefined, {
    ...config, corsOrigins: ["chrome-extension://test", "http://localhost:5173"],
  });
  for (const method of ["GET", "OPTIONS"]) {
    const { response, body } = await responseJson(`${base}/api/web/search?q=x`, {
      method,
      headers: { Origin: "https://untrusted.example", "Access-Control-Request-Private-Network": "true" },
    });
    assert.equal(response.status, 403);
    assert.equal(body.error.code, "origin_not_allowed");
    assert.equal(response.headers.get("access-control-allow-origin"), null);
    assert.equal(response.headers.get("access-control-allow-private-network"), null);
    assert.equal(response.headers.get("vary"), "Origin");
  }
  assert.equal(calls, 0);
  const allowed = await fetch(`${base}/api/web/search?q=x`, { headers: { Origin: "chrome-extension://test" } });
  assert.equal(allowed.status, 200);
  assert.equal(allowed.headers.get("access-control-allow-origin"), "chrome-extension://test");
  const preflight = await fetch(`${base}/api/web/search`, {
    method: "OPTIONS",
    headers: { Origin: "http://localhost:5173", "Access-Control-Request-Private-Network": "true" },
  });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get("access-control-allow-origin"), "http://localhost:5173");
  assert.equal(preflight.headers.get("access-control-allow-private-network"), "true");
  assert.equal(calls, 1);
});

test("同源请求（公网部署后的自有域名）不按跨域处理，不能被白名单拦下", async (t) => {
  const base = await startServer(t, mockService(async () => []), undefined, {
    ...config, corsOrigins: ["chrome-extension://test"],
  });
  const sameOrigin = new URL(base).origin;
  const { response, body } = await responseJson(`${base}/api/web/search?q=x`, {
    headers: { Origin: sameOrigin, "Sec-Fetch-Site": "same-origin" },
  });
  assert.equal(response.status, 200);
  assert.ok(Array.isArray(body.results));
  const blocked = await responseJson(`${base}/api/web/search?q=x`, {
    headers: { Origin: "https://evil.example", "Sec-Fetch-Site": "cross-site" },
  });
  assert.equal(blocked.response.status, 403);
  assert.equal(blocked.body.error.code, "origin_not_allowed");
});

for (const [reason, mode] of [
  ["missing_credentials", "unavailable"], ["auth_error", "unavailable"], ["permission_denied", "unavailable"],
  ["quota_exhausted", "degraded"], ["rate_or_quota_limited", "degraded"], ["timeout", "degraded"],
  ["network_error", "degraded"], ["http_error", "degraded"], ["api_error", "degraded"],
  ["invalid_response", "degraded"], ["official_unavailable", "degraded"],
]) test(`有效 HTTP 请求上游失败仍 200 空结果：${reason}`, async (t) => {
  const service = mockService(async () => { throw new OfficialSearchError(reason); });
  const base = await startServer(t, service);
  const { response, body } = await responseJson(`${base}/api/web/search?q=x&limit=3`);
  assert.equal(response.status, 200);
  assertEnvelope(body, { query: "x", limit: 3, mode, reason });
});

test("HTTP 未知上游异常洗成安全码，不返回原始异常或凭证", async (t) => {
  const base = await startServer(t, mockService(async () => { throw new OfficialSearchError(testSecret); }));
  const { response, body } = await responseJson(`${base}/api/web/search?q=x`);
  assert.equal(response.status, 200);
  assertEnvelope(body, { query: "x", mode: "degraded", reason: "official_unavailable" });
});

test("全网成功及失败不影响 health、帖子搜索/详情/相关接口与同 ID 缓存", async (t) => {
  const questionUrl = "https://www.zhihu.com/question/123";
  const rawPost = (id, token) => ({
    ContentID: id, ContentType: "Answer", Title: "Node.js 问题", ContentText: "知乎官方摘要",
    Url: `${questionUrl}/answer/${token}?utm_source=posts`,
  });
  const known = normalizeOfficialPost(rawPost("same-opaque-id", "456"));
  const other = normalizeOfficialPost(rawPost("related-id", "789"));
  let postSearches = 0;
  let postAnswers = 0;
  const posts = createPostsService({
    hasCredentials: true, samplePosts: [], officialClient: {
      search: async () => { postSearches++; return [known, other]; },
      answers: async (_url, _limit, context) => {
        postAnswers++;
        return normalizeQuestionAnswersResponse({ Code: 0, Data: { Items: [
          { ContentType: "answer", ContentToken: "456", Url: `${questionUrl}/answer/456`, Summary: "回答摘要一" },
          { ContentType: "answer", ContentToken: "789", Url: `${questionUrl}/answer/789`, Summary: "回答摘要二" },
        ] } }, context);
      },
    },
  });
  let webCalls = 0;
  const web = mockService(async (query) => {
    webCalls++;
    if (query === "fail") throw new OfficialSearchError("quota_exhausted");
    return [
      normalizeWebResult(item("same-opaque-id", { Url: "https://docs.example/answer/456" })),
      normalizeWebResult(item("web-only")),
    ];
  });
  const base = await startServer(t, web, posts);
  const beforeHealth = (await responseJson(`${base}/api/health`)).body;
  assert.deepEqual(beforeHealth, { status: "ok", mode: "official", fallbackReason: null });
  const oldSearch = await responseJson(`${base}/api/posts/search?q=Node`);
  assert.equal(oldSearch.response.status, 200);
  assert.equal(oldSearch.body.meta.limit, 10);
  assert.deepEqual(Object.keys(oldSearch.body.posts[0]), POST_FIELDS);
  assert.equal(Object.hasOwn(oldSearch.body, "results"), false);
  const beforeDetail = (await responseJson(`${base}/api/posts/same-opaque-id`)).body;
  assert.equal(beforeDetail.post.summary, "知乎官方摘要");
  const webSuccess = await responseJson(`${base}/api/web/search?q=Node`);
  assert.equal(webSuccess.response.status, 200);
  assertEnvelope(webSuccess.body, { query: "Node" });
  assert.equal(webSuccess.body.results[0].id, known.contentId);
  assert.deepEqual((await responseJson(`${base}/api/posts/same-opaque-id`)).body, beforeDetail);
  assert.equal((await fetch(`${base}/api/posts/web-only`)).status, 404);
  const webFailure = await responseJson(`${base}/api/web/search?q=fail`);
  assert.equal(webFailure.response.status, 200);
  assertEnvelope(webFailure.body, { query: "fail", mode: "degraded", reason: "quota_exhausted" });
  assert.deepEqual((await responseJson(`${base}/api/health`)).body, beforeHealth);
  assert.deepEqual((await responseJson(`${base}/api/posts/same-opaque-id`)).body, beforeDetail);
  const cachedWeb = await responseJson(`${base}/api/web/search?q=Node`);
  assertEnvelope(cachedWeb.body, { query: "Node", cached: true });
  const clampedOld = await responseJson(`${base}/api/posts/search?q=Node&limit=99`);
  assert.equal(clampedOld.body.meta.limit, 10);
  assert.equal(clampedOld.body.meta.mode, "official");
  assert.equal(postSearches, 2);
  const related = await responseJson(`${base}/api/posts/related?q=Node&excludeContentId=same-opaque-id`);
  assert.equal(related.response.status, 200);
  assert.equal(related.body.meta.limit, 5);
  assert.equal(related.body.meta.mode, "official");
  assert.deepEqual(related.body.posts.map((post) => post.contentId), ["related-id"]);
  assert.deepEqual(Object.keys(related.body.posts[0]), POST_FIELDS);
  assert.equal(postAnswers, 1);
  assert.equal(webCalls, 2);
  assert.deepEqual((await responseJson(`${base}/api/health`)).body, beforeHealth);
});

test("知乎额度失败不能使全网服务进入冷却或污染已有全网缓存", async (t) => {
  let webCalls = 0;
  const web = mockService(async () => { webCalls++; return [normalizeWebResult(item())]; });
  const posts = createPostsService({
    hasCredentials: true, samplePosts: [], officialClient: {
      search: async () => { throw new OfficialSearchError("rate_or_quota_limited"); },
    },
  });
  const base = await startServer(t, web, posts);
  await responseJson(`${base}/api/web/search?q=first`);
  const failedPosts = await responseJson(`${base}/api/posts/search?q=Node`);
  assert.equal(failedPosts.body.meta.mode, "sample");
  assert.equal(failedPosts.body.meta.fallbackReason, "rate_or_quota_limited");
  const cached = await responseJson(`${base}/api/web/search?q=first`);
  assertEnvelope(cached.body, { query: "first", cached: true });
  const next = await responseJson(`${base}/api/web/search?q=second`);
  assertEnvelope(next.body, { query: "second" });
  assert.equal(webCalls, 2);
  const health = await responseJson(`${base}/api/health`);
  assert.deepEqual(health.body, { status: "ok", mode: "sample", fallbackReason: "rate_or_quota_limited" });
});
