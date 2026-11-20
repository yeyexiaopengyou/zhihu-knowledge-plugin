import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveTopic, generateQuestionnaire, Repository, TopicContextService } from './core.js';
import { buildSearchPlan } from './retrieval.js';
const activities = ['徒步活动', '登山', '露营', '攀岩', '骑行', '潜水', '滑雪', '漂流'];
for (const activity of activities) for (const suffix of ['真的安全吗？', '会不会有危险？', '风险大不大？', '适合我吗？']) {
  const query = activity+suffix;
  test(`情景判断直接追问：${query}`, () => {
    const r = resolveTopic({ query }); assert.equal(r.classification, 'applicable'); assert.equal(r.topic.intent, 'assess'); assert.equal(r.topic.assessmentProfile, 'outdoor');
    const q = generateQuestionnaire(r.topic); assert.deepEqual(q.questions.map(q => q.id), suffix === '适合我吗？' ? ['outdoorScope', 'outdoorExperience', 'outdoorRiskFocus', 'outdoorEvidence'] : ['outdoorScope', 'outdoorRiskFocus', 'outdoorEvidence', 'outdoorAudience']);
    assert.ok(!q.questions.some(q => ['outlookPurpose', 'goal', 'budget', 'stage'].includes(q.id)));
  });
}
test('户外已知条件不重复询问，问题与条件进入检索', async () => {
  const s = new TopicContextService({ repository: await new Repository().open() }); const { token } = await s.createSession();
  const r = await s.resolve(token, { query: '我第一次一个人徒步真的安全吗？' });
  assert.equal(r.applicable, true); assert.deepEqual(r.context.knownFacts.map(f => f.name), ['outdoorExperience', 'team']);
  assert.ok(!r.questionnaire.questions.some(q => ['outdoorExperience', 'team'].includes(q.id))); assert.equal(r.questionnaire.questions.length, 4);
  const c = await s.update(token, { topicKey: r.topic.key, questionnaireVersion: r.questionnaire.version, expectedRevision: r.context.revision, status: 'answered', answers: Object.fromEntries(r.questionnaire.questions.map(q => [q.id, q.options[0].id])) });
  const plan = buildSearchPlan(c); assert.match(plan.base, /徒步/); assert.ok(plan.queries.some(q => /路线/.test(q))); assert.ok(!JSON.stringify(c).includes('风险评分'));
  const again = await s.resolve(token, { query: '我第一次一个人徒步真的安全吗' }); assert.equal(again.topic.key, r.topic.key); assert.equal(again.shouldPrompt, false);
  const general = await s.resolve(token, { query: '徒步活动真的安全吗' }); assert.notEqual(general.topic.key, r.topic.key); assert.equal(general.context.status, 'unanswered');
});
test('可靠性和适用性也按对象区分维度，不限于户外示例', () => {
  for (const query of ['线上兼职靠谱吗', '租房中介靠不靠谱', '网课平台可靠吗']) {
    const r = resolveTopic({ query }); assert.equal(r.applicable, true, query); assert.equal(r.topic.assessmentProfile, 'transaction');
    assert.equal(generateQuestionnaire(r.topic).questions[0].id, 'assessmentScope');
  }
  for (const query of ['电动工具安全吗', '高压锅真的安全吗', '智能门锁可靠吗', '通勤背包适合我吗']) {
    const r = resolveTopic({ query }); assert.equal(r.applicable, true, query); assert.equal(r.topic.intent, 'assess');
    assert.equal(generateQuestionnaire(r.topic).questions[0].id, 'assessmentScope');
  }
});
test('安全事实与情景判断不混同，无对象不凭空生成，不自动保证安全', () => {
  for (const query of ['徒步安全是什么', '网络安全的定义是什么', '徒步事故发生了什么', '今年登山事故多少人']) assert.equal(resolveTopic({ query }).classification, 'not_applicable', query);
  for (const query of ['安全吗', '这个安全吗', '是不是可靠']) assert.equal(resolveTopic({ query }).classification, 'needs_clarification', query);
  assert.notEqual(resolveTopic({ query: '徒步安全吗' }).topic.key, resolveTopic({ query: '徒步适合我吗' }).topic.key);
  const q = generateQuestionnaire(resolveTopic({ query: '徒步活动真的安全吗' }).topic);
  assert.ok(!JSON.stringify(q).includes('保证安全'));
});
