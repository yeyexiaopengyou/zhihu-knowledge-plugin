import { execFile } from "node:child_process";
import {
  normalizeOfficialResponse, normalizeQuestionAnswersResponse, questionUrlFromSource,
} from "./normalizer.js";

import { normalizeWebResponse } from "./web-normalizer.js";
import {
  normalizeOAuthTokenResponse, normalizeUserContentsResponse,
  normalizeUserFavlistsResponse, normalizeUserProfile,
} from "./user-normalizer.js";

export const OFFICIAL_WEB_SEARCH_URL = "https://developer.zhihu.com/api/v1/content/global_search";
export const OFFICIAL_SEARCH_URL = "https://developer.zhihu.com/api/v1/content/zhihu_search";
export const OFFICIAL_ANSWERS_URL = "https://developer.zhihu.com/api/v1/content/question_answers";
export const OFFICIAL_USER_CONTENTS_URL = "https://developer.zhihu.com/api/v1/user/contents";
export const OFFICIAL_USER_COLLECTIONS_URL = "https://developer.zhihu.com/api/v1/user/collections";
export const OFFICIAL_USER_FAVLISTS_URL = "https://developer.zhihu.com/api/v1/user/favlists";
export const OFFICIAL_USER_FAVLIST_CONTENTS_URL = "https://developer.zhihu.com/api/v1/user/favlist_contents";
export const OFFICIAL_OAUTH_AUTHORIZE_URL = "https://openapi.zhihu.com/authorize";
export const OFFICIAL_OAUTH_TOKEN_URL = "https://openapi.zhihu.com/access_token";
export const OFFICIAL_OAUTH_USERINFO_URL = "https://openapi.zhihu.com/user";
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;
const FAVLIST_TOKEN_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

export class OfficialSearchError extends Error {
  constructor(reason, details = null) {
    super(reason);
    this.reason = reason;
    this.details = details;
  }
}

function sanitizeOAuthDetails(payload, httpStatus) {
  const details = {};
  if (Number.isInteger(httpStatus)) details.httpStatus = httpStatus;
  const officialCode = payload?.Code ?? payload?.code;
  if (typeof officialCode === "number" && Number.isSafeInteger(officialCode)) {
    details.officialCode = officialCode;
  }
  const oauthErr = typeof payload?.error === "string" ? payload.error.trim().toLowerCase() : "";
  if (/^[a-z0-9_.-]{1,80}$/i.test(oauthErr)) details.oauthError = oauthErr;
  const message = payload?.Message || payload?.message
    || (payload?.Data && typeof payload.Data === "object" ? payload.Data.message : "")
    || (typeof payload?.Data === "string" ? payload.Data : "");
  if (typeof message === "string") {
    const trimmed = message.trim().slice(0, 120);
    if (trimmed && !/(token|secret|bearer|authorization|app_key|access_)/i.test(trimmed)) {
      details.message = trimmed;
    }
  }
  return Object.keys(details).length ? details : null;
}

function responseError(payload) {
  if (payload?.Code === 30002) return "quota_exhausted";
  // The question discovery API also uses 30001 for exhausted daily quota.
  if (payload?.Code === 30001) return "rate_or_quota_limited";
  const code = payload?.error?.code;
  if (code === "AUTH_REQUIRED") return "missing_credentials";
  if (["AUTH_INVALID", "ENV_SHADOWS_KEYCHAIN"].includes(code)) return "auth_error";
  if (code === "TIMEOUT") return "timeout";
  if (code === "NETWORK_ERROR") return "network_error";
  if (typeof payload?.error === "string") {
    const oauthErr = payload.error.trim().toLowerCase();
    if (oauthErr === "redirect_uri_mismatch" || oauthErr === "invalid_redirect_uri") {
      return "redirect_uri_mismatch";
    }
    if (oauthErr === "invalid_request" || oauthErr === "unsupported_grant_type") {
      return "invalid_request";
    }
    if (["invalid_grant", "invalid_client", "unauthorized_client", "invalid_token"].includes(oauthErr)) {
      return "auth_error";
    }
    if (oauthErr === "access_denied" || oauthErr === "insufficient_scope") {
      return "permission_denied";
    }
  }
  return "api_error";
}

// 回调失败时要知道「上游到底回了什么形状」。这里只输出结构（字段名与类型），
// 并把疑似令牌/密钥的字段名打码，避免把敏感值带进云端日志。
function describeOAuthPayload(stage, payload, httpStatus) {
  const safeKeys = (obj) => (obj && typeof obj === "object" && !Array.isArray(obj) ? Object.keys(obj) : [])
    .slice(0, 10)
    .map((key) => (/token|secret|key|auth/i.test(key) ? "*".repeat(Math.min(6, key.length)) : key))
    .join(",");
  const data = payload?.data ?? payload?.Data;
  const dataShape = data === undefined ? "none"
    : typeof data === "object" ? `obj(${safeKeys(data)})`
      : `${typeof data}:${String(data).slice(0, 40).replace(/[A-Za-z0-9_-]{16,}/g, "***")}`;
  const details = {
    httpStatus: Number.isInteger(httpStatus) ? httpStatus : 200,
    message: `stage=${stage} keys=${safeKeys(payload) || "none"} data=${dataShape}`.slice(0, 118),
  };
  const officialCode = payload?.Code ?? payload?.code;
  if (typeof officialCode === "number" && Number.isSafeInteger(officialCode)) details.officialCode = officialCode;
  return details;
}

async function readJson(response) {
  if (Number(response.headers.get("content-length")) > MAX_RESPONSE_BYTES) {
    await response.body?.cancel();
    throw new OfficialSearchError("invalid_response");
  }
  if (!response.body) throw new OfficialSearchError("invalid_response");
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_RESPONSE_BYTES) {
        await reader.cancel();
        throw new OfficialSearchError("invalid_response");
      }
      chunks.push(Buffer.from(value));
    }
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } finally { reader.releaseLock(); }
}

// No shell, no key in process arguments, and no reliance on a teammate's keychain.
// The server requires .env/explicit process credentials BEFORE any CLI execution.
export function createOfficialClient({
  accessSecret, timeoutMs = 5000, fetchImpl = globalThis.fetch,
  cliPath = "", transport = "auto", execFileImpl = execFile,
}) {
  const useCli = transport === "cli" || (transport === "auto" && Boolean(cliPath));

  async function cliRequest(args) {
    if (!cliPath) throw new OfficialSearchError("cli_unavailable");
    return new Promise((resolve, reject) => {
      execFileImpl(cliPath, [...args, "--timeout", `${timeoutMs}ms`], {
        windowsHide: true,
        shell: false,
        timeout: timeoutMs + 1000,
        maxBuffer: MAX_RESPONSE_BYTES,
        encoding: "utf8",
        env: { ...process.env, ZHIHU_ACCESS_SECRET: accessSecret },
      }, (error, stdout) => {
        // Never log stdout/stderr or Error objects: only sanitized reason codes.
        if (error?.code === "ENOENT" || error?.code === "EACCES") {
          reject(new OfficialSearchError("cli_unavailable")); return;
        }
        if (error?.killed || error?.signal || error?.code === "ETIMEDOUT") {
          reject(new OfficialSearchError("timeout")); return;
        }
        if (error?.code === "ERR_CHILD_PROCESS_STDIO_MAXBUFFER") {
          reject(new OfficialSearchError("invalid_response")); return;
        }
        let payload;
        try { payload = JSON.parse(stdout); }
        catch { reject(new OfficialSearchError("invalid_response")); return; }
        if (error || payload?.Code !== 0) {
          reject(new OfficialSearchError(responseError(payload))); return;
        }
        resolve(payload);
      });
    });
  }

  async function httpRequest(endpoint, params, { strictAuthErrors = false, extraHeaders = {} } = {}) {
    const url = new URL(endpoint);
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value));
    const signal = AbortSignal.timeout(timeoutMs);
    try {
      const response = await fetchImpl(url, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${accessSecret}`,
          "X-Request-Timestamp": String(Math.floor(Date.now() / 1000)),
          "Content-Type": "application/json",
          ...extraHeaders,
        },
        signal,
        redirect: "error",
      });
      if (!response.ok) {
        await response.body?.cancel();
        // Preserve existing post-interface reasons; web/user permissions are explicit.
        const reason = strictAuthErrors && response.status === 401 ? "auth_error"
          : strictAuthErrors && response.status === 403 ? "permission_denied"
          : response.status === 429 ? "rate_or_quota_limited" : "http_error";
        throw new OfficialSearchError(reason);
      }
      const payload = await readJson(response);
      if (strictAuthErrors && typeof payload?.Code !== "number") throw new OfficialSearchError("invalid_response");
      if (payload?.Code !== 0) {
        throw new OfficialSearchError(strictAuthErrors && payload?.Code === 20001
          ? "auth_error" : responseError(payload));
      }
      return payload;
    } catch (error) {
      if (signal.aborted) throw new OfficialSearchError("timeout");
      if (error instanceof OfficialSearchError) throw error;
      if (error instanceof SyntaxError) throw new OfficialSearchError("invalid_response");
      throw new OfficialSearchError("network_error");
    }
  }

  async function oauthFetch(url, options) {
    const signal = AbortSignal.timeout(timeoutMs);
    try {
      const response = await fetchImpl(new URL(url), { ...options, signal, redirect: "error" });
      if (!response.ok) {
        let payload = null;
        try { payload = await readJson(response); } catch { payload = null; }
        const oauthErr = typeof payload?.error === "string" ? payload.error.trim().toLowerCase() : "";
        const reason = oauthErr === "redirect_uri_mismatch" || oauthErr === "invalid_redirect_uri" ? "redirect_uri_mismatch"
          : payload ? responseError(payload)
          : (response.status === 400 || response.status === 401) ? "auth_error"
            : response.status === 403 ? "permission_denied"
            : response.status === 429 ? "rate_or_quota_limited" : "http_error";
        throw new OfficialSearchError(reason, sanitizeOAuthDetails(payload, response.status));
      }
      // 知乎这几条 OAuth 接口的 content-type 不稳定（有时 application/json、有时 text/plain），
      // 因此这里按「先读文本再解析」处理，解析失败时把 content-type 与开头片段带进日志。
      const rawText = await response.text();
      let payload;
      try {
        payload = JSON.parse(rawText);
      } catch {
        throw new OfficialSearchError("invalid_response", {
          httpStatus: response.status,
          message: `stage=parse ctype=${String(response.headers.get("content-type") || "").slice(0, 30)} head=${rawText.slice(0, 60).replace(/[A-Za-z0-9_-]{16,}/g, "***").replace(/[\r\n]+/g, " ")}`,
        });
      }
      if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
        throw new OfficialSearchError("invalid_response", sanitizeOAuthDetails(payload, response.status));
      }
      // Official token success examples have no Code. If a token is present,
      // accept it even when an undocumented Code such as 20000 is attached.
      try {
        normalizeOAuthTokenResponse(payload);
        return payload;
      } catch {
        // Not a token payload; continue with Code/error handling (userinfo etc.).
      }
      // 知乎开放平台把业务状态放在 code 字段，且 **20000 表示成功**（官方 OAuth 文档明确）。
      // 成功体通常包在 data 里，这里先拆包再交给调用方归一化；不拆会把成功当失败报 api_error。
      if (payload.code === 20000 || payload.Code === 20000) {
        const inner = payload.data;
        return inner && typeof inner === "object" && !Array.isArray(inner) ? inner : payload;
      }
      if (typeof payload.Code === "number" && payload.Code !== 0) {
        throw new OfficialSearchError(
          payload.Code === 20001 ? "auth_error" : responseError(payload),
          sanitizeOAuthDetails(payload, response.status),
        );
      }
      if (typeof payload.code === "number" && payload.code !== 0) {
        throw new OfficialSearchError(
          payload.code === 20001 ? "auth_error" : responseError(payload),
          sanitizeOAuthDetails(payload, response.status),
        );
      }
      if (typeof payload.error === "string" && payload.error.trim()) {
        throw new OfficialSearchError(responseError(payload), sanitizeOAuthDetails(payload, response.status));
      }
      return payload;
    } catch (error) {
      if (signal.aborted) throw new OfficialSearchError("timeout");
      if (error instanceof OfficialSearchError) throw error;
      if (error instanceof SyntaxError) throw new OfficialSearchError("invalid_response");
      throw new OfficialSearchError("network_error");
    }
  }

  async function request(endpoint, params, args, normalize, httpOptions = {}) {
    if (!accessSecret) throw new OfficialSearchError("missing_credentials");
    let payload;
    if (useCli) {
      try { payload = await cliRequest(args); }
      catch (error) {
        // Only a missing/unusable executable allows auto transport fallback.
        // Never retry an auth, quota or upstream error through another transport.
        if (transport !== "auto" || error.reason !== "cli_unavailable") throw error;
        payload = await httpRequest(endpoint, params, httpOptions);
      }
    } else payload = await httpRequest(endpoint, params, httpOptions);
    try { return normalize(payload); }
    catch { throw new OfficialSearchError("invalid_response"); }
  }

  async function userRequest(endpoint, params, cliArgs, normalize, oauthToken = "") {
    if (!accessSecret) throw new OfficialSearchError("missing_credentials");
    const token = typeof oauthToken === "string" ? oauthToken.trim() : "";
    // zhihu-cli `me` commands only query the Access Secret owner and do not accept X-OAuth-Token.
    // Whenever an OAuth user token is provided, always call the official HTTP API directly.
    if (token) {
      const payload = await httpRequest(endpoint, params, {
        strictAuthErrors: true,
        extraHeaders: { "X-OAuth-Token": token },
      });
      try { return normalize(payload); }
      catch { throw new OfficialSearchError("invalid_response"); }
    }
    return request(endpoint, params, cliArgs, normalize, { strictAuthErrors: true });
  }

  return {
    async webSearch(query, limit = 5) {
      if (!accessSecret) throw new OfficialSearchError("missing_credentials");
      const count = Math.min(20, Math.max(1, limit));
      // V1 uses the documented GET directly, independent of the posts transport.
      // Reuse the same auth, bounded JSON reader, timeout, and redirect policy.
      const payload = await httpRequest(OFFICIAL_WEB_SEARCH_URL, { Query: query, Count: count }, { strictAuthErrors: true });
      try { return normalizeWebResponse(payload); }
      catch { throw new OfficialSearchError("invalid_response"); }
    },
    async search(query, limit) {
      const count = Math.min(10, Math.max(1, limit));
      return request(OFFICIAL_SEARCH_URL, { Query: query, Count: count },
        ["search", "zhihu", "--query", query, "--count", String(count)], normalizeOfficialResponse);
    },
    async answers(questionUrl, limit, context = {}) {
      const canonicalUrl = questionUrlFromSource(questionUrl);
      if (!canonicalUrl) throw new OfficialSearchError("invalid_question_url");
      const count = Math.min(50, Math.max(1, limit));
      return request(OFFICIAL_ANSWERS_URL, { QuestionUrl: canonicalUrl, Offset: 0, Limit: count },
        ["question", "answers", "--question-url", canonicalUrl, "--offset", "0", "--limit", String(count)],
        (payload) => normalizeQuestionAnswersResponse(payload, context));
    },
    async exchangeOAuthCode({
      code, appId, appKey, redirectUri = "", tokenUrl = OFFICIAL_OAUTH_TOKEN_URL,
    }) {
      if (!appId || !appKey) throw new OfficialSearchError("oauth_not_configured");
      if (!code || typeof code !== "string" || !code.trim()) throw new OfficialSearchError("auth_error");
      // Official token form uses `code` only; do not also send authorization_code.
      const body = new URLSearchParams({
        app_id: appId,
        app_key: appKey,
        grant_type: "authorization_code",
        code: code.trim(),
      });
      if (redirectUri) body.set("redirect_uri", redirectUri);
      const payload = await oauthFetch(tokenUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Accept: "application/json",
        },
        body: body.toString(),
      });
      try { return normalizeOAuthTokenResponse(payload); }
      catch { throw new OfficialSearchError("invalid_response", describeOAuthPayload("token", payload, 200)); }
    },
    async fetchOAuthUserProfile({ oauthToken, userInfoUrl = OFFICIAL_OAUTH_USERINFO_URL }) {
      const token = typeof oauthToken === "string" ? oauthToken.trim() : "";
      if (!token) throw new OfficialSearchError("not_authenticated");
      const payload = await oauthFetch(userInfoUrl, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
      });
      try { return normalizeUserProfile(payload); }
      catch { throw new OfficialSearchError("invalid_response", describeOAuthPayload("user", payload, 200)); }
    },
    async userContents({
      contentType = "all", offset = 0, limit = 20, sortField = "ts", sortOrder = "desc", oauthToken = "",
    } = {}) {
      const safeLimit = Math.min(50, Math.max(1, limit));
      const safeOffset = Math.max(0, offset);
      return userRequest(
        OFFICIAL_USER_CONTENTS_URL,
        { ContentType: contentType, Offset: safeOffset, Limit: safeLimit, SortField: sortField, SortOrder: sortOrder },
        ["me", "contents", "--type", contentType, "--offset", String(safeOffset), "--limit", String(safeLimit), "--sort", sortField, "--order", sortOrder],
        normalizeUserContentsResponse,
        oauthToken,
      );
    },
    async userCollections({ limit = 20, oauthToken = "" } = {}) {
      const safeLimit = Math.min(50, Math.max(1, limit));
      return userRequest(
        OFFICIAL_USER_COLLECTIONS_URL,
        { Limit: safeLimit },
        ["me", "favorites", "recent", "--limit", String(safeLimit)],
        normalizeUserContentsResponse,
        oauthToken,
      );
    },
    async userFavlists({ limit = 20, oauthToken = "" } = {}) {
      const safeLimit = Math.min(50, Math.max(1, limit));
      return userRequest(
        OFFICIAL_USER_FAVLISTS_URL,
        { Limit: safeLimit },
        ["me", "favorites", "lists", "--limit", String(safeLimit)],
        normalizeUserFavlistsResponse,
        oauthToken,
      );
    },
    async userFavlistItems({ favlistUrlToken, offset = 0, limit = 20, oauthToken = "" } = {}) {
      const token = typeof favlistUrlToken === "string" ? favlistUrlToken.trim() : "";
      if (!FAVLIST_TOKEN_PATTERN.test(token)) throw new OfficialSearchError("invalid_favlist_token");
      const safeLimit = Math.min(50, Math.max(1, limit));
      const safeOffset = Math.max(0, offset);
      return userRequest(
        OFFICIAL_USER_FAVLIST_CONTENTS_URL,
        { FavlistUrlToken: token, Offset: safeOffset, Limit: safeLimit },
        ["me", "favorites", "items", "--url-token", token, "--offset", String(safeOffset), "--limit", String(safeLimit)],
        normalizeUserContentsResponse,
        oauthToken,
      );
    },
  };
}
