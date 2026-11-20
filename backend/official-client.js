import { execFile } from "node:child_process";
import {
  normalizeOfficialResponse, normalizeQuestionAnswersResponse, questionUrlFromSource,
} from "./normalizer.js";

import { normalizeWebResponse } from "./web-normalizer.js";

export const OFFICIAL_WEB_SEARCH_URL = "https://developer.zhihu.com/api/v1/content/global_search";
export const OFFICIAL_SEARCH_URL = "https://developer.zhihu.com/api/v1/content/zhihu_search";
export const OFFICIAL_ANSWERS_URL = "https://developer.zhihu.com/api/v1/content/question_answers";
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;

export class OfficialSearchError extends Error {
  constructor(reason) { super(reason); this.reason = reason; }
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
  return "api_error";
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

  async function httpRequest(endpoint, params, webSearch = false) {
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
        },
        signal,
        redirect: "error",
      });
      if (!response.ok) {
        await response.body?.cancel();
        // Preserve existing post-interface reasons; web permissions are explicit.
        const reason = webSearch && response.status === 401 ? "auth_error"
          : webSearch && response.status === 403 ? "permission_denied"
          : response.status === 429 ? "rate_or_quota_limited" : "http_error";
        throw new OfficialSearchError(reason);
      }
      const payload = await readJson(response);
      if (webSearch && typeof payload?.Code !== "number") throw new OfficialSearchError("invalid_response");
      if (payload?.Code !== 0) {
        throw new OfficialSearchError(webSearch && payload?.Code === 20001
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

  async function request(endpoint, params, args, normalize) {
    if (!accessSecret) throw new OfficialSearchError("missing_credentials");
    let payload;
    if (useCli) {
      try { payload = await cliRequest(args); }
      catch (error) {
        // Only a missing/unusable executable allows auto transport fallback.
        // Never retry an auth, quota or upstream error through another transport.
        if (transport !== "auto" || error.reason !== "cli_unavailable") throw error;
        payload = await httpRequest(endpoint, params);
      }
    } else payload = await httpRequest(endpoint, params);
    try { return normalize(payload); }
    catch { throw new OfficialSearchError("invalid_response"); }
  }

  return {
    async webSearch(query, limit = 5) {
      if (!accessSecret) throw new OfficialSearchError("missing_credentials");
      const count = Math.min(20, Math.max(1, limit));
      // V1 uses the documented GET directly, independent of the posts transport.
      // Reuse the same auth, bounded JSON reader, timeout, and redirect policy.
      const payload = await httpRequest(OFFICIAL_WEB_SEARCH_URL, { Query: query, Count: count }, true);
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
  };
}
