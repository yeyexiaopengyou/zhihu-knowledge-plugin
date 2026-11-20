// Consult only after a failed business request, never poll or probe before normal calls.
const cache = new Map();
export async function quotaOnFailure({ apiKey, apiId, fetchImpl = fetch, now = Date.now }) {
  const old = cache.get(apiKey);
  if (old && old.expiresAt > now()) return (await old.result)?.find(q => q.APIID === apiId) || null;
  const result = (async () => {
    try {
      const r = await fetchImpl('https://developer.zhihu.com/api/v1/quota?APIIDs=zhida_openai,zhihu_search', { headers: { Authorization: `Bearer ${apiKey}`, 'X-Request-Timestamp': String(Math.floor(now()/1000)) }, redirect: 'error', signal: AbortSignal.timeout(3000) });
      if (!r.ok) { await r.body?.cancel(); return null; }
      const text = await r.text(); if (text.length > 32768) return null;
      const d = JSON.parse(text);
      return d.Code === 0 && Array.isArray(d.Data) ? d.Data.filter(q => ['zhida_openai','zhihu_search'].includes(q.APIID) && Number.isFinite(q.RemainingQuota)) : null;
    } catch { return null; }
  })();
  cache.set(apiKey, { expiresAt: now()+60000, result });
  // This service has one credential; cap cache if credentials are rotated repeatedly.
  if (cache.size > 4) cache.delete(cache.keys().next().value);
  return (await result)?.find(q => q.APIID === apiId) || null;
}
