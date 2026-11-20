import { OfficialSearchError } from "./official-client.js";

const SAFE_REASONS = new Set([
  "missing_credentials", "auth_error", "permission_denied", "quota_exhausted",
  "rate_or_quota_limited", "timeout", "network_error", "http_error", "api_error",
  "invalid_response", "official_unavailable",
]);
const UNAVAILABLE_REASONS = new Set(["missing_credentials", "auth_error", "permission_denied"]);
const LIMITED_REASONS = new Set(["quota_exhausted", "rate_or_quota_limited"]);

// No sample loader, post cache, or shared health state. Only successful results
// (including empty lists) are cached. Stale results are never fallback evidence.
export function createWebSearchService({
  officialClient,
  hasCredentials = false,
  cacheTtlMs = 300000,
  cacheMaxEntries = 200,
  now = Date.now,
}) {
  const cache = new Map();
  const pending = new Map();
  let limitedUntil = 0;
  let limitedReason = null;

  function envelope(results, query, limit, reason = null, cached = false) {
    return {
      results: structuredClone(results),
      meta: {
        searchType: "web_search",
        mode: reason ? (UNAVAILABLE_REASONS.has(reason) ? "unavailable" : "degraded") : "official",
        query, limit, returned: results.length, fallbackReason: reason, cached,
      },
    };
  }

  async function execute(query, limit, key) {
    try {
      const results = (await officialClient.webSearch(query, limit)).slice(0, limit);
      cache.delete(key);
      cache.set(key, { results: structuredClone(results), expiresAt: now() + cacheTtlMs });
      while (cache.size > Math.max(0, cacheMaxEntries)) cache.delete(cache.keys().next().value);
      return envelope(results, query, limit);
    } catch (error) {
      const reason = error instanceof OfficialSearchError && SAFE_REASONS.has(error.reason)
        ? error.reason : "official_unavailable";
      if (LIMITED_REASONS.has(reason) && now() >= limitedUntil) {
        limitedUntil = now() + 30000;
        limitedReason = reason;
      }
      return envelope([], query, limit, reason);
    }
  }

  async function search(query, limit = 5) {
    if (!hasCredentials) return envelope([], query, limit, "missing_credentials");
    const time = now();
    for (const [key, entry] of cache) if (entry.expiresAt <= time) cache.delete(key);
    const key = JSON.stringify(["web", query, limit]);
    const entry = cache.get(key);
    if (entry) {
      cache.delete(key);
      cache.set(key, entry); // LRU eviction, without extending the TTL.
      return envelope(entry.results, query, limit, null, true);
    }
    if (time < limitedUntil) return envelope([], query, limit, limitedReason);
    if (!pending.has(key)) {
      // Schedule after registration so a synchronous mock failure still coalesces.
      const job = Promise.resolve().then(() => execute(query, limit, key));
      pending.set(key, job);
      job.finally(() => pending.delete(key));
    }
    return structuredClone(await pending.get(key));
  }

  return { search };
}
