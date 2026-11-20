import test from 'node:test';
import assert from 'node:assert/strict';
import { extractQuestionFacts } from './personalization.js';
import { TopicContextService, Repository } from './core.js';
import { buildSearchPlan } from './retrieval.js';
async function setup() { const s = new TopicContextService({ repository: await new Repository().open() }); const { token } = await s.createSession(); return { s, token }; }
const userQuery = '土木工程大三学生是就业还是考研';
test('土木大三案例：提取背景，不重复问阶段，追问决策取舍', async () => {
  const { s, token } = await setup(); const r = await s.resolve(token, { query: userQuery });
  assert.equal(r.applicable, true); assert.deepEqual(r.context.knownFacts.map(f => f.value), ['大三', '土木工程']);
  assert.ok(!r.questionnaire.questions.some(q => q.id === 'stage'));
  assert.match(r.questionnaire.questions[0].text, /土木工程/);
  assert.ok(r.questionnaire.questions.some(q => q.id === 'readiness')); assert.ok(r.questionnaire.questions.some(q => q.id === 'support'));
  for (const f of r.context.knownFacts) assert.equal(userQuery.slice(f.source.start, f.source.end), f.source.text);
  assert.ok(!JSON.stringify(r.context.knownFacts).includes('成绩'));
});
test('其他专业与年级也适用，同主题重述复用已知信息', async () => {
  assert.equal(extractQuestionFacts('我是大三土木工程学生，就业还是考研').find(f => f.name === 'discipline').value, '土木工程');
  const { s, token } = await setup();
  const first = await s.resolve(token, { query: '机械工程大四学生就业还是考研' });
  assert.match(first.questionnaire.questions[0].text, /机械工程/);
  const same = await s.resolve(token, { query: '考研还是就业', post: { contentId: 'another' } });
  assert.equal(first.questionnaire.version, same.questionnaire.version); assert.equal(first.context.revision, same.context.revision);
  assert.ok(!same.questionnaire.questions.some(q => q.id === 'stage'));
});
test('预算、用途、经验等明确背景被用于删除重复问题和补充相关追问', async () => {
  const { s, token } = await setup();
  const device = await s.resolve(token, { query: '预算6000元，主要用于学习办公，电脑怎么选' });
  assert.equal(device.applicable, true);
  assert.ok(!device.questionnaire.questions.some(q => ['budget', 'usage'].includes(q.id)));
  assert.ok(device.questionnaire.questions.some(q => q.id === 'deviceChecks'));
  const housing = await s.resolve(token, { query: '预算3000元，租房怎么选' });
  assert.ok(!housing.questionnaire.questions.some(q => q.id === 'budget'));
  const business = await s.resolve(token, { query: '第一次开店，要不要加盟' });
  assert.ok(!business.questionnaire.questions.some(q => q.id === 'experience'));
  for (const r of [device, housing, business]) assert.ok(r.questionnaire.questions.length >= 2 && r.questionnaire.questions.length <= 4);
});
test('假设、否定、第三人背景及帖子内容不自动当成个人事实', async () => {
  for (const q of ['假如大三学生就业还是考研', '我不是大三学生，就业还是考研', '朋友大三学生就业还是考研']) assert.ok(!extractQuestionFacts(q).some(f => f.name === 'stage'));
  const { s, token } = await setup(); const r = await s.resolve(token, { query: '考研还是就业', post: { summary: userQuery } });
  assert.equal(r.context.knownFacts.length, 0); assert.ok(r.questionnaire.questions.some(q => q.id === 'stage'));
});
test('旧通用问卷补充背景后升级，旧提交冲突，已有相容选择保留', async () => {
  const { s, token } = await setup(); const r = await s.resolve(token, { query: '考研还是就业' });
  await s.update(token, { topicKey: r.topic.key, status: 'answered', expectedRevision: 0, questionnaireVersion: r.questionnaire.version, answers: Object.fromEntries(r.questionnaire.questions.map(q => [q.id, q.options[0].id])) });
  const fresh = await s.resolve(token, { query: userQuery });
  assert.notEqual(r.questionnaire.version, fresh.questionnaire.version); assert.equal(fresh.context.status, 'unanswered');
  assert.ok(fresh.context.answers.some(a => a.questionId === 'support'));
  await assert.rejects(s.update(token, { topicKey: r.topic.key, status: 'skipped', expectedRevision: 1, questionnaireVersion: r.questionnaire.version }), { status: 409 });
});
test('背景与新答案进入情景及检索，来源可追溯，跳过后清空有效情景', async () => {
  const { s, token } = await setup(); const r = await s.resolve(token, { query: userQuery });
  const body = { topicKey: r.topic.key, status: 'answered', expectedRevision: r.context.revision, questionnaireVersion: r.questionnaire.version, answers: Object.fromEntries(r.questionnaire.questions.map(q => [q.id, q.options[0].id])) };
  const c = await s.update(token, body);
  assert.ok(c.attributes.some(a => a.name === 'discipline' && a.source.type === 'question_text'));
  const plan = buildSearchPlan(c); assert.match(plan.base, /土木工程/); assert.ok(plan.queries.some(q => /本科就业/.test(q)));
  const skipped = await s.update(token, { ...body, status: 'skipped', expectedRevision: c.revision });
  assert.deepEqual(skipped.knownFacts, []); assert.deepEqual(skipped.attributes, []); assert.ok(!JSON.stringify(buildSearchPlan(skipped)).includes('土木工程'));
});
