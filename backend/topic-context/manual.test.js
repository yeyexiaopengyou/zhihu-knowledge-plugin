import test from 'node:test';
import assert from 'node:assert/strict';
import { TopicContextService, Repository } from './core.js';
import { ManualModelProvider } from './manual.js';
import { buildSearchPlan, ContextPostRetriever } from './retrieval.js';
import { createContextServer } from './server.js';
async function setup(options = {}) {
  const service = new TopicContextService({ repository: await new Repository().open(), ...options });
  const { token } = await service.createSession(); const model = new ManualModelProvider(service);
  const pending = await model.prepare(token, { query: '第一次徒步安全吗' });
  return { service, token, model, pending };
}
function output(pending) {
  return { schemaVersion: 'ManualQuestionnaireV1', requestId: pending.requestId, applicable: true, reason: '路线与组织方式会影响讨论条件', topic: { identity: 'hiking-safety', label: '徒步安全条件' }, knownFacts: [{ name: 'experience', value: '第一次', quote: '第一次' }], questions: [
    { id: 'route', text: '你考虑哪类路线？', options: [{ id: 'park', label: '成熟路线', searchTerms: ['成熟路线'] }, { id: 'unknown', label: '暂不确定', unknown: true, searchTerms: [] }] },
    { id: 'team', text: '你希望了解哪类同行方式？', options: [{ id: 'solo', label: '独自参加', searchTerms: ['独自徒步'] }, { id: 'unknown', label: '暂不确定', unknown: true, searchTerms: [] }] },
  ] };
}
const importOutput = (x, data = output(x.pending)) => x.model.import(x.token, { requestId: x.pending.requestId, output: data });
test('提示词绑定问题与请求，不需要离线解析成功，不含凭据', async () => {
  const x = await setup(); assert.ok(x.pending.prompt.includes(x.pending.requestId)); assert.ok(x.pending.prompt.includes('第一次徒步安全吗')); assert.ok(!x.pending.prompt.includes(x.token));
  const p = await x.model.prepare(x.token, { query: '说不清楚自己的纠结' }); assert.ok(p.prompt); assert.notEqual(p.requestId, x.pending.requestId);
});
test('导入、作答、动态检索词、同题恢复、跳过清空及不同主题隔离', async () => {
  const x = await setup(); const r = await importOutput(x); assert.equal(r.questionnaire.source, 'manual-model');
  const c = await x.service.update(x.token, { topicKey: r.topic.key, questionnaireVersion: r.questionnaire.version, expectedRevision: r.context.revision, status: 'answered', answers: { route: 'park', team: 'solo' } });
  const plan = buildSearchPlan(c); assert.ok(plan.queries.some(q => q.includes('独自徒步'))); assert.ok(plan.queries.some(q => q.includes('成熟路线')));
  assert.equal(c.knownFacts[0].source.text, '第一次');
  const again = await x.model.prepare(x.token, { query: x.pending.query }); assert.equal(again.restored.shouldPrompt, false); assert.equal(again.restored.context.revision, c.revision);
  const skipped = await x.service.update(x.token, { topicKey: r.topic.key, questionnaireVersion: r.questionnaire.version, expectedRevision: c.revision, status: 'skipped' }); assert.equal(buildSearchPlan(skipped).queries.length, 1);
  await assert.rejects(importOutput(x), { status: 409 });
});
test('导入模型题目的确定答案真实进入帖子检索调用', async () => {
  const x = await setup(); const r = await importOutput(x); const context = await x.service.update(x.token, { topicKey: r.topic.key, questionnaireVersion: r.questionnaire.version, expectedRevision: 0, status: 'answered', answers: { route: 'park', team: 'unknown' } });
  const calls = []; const retriever = new ContextPostRetriever({ contextService: x.service, postsService: { async search(query) { calls.push(query); return { posts: [], meta: { mode: 'local' } }; } } });
  const result = await retriever.search(x.token, { topicKey: r.topic.key, expectedRevision: context.revision });
  assert.ok(calls.some(q => q.includes('成熟路线'))); assert.ok(!calls.some(q => q.includes('独自徒步'))); assert.equal(result.meta.status, 'empty');
});
test('会话隔离、伪造编号及过期请求被拒绝', async () => {
  let now = 100; const x = await setup({ now: () => now }); const other = await x.service.createSession();
  await assert.rejects(x.model.import(other.token, { requestId: x.pending.requestId, output: output(x.pending) }), { status: 409 });
  await assert.rejects(x.model.import(x.token, { requestId: '__proto__', output: {} }), { status: 400 });
  now += 31*60*1000; await assert.rejects(importOutput(x), { status: 409 });
});
test('拒绝编造背景、重复ID、无不确定项、过长检索词；失败保留请求可重试', async () => {
  for (const mutate of [d => { d.knownFacts[0].quote = '不存在的原文'; }, d => { d.knownFacts[0].value = '经验丰富'; }, d => { d.questions[1].id = 'route'; }, d => { d.questions[0].options[1].unknown = false; }, d => { d.questions[0].options[0].searchTerms = ['字'.repeat(31)]; }, d => { d.requestId = 'wrong'; }, d => { d.questions = d.questions.slice(0,1); }]) {
    const x = await setup(); const d = output(x.pending); mutate(d); await assert.rejects(importOutput(x, d), { status: 400 }); assert.equal((await importOutput(x)).applicable, true);
  }
});
test('不同模型问卷变更与待导入并发冲突', async () => {
  const x = await setup(); const r = await importOutput(x);
  const p = await x.model.prepare(x.token, { query: x.pending.query, regenerate: true });
  await x.service.update(x.token, { topicKey: r.topic.key, questionnaireVersion: r.questionnaire.version, expectedRevision: 0, status: 'skipped' });
  await assert.rejects(x.model.import(x.token, { requestId: p.requestId, output: output(p) }), { status: 409 });
  const next = await x.model.prepare(x.token, { query: x.pending.query, regenerate: true }); const d = output(next); d.questions[0].text = '换一个路线问题';
  const updated = await x.model.import(x.token, { requestId: next.requestId, output: d }); assert.equal(updated.context.status, 'unanswered'); assert.equal(updated.context.revision, 2);
});
test('模型可判断不适用，不创建空题目或虚构用户背景', async () => {
  const x = await setup(); const r = await importOutput(x, { schemaVersion: 'ManualQuestionnaireV1', requestId: x.pending.requestId, applicable: false, reason: '仅需事实核对', topic: null, questions: [], knownFacts: [] });
  assert.equal(r.classification, 'not_applicable'); assert.equal(r.questionnaire, null);
});
test('旧人工导出导入接口均停用', async t => {
  const x = await setup(); const server = createContextServer(x.service); await new Promise(r => server.listen(0,'127.0.0.1',r)); t.after(() => new Promise(r => { server.close(r); server.closeAllConnections(); }));
  const base = `http://127.0.0.1:${server.address().port}/api/v1/topic-context/manual/`;
  for (const route of ['request','import']) {
    const response = await fetch(base+route,{method:'POST',headers:{'Content-Type':'application/json',Cookie:'zhitan_context='+x.token},body:'{}'});
    assert.equal(response.status,410); assert.equal((await response.json()).error.code,'mode_removed');
  }
});