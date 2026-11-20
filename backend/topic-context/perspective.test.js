import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzePerspective, presuppositionIssues, PERSPECTIVE_POLICY_VERSION } from './perspective.js';
import { ManualModelProvider } from './manual.js';
import { TopicContextService, Repository } from './core.js';

for (const query of ['徒步活动是否安全', '第一次徒步安全吗', '我想知道徒步是否安全', '我只是了解徒步，不打算参加', '租房中介靠谱吗', '考研真的值得吗']) test(`一般询问不推断计划：${query}`, () => { assert.equal(analyzePerspective(query).scope, 'general'); });
for (const [query, scope] of [['我打算下周去徒步，安全吗', 'personal_plan'], ['我想参加徒步活动，是否安全', 'personal_plan'], ['我第一次一个人徒步安全吗', 'personal_plan'], ['如果我准备去徒步，会安全吗', 'hypothetical'], ['假设独自露营，安全吗', 'hypothetical'], ['朋友准备徒步，安全吗', 'third_party'], ['孩子下周要去露营，安全吗', 'third_party'], ['徒步适合我吗', 'personal_interest']]) test(`保留讨论视角：${query}`, () => { assert.equal(analyzePerspective(query).scope, scope); });

async function setup(query) {
  const service = new TopicContextService({ repository: await new Repository().open() }); const { token } = await service.createSession(); const model = new ManualModelProvider(service); const pending = await model.prepare(token, { query });
  return { service, token, model, pending };
}
function response(p) { return { schemaVersion: 'ManualQuestionnaireV1', requestId: p.requestId, applicable: true, reason: '了解讨论范围和关注的风险因素', topic: { identity: 'hiking-safety', label: '徒步安全讨论' }, knownFacts: [], questions: [
  { id: 'scope', text: '你希望了解哪类活动环境？', options: [{ id: 'ordinary', label: '普通郊野路线', searchTerms: ['郊野路线'] }, { id: 'unknown', label: '不限定', unknown: true, searchTerms: [] }] },
  { id: 'concern', text: '你希望了解哪类参与者的情况？', options: [{ id: 'novice', label: '新手', searchTerms: ['徒步新手'] }, { id: 'unknown', label: '不确定', unknown: true, searchTerms: [] }] },
] }; }
test('提示词明确区分提问者、参与者与事件，包含保守范围检测', async () => {
  const x = await setup('徒步活动是否安全'); assert.match(x.pending.prompt, /不代表询问者参与/); assert.match(x.pending.prompt, /general/); assert.match(x.pending.prompt, /不要用“不确定”选项掩盖/); assert.match(x.pending.prompt, /hasConcretePersonalPlan/);
});
test('导入阻止无依据的参与与安排预设，失败后可改正重试', async () => {
  for (const query of ['徒步活动是否安全', '露营真的安全吗', '租房中介靠谱吗', '如果去徒步会安全吗', '朋友准备徒步，安全吗']) {
    const x = await setup(query);
    for (const text of ['你这次徒步的路线是什么？', '你的领队有哪些资质？', '你准备和谁同行？', '你已经报名了哪个团队？']) {
      const data = response(x.pending); data.questions[0].text = text;
      await assert.rejects(x.model.import(x.token, { requestId: x.pending.requestId, output: data }), { status: 400 });
    }
    const r = await x.model.import(x.token, { requestId: x.pending.requestId, output: response(x.pending) }); assert.equal(r.applicable, true);
  }
});
test('具体计划允许相关追问，但不进一步假定存在领队或已付款', async () => {
  const x = await setup('我打算下周去徒步，安全吗'); const data = response(x.pending); data.questions[0].text = '你计划以什么方式参加？';
  assert.deepEqual(presuppositionIssues(data.questions, analyzePerspective(x.pending.query)), []);
  assert.deepEqual(presuppositionIssues([{ id: 'leader', text: '你的领队是什么资质？' }], analyzePerspective(x.pending.query)), ['leader']);
  assert.equal((await x.model.import(x.token, { requestId: x.pending.requestId, output: data })).context.perspective.scope, 'personal_plan');
});
test('一般讨论与个人计划不同答卷，选择关注新手不等于用户就是新手', async () => {
  const x = await setup('徒步活动是否安全'); const general = await x.model.import(x.token, { requestId: x.pending.requestId, output: response(x.pending) });
  const c = await x.service.update(x.token, { topicKey: general.topic.key, questionnaireVersion: general.questionnaire.version, expectedRevision: 0, status: 'answered', answers: { scope: 'ordinary', concern: 'novice' } });
  assert.equal(c.answerSemantics, 'discussion_scope'); assert.equal(c.knownFacts.length, 0);
  const next = await x.model.prepare(x.token, { query: '我打算去徒步，安全吗' }); const personal = await x.model.import(x.token, { requestId: next.requestId, output: response(next) });
  assert.notEqual(general.topic.key, personal.topic.key); assert.equal(personal.context.status, 'unanswered');
});
test('旧提示词不能继续导入，旧问卷不会静默恢复', async () => {
  const x = await setup('徒步活动是否安全');
  await x.service.repo.transaction(state => { x.service.session(state, x.token).manualRequests[x.pending.requestId].policyVersion = PERSPECTIVE_POLICY_VERSION-1; });
  await assert.rejects(x.model.import(x.token, { requestId: x.pending.requestId, output: response(x.pending) }), { code: 'outdated_prompt' });
  const next = await x.model.prepare(x.token, { query: x.pending.query }); const r = await x.model.import(x.token, { requestId: next.requestId, output: response(next) });
  await x.service.repo.transaction(state => { x.service.session(state, x.token).topics[r.topic.key].manualPolicyVersion = 1; });
  assert.ok((await x.model.prepare(x.token, { query: x.pending.query })).prompt);
});
