import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import {
  USER_PROFILE_FIELDS, USER_CONTENT_FIELDS, USER_FAVLIST_FIELDS,
  normalizeUserProfile, normalizeOAuthTokenResponse,
  normalizeUserContentsResponse, normalizeUserFavlistsResponse,
} from "../user-normalizer.js";
import {
  createOfficialClient, OfficialSearchError,
  OFFICIAL_USER_CONTENTS_URL, OFFICIAL_USER_COLLECTIONS_URL,
  OFFICIAL_USER_FAVLISTS_URL, OFFICIAL_USER_FAVLIST_CONTENTS_URL,
  OFFICIAL_OAUTH_TOKEN_URL, OFFICIAL_OAUTH_USERINFO_URL,
} from "../official-client.js";
import { createUserAuthService } from "../user-auth-service.js";
import { createPostsService } from "../posts-service.js";
import { createWebSearchService } from "../web-search-service.js";
import { createApiServer } from "../server.js";
import { readConfig } from "../config.js";

// 仅使用随机生成的临时 mock 凭证，绝不读取真实环境变量或本机 .env。
const testSecret = randomUUID();
const testAppId = `app-${randomUUID()}`;
const testAppKey = `key-${randomUUID()}`;
const testOAuthToken = `oauth-${randomUUID()}`;
const testOAuthTokenB = `oauth-b-${randomUUID()}`;
const testRedirectUri = "http://127.0.0.1:3000/api/auth/zhihu/callback";

const baseConfig = readConfig({});
const oauthConfig = readConfig({
  ZHIHU_ACCESS_SECRET: testSecret,
  ZHIHU_OAUTH_APP_ID: testAppId,
  ZHIHU_OAUTH_APP_KEY: testAppKey,
  ZHIHU_OAUTH_REDIRECT_URI: testRedirectUri,
  ZHIHU_OAUTH_SCOPE: "profile,contents,collections",
});

function rawUserProfile(overrides = {}) {
  return {
    Code: 0,
    Data: {
      UserID: "user-1001",
      UrlToken: "zhihu-tester",
      Name: "测试 <b>知友</b> &amp; 用户",
      Headline: "<script>bad()</script>关注工程与知识",
      AvatarUrl: "https://picx.zhimg.com/avatar.jpg",
      ProfileUrl: "https://www.zhihu.com/people/zhihu-tester",
      Gender: 1,
      FollowerCount: "128",
      FollowingCount: 45,
      AnswerCount: 12,
      ArticlesCount: 3,
      Email: "private@example.com",
      Phone: "13800138000",
      AccessToken: testOAuthToken,
      ...overrides,
    },
  };
}

function rawContentItem(id = "ans-1", overrides = {}) {
  return {
    ContentToken: id,
    ContentType: "Answer",
    Title: "如何设计 <em>Node.js</em> 接口？",
    Summary: "<script>x()</script>只取官方 <em>摘要</em> &amp; 链接。",
    Url: `https://www.zhihu.com/question/123/answer/${id}?utm_source=openapi#top`,
    AuthorName: "测试作者",
    VoteUpCount: "88",
    CommentCount: 9,
    CreateTime: Date.parse("2025-03-01T00:00:00Z") / 1000,
    CollectTime: Date.parse("2025-04-01T12:00:00Z") / 1000,
    SecretLeak: testSecret,
    ...overrides,
  };
}

function rawFavlistItem(token = "987654321", overrides = {}) {
  return {
    UrlToken: token,
    Title: "我的 <em>技术</em> 收藏夹",
    Description: "收藏常用回答 &amp; 文章",
    Url: `https://www.zhihu.com/collection/${token}`,
    IsPublic: true,
    ItemCount: 24,
    UpdatedTime: Date.parse("2025-05-01T00:00:00Z") / 1000,
    SecretLeak: testSecret,
    ...overrides,
  };
}

function assertNoSecrets(obj) {
  const serialized = JSON.stringify(obj);
  for (const secret of [testSecret, testAppKey, testOAuthToken, testOAuthTokenB]) {
    assert.equal(serialized.includes(secret), false, "response must never leak credentials");
  }
}

function assertProfileSchema(user) {
  assert.deepEqual(Object.keys(user), USER_PROFILE_FIELDS);
  assert.equal(Object.hasOwn(user, "email"), false);
  assert.equal(Object.hasOwn(user, "phone"), false);
  assertNoSecrets(user);
}

function assertContentSchema(item) {
  assert.deepEqual(Object.keys(item), USER_CONTENT_FIELDS);
  assertNoSecrets(item);
}

function assertFavlistSchema(fav) {
  assert.deepEqual(Object.keys(fav), USER_FAVLIST_FIELDS);
  assertNoSecrets(fav);
}

async function startServer(t, { config = oauthConfig, service, webService, userAuthService } = {}) {
  const server = createApiServer({ config, service, webService, userAuthService });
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

test("用户资料归一化只保留 11 个白名单字段，剥离敏感信息且清洗 HTML", () => {
  const profile = normalizeUserProfile(rawUserProfile());
  assertProfileSchema(profile);
  assert.equal(profile.userId, "user-1001");
  assert.equal(profile.urlToken, "zhihu-tester");
  assert.equal(profile.name, "测试 知友 & 用户");
  assert.equal(profile.headline, "关注工程与知识");
  assert.equal(profile.avatar, "https://picx.zhimg.com/avatar.jpg");
  assert.equal(profile.gender, "male");
  assert.equal(profile.followerCount, 128);
  assert.equal(profile.followingCount, 45);
  assert.equal(profile.answerCount, 12);
  assert.equal(profile.articlesCount, 3);

  // snake_case OAuth 响应且缺失计数时返回 null，不伪造 0
  const minimal = normalizeUserProfile({ uid: 42, name: "知友乙", gender: "female" });
  assertProfileSchema(minimal);
  assert.equal(minimal.userId, "42");
  assert.equal(minimal.gender, "female");
  assert.equal(minimal.followerCount, null);
  assert.equal(minimal.answerCount, null);

  assert.throws(() => normalizeUserProfile({ headline: "无身份" }), TypeError);
  assert.throws(() => normalizeUserProfile({ Code: 20001, Data: { Name: "x" } }), TypeError);
});

test("知乎 /user 实际字段（fullname/avatar_path/hash_id）归一化，且剥离手机号与邮箱", () => {
  const profile = normalizeUserProfile({
    uid: 9001,
    fullname: "知友甲",
    avatar_path: "//picx.zhimg.com/50/v2-abc_s.jpg",
    headline: "一句话介绍",
    hash_id: "abcd-1234",
    gender: "male",
    phone: "13800000000",
    phone_no: "13800000000",
    email: "a@example.com",
  });
  assertProfileSchema(profile);
  assert.equal(profile.userId, "9001");
  assert.equal(profile.urlToken, "abcd-1234");
  assert.equal(profile.name, "知友甲");
  assert.equal(profile.avatar, "https://picx.zhimg.com/50/v2-abc_s.jpg");
  assert.equal(profile.url, "https://www.zhihu.com/people/abcd-1234");
  assert.equal(JSON.stringify(profile).includes("138"), false);
  assert.equal(JSON.stringify(profile).includes("example.com"), false);
});

test("OAuth token、创作内容与收藏夹归一化校验必填项并保守按完整 URL 去重", () => {
  const token = normalizeOAuthTokenResponse({
    access_token: testOAuthToken,
    refresh_token: "refresh-1",
    expires_in: 3600,
    scope: "profile",
  });
  assert.equal(token.accessToken, testOAuthToken);
  assert.equal(token.expiresIn, 3600);
  assert.equal(token.embeddedUser, null);
  assert.throws(() => normalizeOAuthTokenResponse({ expires_in: 3600 }), TypeError);

  const contents = normalizeUserContentsResponse({
    Code: 0,
    Data: {
      Items: [
        rawContentItem("a1"),
        rawContentItem("a1-dup", { Url: "https://www.zhihu.com/question/123/answer/a1?utm_source=openapi#top" }),
        rawContentItem("a2", { Url: "https://www.zhihu.com/question/123/answer/a1?utm_source=openapi#other" }),
      ],
      Paging: { IsEnd: false, NextOffset: 20, Total: 42 },
    },
  });
  assert.equal(contents.items.length, 2);
  contents.items.forEach(assertContentSchema);
  assert.equal(contents.items[0].title, "如何设计 Node.js 接口？");
  assert.equal(contents.items[0].summary, "只取官方 摘要 & 链接。");
  assert.equal(contents.items[0].createdAt, "2025-03-01T00:00:00.000Z");
  assert.equal(contents.items[0].collectedAt, "2025-04-01T12:00:00.000Z");
  assert.deepEqual(contents.paging, { isEnd: false, nextOffset: 20, total: 42 });

  assert.throws(() => normalizeUserContentsResponse({
    Code: 0, Data: { Items: [rawContentItem("bad", { Url: "javascript:alert(1)" })] },
  }), TypeError);

  const favlists = normalizeUserFavlistsResponse({
    Code: 0,
    Data: {
      Items: [rawFavlistItem("100"), rawFavlistItem("100", { Title: "重复" }), rawFavlistItem("200")],
    },
  });
  assert.equal(favlists.favlists.length, 2);
  favlists.favlists.forEach(assertFavlistSchema);
  assert.equal(favlists.favlists[0].title, "我的 技术 收藏夹");
  assert.equal(favlists.favlists[0].isPublic, true);
  assert.throws(() => normalizeUserFavlistsResponse({
    Code: 0, Data: { Items: [rawFavlistItem("", { UrlToken: "" })] },
  }), TypeError);
});

test("配置校验支持可选 OAuth 参数并拒绝非法 URL 或布尔开关", () => {
  assert.equal(baseConfig.oauth.appId, "");
  assert.equal(baseConfig.userOwnerFallback, false);
  assert.equal(oauthConfig.oauth.appId, testAppId);
  assert.equal(oauthConfig.oauth.redirectUri, testRedirectUri);
  assert.equal(readConfig({ ZHIHU_USER_OWNER_FALLBACK: "true" }).userOwnerFallback, true);
  assert.throws(() => readConfig({ ZHIHU_USER_OWNER_FALLBACK: "yes" }));
  assert.throws(() => readConfig({ ZHIHU_OAUTH_REDIRECT_URI: "javascript:alert(1)" }));
  assert.throws(() => readConfig({ ZHIHU_OAUTH_TOKEN_URL: "http://insecure.example/token" }));
  assert.throws(() => readConfig({ ZHIHU_OAUTH_USERINFO_URL: "https://user:pass@openapi.zhihu.com/user" }));
});

test("官方客户端 OAuth 换 token 与用户数据请求：携带 X-OAuth-Token 时强制走 HTTP 不调 CLI", async () => {
  const calls = [];
  const client = createOfficialClient({
    accessSecret: testSecret,
    timeoutMs: 200,
    transport: "auto",
    cliPath: "C:\\fake\\zhihu-cli.exe",
    execFileImpl: () => assert.fail("带 X-OAuth-Token 时绝不能调用 CLI"),
    fetchImpl: async (url, options) => {
      calls.push({ url: url.href, method: options.method, headers: options.headers, body: options.body, redirect: options.redirect });
      if (url.href === OFFICIAL_OAUTH_TOKEN_URL) {
        return Response.json({ access_token: testOAuthToken, expires_in: 1800 });
      }
      if (url.href === OFFICIAL_OAUTH_USERINFO_URL) {
        return Response.json(rawUserProfile());
      }
      if (url.href.startsWith(OFFICIAL_USER_FAVLISTS_URL)) {
        return Response.json({ Code: 0, Data: { Items: [rawFavlistItem("555")] } });
      }
      return Response.json({ Code: 0, Data: { Items: [rawContentItem("c1")], Paging: { IsEnd: true } } });
    },
  });

  const token = await client.exchangeOAuthCode({
    code: "auth-code-123",
    appId: testAppId,
    appKey: testAppKey,
    redirectUri: testRedirectUri,
  });
  assert.equal(token.accessToken, testOAuthToken);
  assert.equal(calls[0].method, "POST");
  assert.equal(calls[0].redirect, "error");
  assert.match(calls[0].body, /grant_type=authorization_code/);
  assert.match(calls[0].body, /(?:^|&)code=auth-code-123(?:&|$)/);
  assert.doesNotMatch(calls[0].body, /authorization_code=/);

  const profile = await client.fetchOAuthUserProfile({ oauthToken: testOAuthToken });
  assertProfileSchema(profile);
  assert.equal(calls[1].headers.Authorization, `Bearer ${testOAuthToken}`);

  const contents = await client.userContents({ contentType: "answer", offset: 10, limit: 5, oauthToken: testOAuthToken });
  assert.equal(contents.items.length, 1);
  assert.equal(calls[2].headers.Authorization, `Bearer ${testSecret}`);
  assert.equal(calls[2].headers["X-OAuth-Token"], testOAuthToken);
  assert.match(calls[2].url, /ContentType=answer/);
  assert.match(calls[2].url, /Offset=10/);

  await client.userCollections({ limit: 8, oauthToken: testOAuthToken });
  assert.ok(calls[3].url.startsWith(`${OFFICIAL_USER_COLLECTIONS_URL}?Limit=8`));
  assert.equal(calls[3].headers["X-OAuth-Token"], testOAuthToken);

  const favlists = await client.userFavlists({ limit: 15, oauthToken: testOAuthToken });
  assert.equal(favlists.favlists[0].urlToken, "555");
  assert.ok(calls[4].url.startsWith(`${OFFICIAL_USER_FAVLISTS_URL}?Limit=15`));

  await client.userFavlistItems({ favlistUrlToken: "555", offset: 2, limit: 10, oauthToken: testOAuthToken });
  assert.ok(calls[5].url.startsWith(`${OFFICIAL_USER_FAVLIST_CONTENTS_URL}?FavlistUrlToken=555&Offset=2&Limit=10`));
  assert.equal(calls[5].headers["X-OAuth-Token"], testOAuthToken);

  await assert.rejects(
    () => client.userFavlistItems({ favlistUrlToken: "../bad", oauthToken: testOAuthToken }),
    (err) => err instanceof OfficialSearchError && err.reason === "invalid_favlist_token",
  );
});

test("owner 模式在无 OAuth token 时可复用 CLI 通道（且通过环境变量注入凭证）", async () => {
  const invoked = [];
  const client = createOfficialClient({
    accessSecret: testSecret,
    timeoutMs: 200,
    transport: "cli",
    cliPath: "C:\\fake\\zhihu-cli.exe",
    execFileImpl: (file, args, options, callback) => {
      invoked.push({ file, args, secret: options.env.ZHIHU_ACCESS_SECRET, shell: options.shell });
      if (args.includes("lists")) {
        callback(null, JSON.stringify({ Code: 0, Data: { Items: [rawFavlistItem("owner-fav")] } }));
      } else {
        callback(null, JSON.stringify({ Code: 0, Data: { Items: [rawContentItem("owner-item")] } }));
      }
    },
    fetchImpl: () => assert.fail("CLI 模式不应走 HTTP"),
  });

  const collections = await client.userCollections({ limit: 12 });
  assert.equal(collections.items[0].contentId, "owner-item");
  assert.deepEqual(invoked[0].args.slice(0, 5), ["me", "favorites", "recent", "--limit", "12"]);
  assert.equal(invoked[0].secret, testSecret);
  assert.equal(invoked[0].shell, false);

  const favlists = await client.userFavlists({ limit: 5 });
  assert.equal(favlists.favlists[0].urlToken, "owner-fav");
  assert.deepEqual(invoked[1].args.slice(0, 5), ["me", "favorites", "lists", "--limit", "5"]);
});

test("未配置 OAuth 时登录与用户接口平滑不可用，不发送任何上游请求", async () => {
  const service = createUserAuthService({
    officialClient: {
      exchangeOAuthCode: () => assert.fail("未配置 OAuth 不应请求上游"),
      userContents: () => assert.fail("默认关闭 owner fallback 不应请求上游"),
      userCollections: () => assert.fail("默认关闭 owner fallback 不应请求上游"),
    },
    hasDataCredentials: true,
    oauth: baseConfig.oauth,
    allowOwnerFallback: false,
  });

  const login = service.startLogin();
  assert.equal(login.authorizeUrl, null);
  assert.equal(login.meta.mode, "unavailable");
  assert.equal(login.meta.fallbackReason, "oauth_not_configured");

  const status = service.getStatus("");
  assert.equal(status.authenticated, false);
  assert.equal(status.meta.oauthConfigured, false);
  assert.equal(status.meta.dataApiConfigured, true);

  const collections = await service.getCollections("");
  assert.deepEqual(collections.items, []);
  assert.equal(collections.meta.mode, "unavailable");
  assert.equal(collections.meta.fallbackReason, "oauth_not_configured");
});

test("显式开启 ownerFallback 时可用现有 ZHIHU_ACCESS_SECRET 读取本人创作与收藏", async () => {
  let hits = 0;
  const service = createUserAuthService({
    officialClient: createOfficialClient({
      accessSecret: testSecret,
      transport: "http",
      cliPath: "",
      fetchImpl: async (url, options) => {
        hits++;
        assert.equal(options.headers["X-OAuth-Token"], undefined);
        if (url.href.startsWith(OFFICIAL_USER_FAVLISTS_URL)) {
          return Response.json({ Code: 0, Data: { Items: [rawFavlistItem("dev-fav")] } });
        }
        return Response.json({ Code: 0, Data: { Items: [rawContentItem("dev-1")] } });
      },
    }),
    hasDataCredentials: true,
    oauth: baseConfig.oauth,
    allowOwnerFallback: true,
  });

  const status = service.getStatus("");
  assert.equal(status.meta.authMode, "owner_secret");
  assert.equal(status.meta.ownerFallbackEnabled, true);

  const c1 = await service.getCollections("", { limit: 10 });
  assert.equal(c1.meta.mode, "official");
  assert.equal(c1.meta.authMode, "owner_secret");
  assert.equal(c1.meta.cached, false);
  assert.equal(c1.items.length, 1);

  const c2 = await service.getCollections("", { limit: 10 });
  assert.equal(c2.meta.cached, true);
  assert.equal(hits, 1);

  const favs = await service.getFavlists("", { limit: 10 });
  assert.equal(favs.favlists[0].urlToken, "dev-fav");
});

test("OAuth 完整生命周期：一次性 state 防重放、多用户缓存隔离、刷新鉴权失效踢出、登出清缓存", async () => {
  let clock = 10000;
  let seq = 0;
  let contentCalls = 0;
  let profileRevoked = false;

  const client = createOfficialClient({
    accessSecret: testSecret,
    transport: "http",
    cliPath: "",
    fetchImpl: async (url, options) => {
      if (url.href === OFFICIAL_OAUTH_TOKEN_URL) {
        const isUserB = options.body.includes("code-b");
        return Response.json({ access_token: isUserB ? testOAuthTokenB : testOAuthToken, expires_in: 120 });
      }
      if (url.href === OFFICIAL_OAUTH_USERINFO_URL) {
        if (profileRevoked) return new Response(null, { status: 401 });
        const isUserB = options.headers.Authorization === `Bearer ${testOAuthTokenB}`;
        return Response.json(rawUserProfile(isUserB ? { UserID: "user-2", Name: "用户乙" } : { UserID: "user-1", Name: "用户甲" }));
      }
      if (url.href.startsWith(OFFICIAL_USER_CONTENTS_URL)) {
        contentCalls++;
        const isUserB = options.headers["X-OAuth-Token"] === testOAuthTokenB;
        return Response.json({
          Code: 0,
          Data: { Items: [rawContentItem(isUserB ? "b-post" : "a-post")] },
        });
      }
      return Response.json({ Code: 0, Data: { Items: [] } });
    },
  });

  const service = createUserAuthService({
    officialClient: client,
    hasDataCredentials: true,
    oauth: oauthConfig.oauth,
    now: () => clock,
    tokenGenerator: () => `tok-${++seq}`,
  });

  const loginA = service.startLogin();
  assert.equal(loginA.meta.mode, "official");
  assert.match(loginA.authorizeUrl, /app_id=/);
  assert.match(loginA.authorizeUrl, /state=tok-1/);

  const cbA = await service.handleCallback({ code: "code-a", state: loginA.state });
  assert.equal(cbA.authenticated, true);
  assert.equal(cbA.user.userId, "user-1");
  assertNoSecrets(cbA);

  // 同一个 state 重放必须被拒绝
  const replay = await service.handleCallback({ code: "code-a", state: loginA.state });
  assert.equal(replay.authenticated, false);
  assert.equal(replay.meta.fallbackReason, "invalid_oauth_state");

  // 第二个用户登录，验证缓存严格按会话隔离
  const loginB = service.startLogin();
  const cbB = await service.handleCallback({ code: "code-b", state: loginB.state });
  assert.equal(cbB.user.userId, "user-2");

  const contentsA = await service.getContents(cbA.sessionId);
  const contentsB = await service.getContents(cbB.sessionId);
  assert.equal(contentsA.items[0].contentId, "a-post");
  assert.equal(contentsB.items[0].contentId, "b-post");
  assert.equal(contentCalls, 2);

  // 登出用户 A 后，会话失效且其缓存被清除
  service.logout(cbA.sessionId);
  assert.equal(service.getStatus(cbA.sessionId).authenticated, false);
  const afterLogout = await service.getContents(cbA.sessionId);
  assert.equal(afterLogout.meta.fallbackReason, "not_authenticated");

  // 用户 B 刷新资料遇到 401 时自动失效会话
  profileRevoked = true;
  const revoked = await service.getProfile(cbB.sessionId, { refresh: true });
  assert.equal(revoked.user, null);
  assert.equal(revoked.meta.fallbackReason, "auth_error");
  assert.equal(service.getStatus(cbB.sessionId).authenticated, false);

  // 过期 state 拒绝
  const loginC = service.startLogin();
  clock += oauthConfig.oauth.stateTtlMs + 1;
  const expiredState = await service.handleCallback({ code: "code-c", state: loginC.state });
  assert.equal(expiredState.meta.fallbackReason, "invalid_oauth_state");
});

test("知乎回调不返 state 时：消费最近签发的待用 state 并标记临时联调", async () => {
  const client = {
    exchangeOAuthCode: async () => ({ accessToken: "token-missing-state", expiresIn: 3600 }),
    fetchOAuthUserProfile: async () => ({ userId: "user-ms", name: "演示", avatar: "", headline: "" }),
  };
  let seq = 0;
  const makeService = () => createUserAuthService({
    officialClient: client,
    hasDataCredentials: true,
    oauth: oauthConfig.oauth,
    now: () => Date.now(),
    tokenGenerator: () => `tok-ms-${++seq}`,
  });

  const none = makeService();
  const noPending = await none.handleCallback({ code: "code-x" });
  assert.equal(noPending.authenticated, false);
  assert.equal(noPending.meta.fallbackReason, "invalid_oauth_state");

  const single = makeService();
  single.startLogin();
  const accepted = await single.handleCallback({ code: "code-x" });
  assert.equal(accepted.authenticated, true);
  assert.equal(accepted.meta.stateFallback, "missing_state_latest_pending");

  // 同时挂起多个 state（比如用户在页面上连点两次）也不该把登录卡死：消费最近一个，其余待用态保留。
  const twice = makeService();
  const first = twice.startLogin();
  const second = twice.startLogin();
  const acceptedTwice = await twice.handleCallback({ code: "code-y" });
  assert.equal(acceptedTwice.authenticated, true);
  assert.equal(acceptedTwice.meta.stateFallback, "missing_state_latest_pending");
  const leftover = await twice.handleCallback({ code: "code-z", state: first.state });
  assert.equal(leftover.authenticated, true);
  assert.equal(second.state.length > 0, true);

  // 带 state 但不是我们签发的一律拒绝
  const bogus = makeService();
  bogus.startLogin();
  const rejected = await bogus.handleCallback({ code: "code-w", state: "not-issued-by-us" });
  assert.equal(rejected.authenticated, false);
  assert.equal(rejected.meta.fallbackReason, "invalid_oauth_state");
});

test("HTTP 端到端：OAuth 登录、Cookie 与 X-Zhihu-Session、收藏夹与创作接口、参数校验与状态隔离", async (t) => {
  const client = createOfficialClient({
    accessSecret: testSecret,
    transport: "http",
    cliPath: "",
    fetchImpl: async (url) => {
      if (url.href === OFFICIAL_OAUTH_TOKEN_URL) {
        return Response.json({ access_token: testOAuthToken, expires_in: 3600 });
      }
      if (url.href === OFFICIAL_OAUTH_USERINFO_URL) {
        return Response.json(rawUserProfile());
      }
      if (url.href.startsWith(OFFICIAL_USER_FAVLISTS_URL)) {
        return Response.json({ Code: 0, Data: { Items: [rawFavlistItem("fav-99")] } });
      }
      if (url.href.startsWith(OFFICIAL_USER_FAVLIST_CONTENTS_URL)) {
        return Response.json({ Code: 0, Data: { Items: [rawContentItem("fav-ans-1")], Paging: { IsEnd: true, NextOffset: null, Total: 1 } } });
      }
      if (url.href.startsWith(OFFICIAL_USER_COLLECTIONS_URL)) {
        return Response.json({ Code: 0, Data: { Items: [rawContentItem("recent-col-1")] } });
      }
      if (url.href.startsWith(OFFICIAL_USER_CONTENTS_URL)) {
        return Response.json({ Code: 0, Data: { Items: [rawContentItem("my-ans-1")], Paging: { IsEnd: false, NextOffset: 20, Total: 30 } } });
      }
      return new Response(null, { status: 404 });
    },
  });

  const userAuthService = createUserAuthService({
    officialClient: client,
    hasDataCredentials: true,
    oauth: oauthConfig.oauth,
  });
  const postsService = createPostsService({ hasCredentials: false });
  const webService = createWebSearchService({ hasCredentials: false });

  const base = await startServer(t, {
    config: { ...oauthConfig, corsOrigins: ["chrome-extension://test-ext"] },
    service: postsService,
    webService,
    userAuthService,
  });

  // 1. 预检支持 X-Zhihu-Session 与白名单凭据
  const preflight = await fetch(`${base}/api/user/profile`, {
    method: "OPTIONS",
    headers: { Origin: "chrome-extension://test-ext" },
  });
  assert.equal(preflight.status, 204);
  assert.match(preflight.headers.get("access-control-allow-headers"), /X-Zhihu-Session/);
  assert.equal(preflight.headers.get("access-control-allow-credentials"), "true");

  // 2. 登录跳转与 JSON 模式
  const loginJsonRes = await fetch(`${base}/api/auth/zhihu/login`);
  assert.equal(loginJsonRes.status, 200);
  const loginJson = await loginJsonRes.json();
  assert.ok(loginJson.authorizeUrl.startsWith("https://openapi.zhihu.com/authorize?"));
  assert.ok(loginJson.state);

  const loginRedirectRes = await fetch(`${base}/api/auth/zhihu/login?redirect=1`, { redirect: "manual" });
  assert.equal(loginRedirectRes.status, 302);
  assert.ok(loginRedirectRes.headers.get("location").startsWith("https://openapi.zhihu.com/authorize?"));

  // 3. OAuth 回调：用户取消授权
  const denied = await (await fetch(`${base}/api/auth/zhihu/callback?error=access_denied&error_description=raw_secret`)).json();
  assert.equal(denied.authenticated, false);
  assert.equal(denied.meta.fallbackReason, "permission_denied");
  assert.equal(JSON.stringify(denied).includes("raw_secret"), false);

  // 4. OAuth 回调成功：设置 HttpOnly Cookie 并返回 sessionId
  const cbRes = await fetch(`${base}/api/auth/zhihu/callback?authorization_code=valid-code&state=${encodeURIComponent(loginJson.state)}`);
  assert.equal(cbRes.status, 200);
  const setCookie = cbRes.headers.get("set-cookie");
  assert.match(setCookie, /zhitan_zhihu_session=/);
  assert.match(setCookie, /HttpOnly/);
  assert.match(setCookie, /SameSite=Lax/);
  const cbBody = await cbRes.json();
  assert.equal(cbBody.authenticated, true);
  assertProfileSchema(cbBody.user);
  assertNoSecrets(cbBody);

  const cookiePair = setCookie.split(";")[0];

  // 5. Cookie 方式读取 profile & contents
  const profileBody = await (await fetch(`${base}/api/user/profile`, { headers: { Cookie: cookiePair } })).json();
  assertProfileSchema(profileBody.user);
  assert.equal(profileBody.meta.mode, "official");

  const contentsBody = await (await fetch(`${base}/api/user/contents?contentType=answer&offset=0&limit=99&sortField=like_count&sortOrder=desc`, {
    headers: { Cookie: cookiePair },
  })).json();
  assert.equal(contentsBody.meta.limit, 50); // 截断到官方上限 50
  assert.equal(contentsBody.items[0].contentId, "my-ans-1");
  assertContentSchema(contentsBody.items[0]);

  // 6. X-Zhihu-Session 方式读取近期收藏、收藏夹列表、指定收藏夹内容
  const authHeaders = { "X-Zhihu-Session": cbBody.sessionId };
  const collectionsBody = await (await fetch(`${base}/api/user/collections?limit=15`, { headers: authHeaders })).json();
  assert.equal(collectionsBody.items[0].contentId, "recent-col-1");
  assertContentSchema(collectionsBody.items[0]);

  const favlistsBody = await (await fetch(`${base}/api/user/favlists?limit=10`, { headers: authHeaders })).json();
  assert.equal(favlistsBody.favlists[0].urlToken, "fav-99");
  assertFavlistSchema(favlistsBody.favlists[0]);

  const favItemsBody = await (await fetch(`${base}/api/user/favlists/fav-99/items?offset=0&limit=10`, { headers: authHeaders })).json();
  assert.equal(favItemsBody.items[0].contentId, "fav-ans-1");
  assert.equal(favItemsBody.meta.favlistUrlToken, "fav-99");
  assertContentSchema(favItemsBody.items[0]);

  // 7. 参数校验与方法校验
  for (const badRoute of [
    "/api/auth/zhihu/status?extra=1",
    "/api/auth/zhihu/login?redirect=maybe",
    "/api/auth/zhihu/callback?state=only",
    "/api/auth/zhihu/callback?code=a&authorization_code=b&state=s",
    "/api/user/contents?contentType=unknown",
    "/api/user/contents?offset=-1",
    "/api/user/contents?limit=0",
    "/api/user/collections?offset=10",
    "/api/user/favlists?extra=1",
    "/api/user/favlists/bad!token/items",
    "/api/user/favlists/fav-99/items?limit=abc",
  ]) {
    assert.equal((await fetch(base + badRoute, { headers: authHeaders })).status, 400, badRoute);
  }
  const wrongLogout = await fetch(`${base}/api/auth/zhihu/logout`, { method: "GET" });
  assert.equal(wrongLogout.status, 405);
  assert.equal(wrongLogout.headers.get("allow"), "POST, OPTIONS");

  const wrongProfile = await fetch(`${base}/api/user/profile`, { method: "POST" });
  assert.equal(wrongProfile.status, 405);

  // 8. 退出登录清除 Cookie 与会话，且不影响 /api/health
  const logoutRes = await fetch(`${base}/api/auth/zhihu/logout`, { method: "POST", headers: authHeaders });
  assert.equal(logoutRes.status, 200);
  assert.match(logoutRes.headers.get("set-cookie"), /Max-Age=0/);

  const statusAfter = await (await fetch(`${base}/api/auth/zhihu/status`, { headers: authHeaders })).json();
  assert.equal(statusAfter.authenticated, false);

  const health = await (await fetch(`${base}/api/health`)).json();
  assert.deepEqual(health, { status: "ok", mode: "sample", fallbackReason: "missing_credentials" });
});
