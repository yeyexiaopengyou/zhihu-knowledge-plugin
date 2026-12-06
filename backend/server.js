import { describePosts, sortSearchItems } from './result-analysis.js';
import http from "node:http";
import path from "node:path";
import { createReadStream } from "node:fs";
import { appendFile, readFile, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { loadBackendEnv, readConfig, ROOT_DIR } from "./config.js";
import { createOfficialClient } from "./official-client.js";
import { createPostsService } from "./posts-service.js";
import { createWebSearchService } from "./web-search-service.js";
import { createUserAuthService } from "./user-auth-service.js";
import { handleDebate } from "./debate.js";
import { questionUrlFromSource } from "./normalizer.js";

import { createQuestionnaireGateway } from "./topic-context/server.js";
import { createStanceAnalysis } from './stance-analysis.js';
import { createChatModelClient, readModelConfig, readFinalKey } from "./topic-context/model-api.js";
import { configureZhihuLlm } from "./llm.js";

class RequestError extends Error {}

const appAssets = new Map([
  ["index.html", "text/html"],
  ...["boot.js", "pixel-hero.js", "debate-stage.js", "cover.js", "app.js", "debate-collect.js",
    "owner-card.js", "cardtape.js", "tapes.js"].map(name => [name, "text/javascript"]),
  ...["styles.css", "cardtape.css", "cover.css", "debate-stage.css", "debate-stage-themes.css",
    "debate-collect.css", "owner-card.css"].map(name => [name, "text/css"]),
  ["cover/lanterns.jpg", "image/jpeg"],
  ["fonts/fusion-pixel-12px-zh_hans.woff2", "font/woff2"],
  ...["cursors/pointer.png", "cursors/zoom.png"].map(name => [name, "image/png"]),
  ["data/sample-posts.json", "application/json"],
]);

/* /app/ 下的像素素材（小屋形象、坐骑、食物、宝箱、金币）数量多且会继续加，
   逐个列进 appAssets 一定会漏；这里按目录放行，并只认安全的图片/JSON 扩展名。 */
const APP_ASSET_DIRS = ["hut/"];
const APP_ASSET_EXT = new Map([
  [".png", "image/png"],
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".webp", "image/webp"],
  [".gif", "image/gif"],
  [".json", "application/json"],
]);

function appAssetType(file) {
  const exact = appAssets.get(file);
  if (exact) return exact;
  if (!APP_ASSET_DIRS.some((dir) => file.startsWith(dir))) return "";
  if (file.includes("..") || file.includes("\\") || file.startsWith("/")) return "";
  return APP_ASSET_EXT.get(path.extname(file).toLowerCase()) || "";
}

async function serveRangeFile(req, res, filePath, contentType) {
  let fileStat;
  try {
    fileStat = await stat(filePath);
  } catch {
    json(res, 404, { error: { code: "not_found", message: "Asset not found" } });
    return;
  }
  const total = fileStat.size;
  const headers = {
    "Content-Type": contentType,
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=86400",
    "X-Content-Type-Options": "nosniff",
  };
  const rangeHeader = req.headers.range;
  if (rangeHeader) {
    const match = /^bytes=(\d*)-(\d*)$/i.exec(String(rangeHeader).trim());
    if (!match || (match[1] === "" && match[2] === "")) {
      res.writeHead(416, { ...headers, "Content-Range": `bytes */${total}` });
      res.end();
      return;
    }
    let start;
    let end;
    if (match[1] === "") {
      const suffix = Number(match[2]);
      if (!Number.isSafeInteger(suffix) || suffix <= 0) {
        res.writeHead(416, { ...headers, "Content-Range": `bytes */${total}` });
        res.end();
        return;
      }
      start = Math.max(0, total - suffix);
      end = total - 1;
    } else {
      start = Number(match[1]);
      end = match[2] === "" ? total - 1 : Math.min(Number(match[2]), total - 1);
    }
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || start > end || start >= total) {
      res.writeHead(416, { ...headers, "Content-Range": `bytes */${total}` });
      res.end();
      return;
    }
    const chunkSize = end - start + 1;
    res.writeHead(206, {
      ...headers,
      "Content-Range": `bytes ${start}-${end}/${total}`,
      "Content-Length": String(chunkSize),
    });
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    const stream = createReadStream(filePath, { start, end });
    res.on("close", () => stream.destroy());
    stream.on("error", () => { if (!res.destroyed) res.destroy(); });
    stream.pipe(res);
    return;
  }
  res.writeHead(200, { ...headers, "Content-Length": String(total) });
  if (req.method === "HEAD") {
    res.end();
    return;
  }
  const stream = createReadStream(filePath);
  res.on("close", () => stream.destroy());
  stream.on("error", () => { if (!res.destroyed) res.destroy(); });
  stream.pipe(res);
}

function singleParameter(params, name) {
  if (params.getAll(name).length > 1) throw new RequestError(`${name} must appear at most once`);
  return params.get(name);
}

function searchParameters(params, defaultLimit, maxLimit = 10) {
  const query = singleParameter(params, "q")?.trim();
  if (!query || query.length > 300) throw new RequestError("q is required and must contain 1-300 characters");
  const rawLimit = singleParameter(params, "limit");
  let limit = defaultLimit;
  if (rawLimit !== null) {
    if (!/^\d+$/.test(rawLimit) || !Number.isSafeInteger(Number(rawLimit)) || Number(rawLimit) < 1) {
      throw new RequestError("limit must be a positive integer");
    }
    limit = Math.min(Number(rawLimit), maxLimit);
  }
  return { query, limit };
}

function validateId(id) {
  if (!id || id.length > 200 || /[\p{Cc}/\\]/u.test(id) || id !== id.trim()) {
    throw new RequestError("contentId must contain 1-200 characters without path separators");
  }
  return id;
}

const SESSION_COOKIE_NAME = "zhitan_zhihu_session";
const FAVLIST_TOKEN_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
const USER_CONTENT_TYPES = new Set(["all", "answer", "article", "zvideo", "pin", "question"]);
const USER_SORT_FIELDS = new Set(["ts", "like_count"]);
const USER_SORT_ORDERS = new Set(["desc", "asc"]);

function assertAllowedParams(params, allowed) {
  for (const name of params.keys()) {
    if (!allowed.includes(name)) throw new RequestError(`Unsupported parameter: ${name}`);
  }
}

function positiveIntParam(params, name, defaultValue, maxValue) {
  const raw = singleParameter(params, name);
  if (raw === null) return defaultValue;
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(Number(raw)) || Number(raw) < 1) {
    throw new RequestError(`${name} must be a positive integer`);
  }
  return Math.min(Number(raw), maxValue);
}

function nonNegativeIntParam(params, name, defaultValue) {
  const raw = singleParameter(params, name);
  if (raw === null) return defaultValue;
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(Number(raw))) {
    throw new RequestError(`${name} must be a non-negative integer`);
  }
  return Number(raw);
}

function enumParam(params, name, defaultValue, allowedSet) {
  const raw = singleParameter(params, name);
  if (raw === null) return defaultValue;
  if (!allowedSet.has(raw)) throw new RequestError(`Invalid ${name}`);
  return raw;
}

function boolParam(params, name, defaultValue = false) {
  const raw = singleParameter(params, name);
  if (raw === null) return defaultValue;
  if (raw === "1" || raw === "true") return true;
  if (raw === "0" || raw === "false") return false;
  throw new RequestError(`${name} must be 1, 0, true, or false`);
}

function readSessionId(req) {
  const header = req.headers["x-zhihu-session"];
  if (typeof header === "string") {
    const trimmed = header.trim();
    if (trimmed && trimmed.length <= 200 && !/[\p{Cc}]/u.test(trimmed)) return trimmed;
  }
  const cookieHeader = req.headers.cookie;
  if (typeof cookieHeader !== "string" || !cookieHeader) return "";
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    if (key !== SESSION_COOKIE_NAME) continue;
    const val = part.slice(idx + 1).trim();
    if (val && val.length <= 200 && !/[\p{Cc}]/u.test(val)) return val;
  }
  return "";
}

function setSessionCookie(res, sessionId, maxAgeSeconds) {
  const maxAge = Math.max(1, Math.floor(maxAgeSeconds || 3600));
  res.setHeader("Set-Cookie", `${SESSION_COOKIE_NAME}=${sessionId}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}`);
}

function clearSessionCookie(res) {
  res.setHeader("Set-Cookie", `${SESSION_COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`);
}

// 同源请求（公网部署后浏览器会带 https://<自己的域名> 的 Origin）不属于跨域，必须直接放行；
// 否则 Render / 自定义域名下所有 /api/* 都会被当成未授权 Origin 打回 403。
function isSameHostOrigin(req, origin) {
  if (!origin) return true;
  try {
    return new URL(origin).host.toLowerCase() === String(req.headers.host || "").toLowerCase();
  } catch {
    return false;
  }
}

function applyCors(req, res, origins) {
  const origin = req.headers.origin;
  const sameHost = isSameHostOrigin(req, origin);
  const allowed = !origin || sameHost || origins.includes("*") || origins.includes(origin);
  if (origins.includes("*")) res.setHeader("Access-Control-Allow-Origin", "*");
  else {
    res.setHeader("Vary", "Origin");
    if (origin && origins.includes(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Access-Control-Allow-Credentials", "true");
    }
  }
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Accept, X-Zhihu-Session");
  res.setHeader("Access-Control-Max-Age", "600");
  if (allowed && req.method === "OPTIONS" && req.headers["access-control-request-private-network"] === "true") {
    res.setHeader("Access-Control-Allow-Private-Network", "true");
  }
  return allowed;
}

function json(res, statusCode, payload) {
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

function wantsOAuthCallbackHtml(req) {
  return String(req.headers["sec-fetch-dest"] || "").toLowerCase() === "document";
}

function escapeCallbackHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeOAuthReasonCode(reason) {
  const value = String(reason || "").trim();
  return /^[a-z0-9_]{1,80}$/i.test(value) ? value : "";
}

function oauthCallbackReasonText(reason) {
  switch (String(reason || "")) {
    case "oauth_not_configured":
      return "本机还没配置知乎 OAuth 应用凭证，请先在 backend/.env 填好应用信息。";
    case "invalid_oauth_state":
      return "这次登录状态已失效，请回到知探重新点「连接知乎账户」。";
    case "permission_denied":
      return "你取消了授权，或未授予所需权限。可以关闭本页，再在知探里重试。";
    case "redirect_uri_mismatch":
      return "回调地址和知乎开放平台登记的地址不完全一致（协议、域名、路径都要逐字相同）。请核对后端 ZHIHU_OAUTH_REDIRECT_URI 与知乎侧登记值。";
    case "invalid_request":
      return "知乎拒绝了这次换登录态请求，可能是参数或回调地址不被接受。请关闭本页后重试。";
    case "auth_error":
      return "授权没有完成。请关闭本页，回到知探再试一次。";
    case "missing_credentials":
      return "中转站缺少知乎数据接口密钥，暂时读不到账户资料。";
    case "rate_or_quota_limited":
    case "quota_exhausted":
      return "知乎接口暂时限流，请稍后再试。";
    case "timeout":
    case "network_error":
      return "连知乎开放平台超时或网络异常，请稍后再试。";
    case "invalid_response":
      return "知乎返回的登录结果格式和预期不一致，换登录态没有成功。请关闭本页后重试。";
    case "api_error":
      return "知乎接口返回了未能识别的错误，换登录态没有成功。请关闭本页后重试。";
    case "http_error":
      return "向知乎换登录态时请求没有成功。请关闭本页后重试。";
    case "not_authenticated":
      return "授权后没有拿到可用的登录态，请关闭本页后重试。";
    default:
      return "授权没有完成，请回到知探重试。";
  }
}

function sanitizeOAuthDebug(details) {
  if (!details || typeof details !== "object") return null;
  const out = {};
  if (Number.isInteger(details.httpStatus)) out.httpStatus = details.httpStatus;
  if (typeof details.officialCode === "number" && Number.isSafeInteger(details.officialCode)) {
    out.officialCode = details.officialCode;
  }
  if (typeof details.oauthError === "string" && /^[a-z0-9_.-]{1,80}$/i.test(details.oauthError)) {
    out.oauthError = details.oauthError;
  }
  if (typeof details.message === "string") {
    const message = details.message.trim().slice(0, 120);
    if (message && !/(token|secret|bearer|authorization|app_key|access_)/i.test(message)) {
      out.message = message;
    }
  }
  return Object.keys(out).length ? out : null;
}

function logOAuthCallbackFailure(reason, details) {
  const code = safeOAuthReasonCode(reason) || "unknown";
  const debug = sanitizeOAuthDebug(details);
  const parts = [`reason=${code}`];
  if (debug?.httpStatus) parts.push(`http=${debug.httpStatus}`);
  if (debug?.officialCode !== undefined) parts.push(`officialCode=${debug.officialCode}`);
  if (debug?.oauthError) parts.push(`oauthError=${debug.oauthError}`);
  if (debug?.message) parts.push(`message=${debug.message.replace(/[\r\n]+/g, " ")}`);
  const line = `${new Date().toISOString()} ${parts.join(" ")}\n`;
  // 容器里文件是临时的，同时打一行到 stderr，云端日志（railway logs / render logs）才看得到。
  console.error(`[oauth-callback] ${parts.join(" ")}`);
  appendFile(path.join(ROOT_DIR, "backend", "oauth-callback.log"), line, "utf8").catch(() => {});
}

function publicOAuthCallbackResult(result) {
  if (!result || !result.meta || !Object.prototype.hasOwnProperty.call(result.meta, "oauthDebug")) return result;
  const { oauthDebug, ...meta } = result.meta;
  return { ...result, meta };
}
function renderOAuthCallbackHtml(result) {
  const ok = Boolean(result && result.authenticated && result.sessionId);
  const sessionId = ok ? String(result.sessionId) : "";
  const user = ok && result.user && typeof result.user === "object" ? result.user : null;
  const reason = result && result.meta ? result.meta.fallbackReason : "";
  const payload = {
    source: "zhitan-zhihu-auth",
    authenticated: ok,
    sessionId: sessionId || null,
    user: user ? {
      name: String(user.name || ""),
      avatar: String(user.avatar || ""),
      headline: String(user.headline || ""),
    } : null,
    fallbackReason: reason || null,
  };
  const title = ok ? "知乎账户已连接" : "未能连接知乎账户";
  const lead = ok
    ? `已连接${user && user.name ? " 「" + String(user.name) + "」" : ""}。可以关闭本页，回到知探账户页查看公开收藏夹。`
    : oauthCallbackReasonText(reason);
  const safePayload = JSON.stringify(payload).replace(/</g, "\u003c");
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeCallbackHtml(title)}</title>
  <style>
    body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f7f3ea;color:#1f2a24;font:16px/1.6 system-ui,sans-serif;padding:24px}
    .card{max-width:28rem;background:#fffdf8;border:1px solid #e5dcc8;border-radius:16px;padding:24px 22px;box-shadow:0 10px 30px rgba(40,30,10,.06)}
    h1{margin:0 0 10px;font-size:1.25rem}
    p{margin:0 0 14px;color:#5b645e}
    button{appearance:none;border:0;border-radius:999px;padding:.7rem 1.1rem;background:#1772f6;color:#fff;font-weight:600;cursor:pointer}
    .hint{margin-top:12px;font-size:13px;color:#8590a6}
  </style>
</head>
<body>
  <main class="card">
    <h1>${escapeCallbackHtml(title)}</h1>
    <p>${escapeCallbackHtml(lead)}</p>
    <button type="button" id="close-btn">关闭本页</button>
    <p class="hint">知探只会留下本地会话号，不会把知乎令牌交给页面。</p>
    ${!ok && safeOAuthReasonCode(reason) ? ("<p class=\"hint\">原因代码：" + escapeCallbackHtml(safeOAuthReasonCode(reason)) + "</p>") : ""}
  </main>
  <script>
    (function () {
      var payload = ${safePayload};
      try {
        if (window.opener && !window.opener.closed) {
          window.opener.postMessage(payload, "*");
        }
      } catch (err) {}
      var btn = document.getElementById("close-btn");
      if (btn) btn.addEventListener("click", function () {
        try { window.close(); } catch (err) {}
        document.body.insertAdjacentHTML("beforeend", "<p class=\"hint\">若页面没有自动关闭，请手动关掉这个标签页。</p>");
      });
    })();
  </script>
</body>
</html>`;
}

function sendOAuthCallback(req, res, result) {
  const ok = Boolean(result && result.authenticated && result.sessionId);
  if (!ok) {
    const reason = result && result.meta ? result.meta.fallbackReason : "";
    logOAuthCallbackFailure(reason, result && result.meta ? result.meta.oauthDebug : null);
  }
  const publicResult = publicOAuthCallbackResult(result);
  if (wantsOAuthCallbackHtml(req)) {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
    res.end(renderOAuthCallbackHtml(publicResult));
    return;
  }
  json(res, 200, publicResult);
}

export function createApiServer({ config = readConfig(), service, webService, userAuthService } = {}) {
  const postsService = service || createPostsService({
    officialClient: createOfficialClient(config),
    hasCredentials: Boolean(config.accessSecret),
    cacheTtlMs: config.cacheTtlMs,
    cacheMaxEntries: config.cacheMaxEntries,
  });
  const webSearchService = webService || createWebSearchService({
    officialClient: createOfficialClient(config),
    hasCredentials: Boolean(config.accessSecret),
    cacheTtlMs: config.cacheTtlMs,
    cacheMaxEntries: config.cacheMaxEntries,
  });
  const authService = userAuthService || createUserAuthService({
    officialClient: createOfficialClient(config),
    hasDataCredentials: Boolean(config.accessSecret),
    oauth: config.oauth,
    allowOwnerFallback: Boolean(config.userOwnerFallback),
    cacheTtlMs: config.cacheTtlMs,
    cacheMaxEntries: config.cacheMaxEntries,
  });
  const stance = createStanceAnalysis(createChatModelClient({config: readModelConfig(process.env, {
    readSecret: () => config.zhidaKey || config.accessSecret || '',
  })}));
  const questionnaire = createQuestionnaireGateway({
    stance,
    accessSecret: config.accessSecret,
    modelKey: config.zhidaKey || config.accessSecret,
  });
  const server = http.createServer(async (req, res) => {
    const pathname = (req.url || "").split("?")[0];
    // Public Demo: judges open the deploy origin root; send them to the web UI.
    if (req.method === "GET" && (pathname === "/" || pathname === "")) {
      const q = (req.url || "").includes("?") ? req.url.slice(req.url.indexOf("?")) : "";
      res.writeHead(302, { Location: "/app/" + q, "Cache-Control": "no-store" });
      res.end();
      return;
    }
    if (req.method === "GET" && pathname === "/app") {
      res.writeHead(308, { Location: "/app/" + ((req.url || "").includes("?") ? req.url.slice(req.url.indexOf("?")) : "") });
      res.end();
      return;
    }
    if (req.method === "GET" && pathname.startsWith("/app/")) {
      const file = pathname.slice(5) || "index.html";
      const type = appAssetType(file);
      if (!type) return json(res, 404, { error: { code: "not_found", message: "App asset not found" } });
      try {
        const data = await readFile(path.join(ROOT_DIR, "web", file));
        const contentType = type.startsWith("text/") ? type + "; charset=utf-8" : type;
        res.writeHead(200, { "Content-Type": contentType, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
        res.end(data);
      } catch {
        json(res, 404, { error: { code: "not_found", message: "App asset not found" } });
      }
      return;
    }
    if ((req.method === "GET" || req.method === "HEAD") && (pathname === "/demo" || pathname === "/demo/")) {
      try {
        const data = await readFile(path.join(ROOT_DIR, "demo", "index.html"));
        res.writeHead(200, {
          "Content-Type": "text/html; charset=utf-8",
          "Content-Length": String(data.length),
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
        });
        if (req.method === "HEAD") res.end();
        else res.end(data);
      } catch {
        json(res, 404, { error: { code: "not_found", message: "Demo page not found" } });
      }
      return;
    }
    if ((req.method === "GET" || req.method === "HEAD") && pathname === "/demo/video.mp4") {
      await serveRangeFile(req, res, path.join(ROOT_DIR, "demo", "video.mp4"), "video/mp4");
      return;
    }
    if (req.method === "GET" && pathname === "/questionnaire") {
      res.writeHead(308, { Location: "/questionnaire/" + req.url.slice(pathname.length) });
      res.end();
      return;
    }
    if (pathname.startsWith("/questionnaire/") || pathname.startsWith("/api/v1/topic-context/")) {
      await questionnaire(req, res);
      return;
    }
    const allowedOrigin = applyCors(req, res, config.corsOrigins);
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (!allowedOrigin) {
      json(res, 403, { error: { code: "origin_not_allowed", message: "Origin is not allowed" } });
      return;
    }
    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }
    const url = new URL(req.url, "http://localhost");
    // 知乎开放平台登记的回调路径因应用而异：除 /api/auth/zhihu/callback 外，
    // 同时接受 /auth/callback 这种通用写法，两者行为完全一致。
    const requestedRoute = url.pathname.replace(/\/$/, "");
    const route = requestedRoute === "/auth/callback" ? "/api/auth/zhihu/callback" : requestedRoute;
    // 辩驳模块（图解台）：POST 入口，交给 debate.js 自行处理；其余路由仍然只允许 GET
    if (route.startsWith("/api/debate")) {
      try {
        await handleDebate(req, res, route);
      } catch {
        if (!res.headersSent) {
          json(res, 500, { error: { code: "internal_error", message: "辩驳模块处理失败" } });
        }
      }
      return;
    }
    if (route === "/api/auth/zhihu/logout") {
      if (req.method !== "POST") {
        res.setHeader("Allow", "POST, OPTIONS");
        json(res, 405, { error: { code: "method_not_allowed", message: "Only POST and OPTIONS are supported" } });
        return;
      }
      try {
        assertAllowedParams(url.searchParams, []);
        clearSessionCookie(res);
        json(res, 200, authService.logout(readSessionId(req)));
      } catch (error) {
        if (error instanceof RequestError) {
          json(res, 400, { error: { code: "invalid_parameter", message: error.message } });
        } else {
          json(res, 500, { error: { code: "internal_error", message: "Unable to process request" } });
        }
      }
      return;
    }
    if (req.method !== "GET") {
      res.setHeader("Allow", "GET, OPTIONS");
      json(res, 405, { error: { code: "method_not_allowed", message: "Only GET and OPTIONS are supported" } });
      return;
    }
    try {
      if (route.startsWith("/api/stance/")) {
        const analysis = await stance.get(route.slice("/api/stance/".length));
        json(res, analysis ? 200 : 404, analysis || {error:{code:"expired_batch", message:"结果已过期，请重新搜索"}});
      } else if (route === "/api/health") {
        json(res, 200, postsService.health());
      } else if (route === "/api/auth/zhihu/status") {
        assertAllowedParams(url.searchParams, []);
        const status = authService.getStatus(readSessionId(req));
        // 公网可用性：知乎只认开放平台登记的 redirect_uri。若当前访问的 Host 与登记回调的 Host 不一致，
        // 授权一定会在「确认授权」时被拒，这里提前降级，页面据此隐藏登录入口而不是让用户撞报错。
        const redirectHost = (() => {
          try { return new URL(status.meta?.redirectUri || config.oauth?.redirectUri || "").host.toLowerCase(); }
          catch { return ""; }
        })();
        const requestHost = String(req.headers.host || "").toLowerCase();
        // 白名单已知时以「登记值 == 当前配置值」为准；未知时退化成「回调 Host == 当前访问 Host」。
        const registered = String(config.oauth?.registeredRedirectUri || "").trim();
        const configured = String(config.oauth?.redirectUri || "").trim();
        const loginAvailable = Boolean(status.meta?.oauthConfigured) && (
          registered ? registered === configured : Boolean(redirectHost) && redirectHost === requestHost
        );
        json(res, 200, {
          ...status,
          meta: {
            ...status.meta,
            loginAvailable,
            ...(loginAvailable ? {} : { loginUnavailableReason: redirectHost ? "redirect_uri_host_mismatch" : "redirect_uri_unknown" }),
          },
        });
      } else if (route === "/api/auth/zhihu/login") {
        assertAllowedParams(url.searchParams, ["redirect"]);
        const shouldRedirect = boolParam(url.searchParams, "redirect", false);
        const result = authService.startLogin();
        if (shouldRedirect && result.authorizeUrl) {
          res.writeHead(302, { Location: result.authorizeUrl });
          res.end();
        } else {
          json(res, 200, result);
        }
      } else if (route === "/api/auth/zhihu/callback") {
        assertAllowedParams(url.searchParams, ["authorization_code", "code", "state", "error", "error_description"]);
        const oauthError = singleParameter(url.searchParams, "error")?.trim();
        if (oauthError) {
          const status = authService.getStatus("");
          const reason = oauthError.toLowerCase() === "access_denied" ? "permission_denied" : "auth_error";
          sendOAuthCallback(req, res, {
            authenticated: false,
            sessionId: null,
            user: null,
            meta: {
              mode: "unavailable",
              authMode: "none",
              oauthConfigured: status.meta.oauthConfigured,
              dataApiConfigured: status.meta.dataApiConfigured,
              fallbackReason: reason,
            },
          });
        } else {
          const state = singleParameter(url.searchParams, "state")?.trim() || "";
          const authCode = singleParameter(url.searchParams, "authorization_code")?.trim() || "";
          const stdCode = singleParameter(url.searchParams, "code")?.trim() || "";
          if (authCode && stdCode && authCode !== stdCode) {
            throw new RequestError("authorization_code and code must match when both are provided");
          }
          const code = authCode || stdCode;
          if (!code || code.length > 512) throw new RequestError("authorization_code or code is required");
          if (state.length > 200) throw new RequestError("state is too long");
          const result = await authService.handleCallback({ code, state });
          if (result.authenticated && result.sessionId) {
            setSessionCookie(res, result.sessionId, result.meta.expiresInSeconds);
          }
          sendOAuthCallback(req, res, result);
        }
      } else if (route === "/api/user/profile") {
        assertAllowedParams(url.searchParams, ["refresh"]);
        const refresh = boolParam(url.searchParams, "refresh", false);
        json(res, 200, await authService.getProfile(readSessionId(req), { refresh }));
      } else if (route === "/api/user/contents") {
        assertAllowedParams(url.searchParams, ["contentType", "offset", "limit", "sortField", "sortOrder"]);
        const contentType = enumParam(url.searchParams, "contentType", "all", USER_CONTENT_TYPES);
        const offset = nonNegativeIntParam(url.searchParams, "offset", 0);
        const limit = positiveIntParam(url.searchParams, "limit", 20, 50);
        const sortField = enumParam(url.searchParams, "sortField", "ts", USER_SORT_FIELDS);
        const sortOrder = enumParam(url.searchParams, "sortOrder", "desc", USER_SORT_ORDERS);
        json(res, 200, await authService.getContents(readSessionId(req), {
          contentType, offset, limit, sortField, sortOrder,
        }));
      } else if (route === "/api/user/collections") {
        assertAllowedParams(url.searchParams, ["limit"]);
        const limit = positiveIntParam(url.searchParams, "limit", 20, 50);
        json(res, 200, await authService.getCollections(readSessionId(req), { limit }));
      } else if (route === "/api/user/favlists") {
        assertAllowedParams(url.searchParams, ["limit"]);
        const limit = positiveIntParam(url.searchParams, "limit", 20, 50);
        json(res, 200, await authService.getFavlists(readSessionId(req), { limit }));
      } else if (/^\/api\/user\/favlists\/[^/]+\/items$/.test(route)) {
        assertAllowedParams(url.searchParams, ["offset", "limit"]);
        const encodedToken = route.slice("/api/user/favlists/".length, -"/items".length);
        let favlistUrlToken;
        try { favlistUrlToken = decodeURIComponent(encodedToken); }
        catch { throw new RequestError("favlistUrlToken contains invalid URL encoding"); }
        if (!FAVLIST_TOKEN_PATTERN.test(favlistUrlToken)) {
          throw new RequestError("favlistUrlToken must contain 1-128 alphanumeric, underscore, or hyphen characters");
        }
        const offset = nonNegativeIntParam(url.searchParams, "offset", 0);
        const limit = positiveIntParam(url.searchParams, "limit", 20, 50);
        json(res, 200, await authService.getFavlistItems(readSessionId(req), {
          favlistUrlToken, offset, limit,
        }));
      } else if (route === "/api/web/search") {
        for (const name of url.searchParams.keys()) {
          if (!["q", "limit"].includes(name)) throw new RequestError("Only q and limit are supported for web search");
        }
        const { query, limit } = searchParameters(url.searchParams, 5, 20);
        json(res, 200, await webSearchService.search(query, limit));
      } else if (route === "/api/posts/search" || route === "/api/posts/related") {
        const related = route === "/api/posts/related";
        const { query, limit } = searchParameters(url.searchParams, related ? 5 : 10);
        const exclude = related ? singleParameter(url.searchParams, "excludeContentId") : null;
        if (exclude !== null) validateId(exclude);
        const questionUrl = related ? singleParameter(url.searchParams, "questionUrl") : null;
        if (questionUrl !== null && !questionUrlFromSource(questionUrl)) {
          throw new RequestError("questionUrl must be a valid Zhihu question URL");
        }
        if (related) {
          json(res, 200, await postsService.related(query, limit, exclude || "", questionUrl || ""));
        } else {
          const sort = singleParameter(url.searchParams, "sort") || "default";
          if (!["match", "default", "time", "votes"].includes(sort)) throw new RequestError("Invalid sort");
          const result = await postsService.search(query, limit);
          if (!url.searchParams.has("sort")) return json(res, 200, result);
          const descriptions = describePosts(result.posts, query);
          const posts = result.posts.map((post, i) => ({ ...post, ...descriptions[i] }));
          json(res, 200, { ...result, stance_batch: stance.register(query, posts), posts: sortSearchItems(posts, sort), sort: sort === "match" ? "default" : sort, default_compare_tab: "timeline" });
        }
      } else if (route === "/api/posts/entry") {
        // 从某一篇知乎内容（回答 / 文章）直接进工作台时，按地址把这一篇找回来；
        // 找不到就把同问题下的其他回答作为 siblings 带回去，保证观点概括不空。
        const entryUrl = singleParameter(url.searchParams, "url");
        if (!entryUrl || entryUrl.length > 500) {
          throw new RequestError("url is required and must contain 1-500 characters");
        }
        const entryTitle = singleParameter(url.searchParams, "title") || "";
        if (entryTitle.length > 300) throw new RequestError("title must be at most 300 characters");
        const entryResult = await postsService.entry(entryUrl, entryTitle);
        json(res, 200, { ...entryResult, meta: { ...entryResult.meta, mode: postsService.health().mode } });
      } else if (route.startsWith("/api/posts/") && !route.slice(11).includes("/")) {
        let id;
        try { id = decodeURIComponent(route.slice(11)); }
        catch { throw new RequestError("contentId contains invalid URL encoding"); }
        const result = postsService.getPost(validateId(id));
        if (result) json(res, 200, result);
        else json(res, 404, {
          error: { code: "post_not_found", message: "Post not found in recent search cache or sample data" },
          meta: { mode: postsService.health().mode },
        });
      } else {
        // No static files, proxy URLs, full-text or homepage fetching endpoints.
        json(res, 404, { error: { code: "not_found", message: "API route not found" } });
      }
    } catch (error) {
      if (error instanceof RequestError) {
        json(res, 400, { error: { code: "invalid_parameter", message: error.message } });
      } else {
        json(res, 500, { error: { code: "internal_error", message: "Unable to process request" } });
      }
    }
  });
  server.requestTimeout = 15000;
  server.headersTimeout = 10000;
  return server;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  loadBackendEnv();
  const config = readConfig();
  config.accessSecret ||= readFinalKey();
  configureZhihuLlm(config.zhidaKey || config.accessSecret);
  const server = createApiServer({ config });
  server.on("error", (error) => {
    console.error(`Posts API failed to start (${error.code || "startup_error"})`);
    process.exitCode = 1;
  });
  server.listen(config.port, config.host, () => {
    console.log(`Posts API listening on http://${config.host}:${config.port} (${config.accessSecret ? "official configured" : "sample"})`);
    // 云端最常见的「部署成功但打不开」：绑在 127.0.0.1，外网连不进来。
    if (/^(?:127\.0\.0\.1|localhost|::1)$/u.test(config.host)) {
      console.warn("[deploy] 当前只监听本机回环地址；云端/容器部署请设置 HOST=0.0.0.0（Render 只注入 PORT，不注入 HOST）。");
    }
  });
  for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => {
    server.close();
    server.closeIdleConnections();
  });
}
