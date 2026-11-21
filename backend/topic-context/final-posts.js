import { createOfficialClient } from '../official-client.js';
import { DomainError } from './core.js';
import { readFinalKey } from './model-api.js';
import { quotaOnFailure } from './quota.js';

export function createFinalPostsService({
  accessSecret,
  client,
  minimumIntervalMs = 1000,
  now = () => performance.now(),
  wait = ms => new Promise(resolve => setTimeout(resolve, ms)),
} = {}) {
  const apiKey = accessSecret ?? (client ? '' : readFinalKey());
  const searchClient = client ?? createOfficialClient({ accessSecret: apiKey, timeoutMs: 10000 });
  // Space requests across all sessions using this adapter. This is a conservative
  // client pacing policy, not a claim about the provider's undocumented QPS limit.
  let tail = Promise.resolve(), lastStartedAt = null;
  async function execute(query, limit, excludeContentId) {
    try {
      const posts = await searchClient.search(query, Math.min(10,limit+(excludeContentId ? 1 : 0)));
      const selected = posts.filter(p => p.contentId !== excludeContentId).slice(0,limit);
      return { posts: selected, meta: { mode: 'official', query, returned: selected.length, fallbackReason: null } };
    } catch (error) {
      if (['http_error','api_error'].includes(error.reason)) {
        const quota = await quotaOnFailure({ apiKey, apiId: 'zhihu_search' });
        if (quota && quota.RemainingQuota <= 0) throw new DomainError(429, 'posts_quota_exhausted', `当前密钥的知乎搜索配额接口返回剩余0（已用${quota.TotalUsed}/总额${quota.TotalQuota}），请核对参赛额度配置`);
      }
      throw new DomainError(502, 'posts_unavailable', '知乎搜索接口暂不可用或权限不足；未使用示例数据替代');
    }
  }
  return { search(query, limit, excludeContentId = '') {
    const result = tail.then(async () => {
      if (lastStartedAt !== null) {
        const delay = minimumIntervalMs - (now() - lastStartedAt);
        if (delay > 0) await wait(delay);
      }
      lastStartedAt = now();
      return execute(query, limit, excludeContentId);
    });
    // A failed search must not prevent later searches from using the queue.
    tail = result.catch(() => {});
    return result;
  } };
}
