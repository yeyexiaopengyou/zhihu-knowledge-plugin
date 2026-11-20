import { normalizeOfficialResponse } from "./normalizer.js";

// Fixed official endpoint; frontend query parameters cannot redirect credentials.
export const OFFICIAL_SEARCH_URL = "https://developer.zhihu.com/api/v1/content/zhihu_search";
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;

export class OfficialSearchError extends Error {
  constructor(reason) {
    super(reason);
    this.reason = reason;
  }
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
  } finally {
    reader.releaseLock();
  }
}

export function createOfficialClient({ accessSecret, timeoutMs = 5000, fetchImpl = globalThis.fetch }) {
  return {
    async search(query, limit) {
      if (!accessSecret) throw new OfficialSearchError("missing_credentials");
      const url = new URL(OFFICIAL_SEARCH_URL);
      url.searchParams.set("Query", query);
      url.searchParams.set("Count", String(Math.min(10, Math.max(1, limit))));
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
          redirect: "error", // Never follow a redirect with credentials.
        });
        if (!response.ok) {
          await response.body?.cancel();
          throw new OfficialSearchError("http_error");
        }
        const payload = await readJson(response);
        if (payload?.Code !== 0) throw new OfficialSearchError("api_error");
        try {
          return normalizeOfficialResponse(payload);
        } catch {
          throw new OfficialSearchError("invalid_response");
        }
      } catch (error) {
        // Never return/log upstream bodies, headers or credential-bearing errors.
        if (signal.aborted) throw new OfficialSearchError("timeout");
        if (error instanceof OfficialSearchError) throw error;
        if (error instanceof SyntaxError) throw new OfficialSearchError("invalid_response");
        throw new OfficialSearchError("network_error");
      }
    },
  };
}
