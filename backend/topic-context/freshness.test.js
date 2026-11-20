import test from 'node:test';
import assert from 'node:assert/strict';
import { freshnessRequirement, validateResearch } from './freshness.js';
import { ManualModelProvider } from './manual.js';
import { TopicContextService, Repository } from './core.js';
const requirement = freshnessRequirement('某公司CEO离职会影响股价吗', Date.now());
const report = () => ({ status: 'searched', premise: 'supported', asOf: requirement.asOf, summary: '测试结构，不表示对真实事件的验证', sources: [{ title: '测试来源', url: 'https://example.com/announcement', publishedAt: null, claim: '仅供测试导入结构' }] });
test('多类动态信息要求检索核验；稳定主题不强制', () => {
  for (const query of ['黄仁勋离职会导致英伟达股价下跌吗', '某公司CEO卸任了吗', '今年考研政策变了吗', '最近汇率为什么变化', '最新疫情信息']) assert.equal(freshnessRequirement(query, Date.now()).required, true);
  assert.equal(freshnessRequirement('徒步活动是否安全', Date.now()).required, false);
});
test('时效问题不能不报告、假装搜索、伪造可执行链接或直接改成假设', () => {
  assert.throws(() => validateResearch(undefined, requirement));
  for (const alter of [r => { r.sources = []; }, r => { r.status = 'not_needed'; }, r => { r.premise = 'hypothetical'; }, r => { r.asOf = '2000-01-01'; }, r => { r.sources[0].url = 'javascript:alert(1)'; }, r => { r.status = 'unavailable'; r.sources = []; }]) { const r = report(); alter(r); assert.throws(() => validateResearch(r, requirement), { code: 'invalid_research' }); }
  assert.equal(validateResearch(report(), requirement).independentlyVerified, false);
});
test('无法联网可诚实返回未知，不伪造来源；用户明确假设才可保持假设', () => {
  const r = { ...report(), status: 'unavailable', premise: 'unverified', sources: [] }; assert.equal(validateResearch(r, requirement).premise, 'unverified');
  const hypothetical = freshnessRequirement('假如CEO离职会影响股价吗', Date.now()); assert.equal(validateResearch({ ...report(), premise: 'hypothetical' }, hypothetical).premise, 'hypothetical');
});
test('模型报告与不适用结果一起返回，提示词要求日期、来源和因果边界', async () => {
  const service = new TopicContextService({ repository: await new Repository().open() }); const { token } = await service.createSession(); const provider = new ManualModelProvider(service);
  const p = await provider.prepare(token, { query: '黄仁勋离职会导致英伟达股价下跌吗' });
  assert.match(p.prompt, /先使用你当前可用的联网搜索工具/); assert.match(p.prompt, /因果归因/); assert.match(p.prompt, /不能赋予联网能力/);
  const base = { schemaVersion: 'ManualQuestionnaireV1', requestId: p.requestId, applicable: false, reason: '应先核验事件与市场信息，而不是生成画像题', topic: null, questions: [], knownFacts: [] };
  await assert.rejects(provider.import(token, { requestId: p.requestId, output: base }), { code: 'invalid_research' });
  const r = await provider.import(token, { requestId: p.requestId, output: { ...base, research: { status: 'unavailable', premise: 'unverified', asOf: requirement.asOf, summary: '没有搜索工具，不能核验该事件', sources: [] } } });
  assert.equal(r.research.status, 'unavailable'); assert.equal(r.questionnaire, null);
});
