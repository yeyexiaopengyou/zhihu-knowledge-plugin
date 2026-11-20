import { DomainError } from './core.js';
export const MANUAL_POLICY_VERSION = 4;
export function freshnessRequirement(query, now) {
  return { required: /股价|股票|行情|利率|汇率|政策|法规|任命|卸任|离职|CEO|总裁|选举|疫情|新闻|最新|现任|今年|最近/u.test(query), asOf: new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Hong_Kong', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(now)), premiseIsExplicitHypothesis: /假如|假设|如果|设想/u.test(query) };
}
export function validateResearch(data, requirement) {
  const fail = message => { throw new DomainError(400, 'invalid_research', message); };
  if (data === undefined && !requirement.required) return null;
  if (!data || typeof data !== 'object' || !['searched', 'unavailable', 'not_needed'].includes(data.status) || !['supported', 'contradicted', 'unverified', 'hypothetical'].includes(data.premise) || data.asOf !== requirement.asOf || typeof data.summary !== 'string' || !data.summary.trim() || data.summary.length > 1200 || !Array.isArray(data.sources) || data.sources.length > 5) fail('请按提示词返回完整 research：核验状态、日期、事件前提、说明与来源');
  if (requirement.required && data.status === 'not_needed') fail('此问题需要时效性核验，不能标为无需核验；无法搜索时请明确 unavailable');
  if (data.status === 'unavailable' && data.premise !== 'unverified') fail('无法搜索时不能声称事件已证实或已被推翻');
  if (data.status !== 'searched' && data.sources.length) fail('未搜索时不得伪造来源');
  if (data.status === 'searched' && !data.sources.length) fail('声明已搜索时必须提供可查看的来源链接');
  if (data.premise === 'hypothetical' && !requirement.premiseIsExplicitHypothesis) fail('用户没有明确假设，未核验事件应标 unverified，不能直接改成假设');
  const sources = data.sources.map(s => {
    if (!s || typeof s.title !== 'string' || !s.title.trim() || s.title.length > 200 || typeof s.url !== 'string' || s.url.length > 1500 || typeof s.claim !== 'string' || !s.claim.trim() || s.claim.length > 600 || !(s.publishedAt === null || /^\d{4}-\d{2}-\d{2}$/.test(s.publishedAt))) fail('来源需包含 title、url、publishedAt（未知可为null）及其支持的 claim');
    let url; try { url = new URL(s.url); } catch { fail('来源链接无效'); }
    if (url.protocol !== 'https:' || url.username || url.password) fail('来源仅支持不含凭据的 HTTPS 链接');
    return { title: s.title, url: url.toString(), publishedAt: s.publishedAt, claim: s.claim };
  });
  // These are model-reported citations; the local program has not independently fetched them.
  return { status: data.status, premise: data.premise, asOf: data.asOf, summary: data.summary, sources, independentlyVerified: false };
}
