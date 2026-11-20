import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFocusedQuestion, decoratePost, createPostReviewer, ratePost } from './post-review.js';

const context = { originalQuery: '徒步活动是否安全？', topic: { label: '徒步安全' }, perspective: { scope: 'general', hasConcretePersonalPlan: false }, note: 'PRIVATE_NOTE_NEVER_SEND' };
const plan = {
  base: '徒步 安全 风险', focusedQuestion: '成熟步道与商业俱乐部组织下的徒步安全该如何评估？',
  factors: [
    { id: 'route', question: '关注哪类路线？', value: '成熟步道', searchTerms: ['成熟步道 徒步 安全'], source: { type: 'user_answer', questionId: 'route' } },
    { id: 'team', question: '关注哪种组织方式？', value: '商业俱乐部', searchTerms: ['商业俱乐部 领队资质'], source: { type: 'user_answer', questionId: 'team' } },
  ],
};
const item = (id, summary, title = '徒步安全讨论') => ({ post: { contentId: id, title, summary, url: `https://www.zhihu.com/question/123/answer/${id}` }, matchedQueries: ['徒步 安全 风险'] });
const items = [
  item('route-post', '成熟步道有清晰路标，仍需评估天气变化。'),
  item('general-post', '徒步安全需要准备充分。'),
];
test('星级依据已证实条件覆盖率，对照、背景和单纯词语有上限', () => {
  const rating = (hits, total, fit = 'direct', matchMethod = 'model') =>
    ratePost({ matchedFactors: Array(hits), fit, matchMethod }, total);
  assert.deepEqual([0, 1, 2, 3, 4].map(n => rating(n, 4)), [1, 2, 3, 4, 5]);
  assert.equal(rating(2, 3), 4);
  assert.equal(rating(4, 4, 'comparison'), 3);
  assert.equal(rating(4, 4, 'background'), 2);
  assert.equal(rating(4, 4, undefined, 'lexical'), 3);
  assert.equal(rating(0, 0), null);
});
test('精简匹配结果用帖子编号关联原文，按原文核对引文', async () => {
  const reviewer = createPostReviewer({ async generate() { return { output: {
    rows: [[1, 'B', '一般背景', []], [0, 'D', '成熟步道的路标和天气', [['route', '成熟步道有清晰路标']]]],
  } }; } });
  const result = await reviewer.review(context, plan, items);
  assert.equal(result.items[0].post.contentId, 'route-post');
  assert.equal(result.focusedQuestion, plan.focusedQuestion);
  assert.equal(result.items[0].matchedFactors[0].factorId, 'route');
});
test('部分帖子模型输出损坏时仍保留有效的证据及其余候选帖', async () => {
  const reviewer = createPostReviewer({ async generate() { return { output: {
    rows: [[0, 'D', '报告成熟步道的路标', [['route', '成熟步道有清晰路标']]], [1, 'invalid', '', []]],
  } }; } });
  const result = await reviewer.review(context, plan, items.map(post => decoratePost(post, plan)));
  assert.deepEqual(result.items.map(item => item.matchMethod), ['model', 'lexical']);
});
const response = () => ({
  focusedQuestion: '成熟步道、商业俱乐部组织的徒步活动，安全性应如何评估？', includedFactorIds: ['route', 'team'],
  items: [
    { contentId: 'route-post', brief: '讨论成熟步道的路标与天气风险。', offTopic: false, fit: 'direct', matches: [{ factorId: 'route', evidenceQuote: '成熟步道有清晰路标' }] },
    { contentId: 'general-post', brief: '强调徒步前应做好准备，未说明路线或组织方式。', offTopic: false, fit: 'background', matches: [] },
  ],
});

test('具体问题合并全部条件，跳过时保留原问题且不假定已出行', () => {
  const q = buildFocusedQuestion(context, plan.factors);
  assert.ok(q.includes('成熟步道') && q.includes('商业俱乐部'));
  assert.equal((q.match(/[？?]/gu) || []).length, 1);
  assert.equal(buildFocusedQuestion(context, []), context.originalQuery);
  assert.ok(!q.includes('这次'));
});

test('共同主题词不能伪装成个性化条件命中；摘录有长度限制', () => {
  const generic = decoratePost(items[1], plan);
  assert.deepEqual(generic.matchedFactors, []);
  assert.equal(generic.unmatchedFactors.length, 2);
  const specific = decoratePost(items[0], plan);
  assert.deepEqual(specific.matchedFactors.map(f => f.factorId), ['route']);
  assert.equal(specific.unmatchedFactors[0].value, '商业俱乐部');
  assert.ok(specific.relevance > generic.relevance);
  assert.ok(decoratePost(item('long', '很长的摘要'.repeat(500)), plan).brief.length <= 120);
});

test('模型逐帖匹配必须有真实摘录，未知条件保留缺口，私密补充不外发', async () => {
  const reviewer = createPostReviewer({ async generate(prompt) {
    assert.ok(!prompt.includes(context.note));
    const data = JSON.parse(prompt.split('DATA=')[1]);
    assert.deepEqual(data.factors.map(f => f.id), ['route', 'team']);
    assert.ok(!('note' in data));
    return { output: response() };
  } });
  const result = await reviewer.review(context, plan, items.map(i => decoratePost(i, plan)));
  assert.equal(result.items[0].briefSource, 'model');
  assert.equal(result.items[0].post.url, items[0].post.url);
  assert.equal(result.items[0].matchedFactors[0].evidenceQuote, '成熟步道有清晰路标');
  assert.equal(result.items[0].unmatchedFactors[0].value, '商业俱乐部');
  assert.equal(result.items[1].matchedFactors.length, 0);
});

test('模型不得编造帖子、条件，不能把一般讨论改成用户已报名', async () => {
  const mutations = [
    r => { r.items[0].matches[0].factorId = 'invented'; },
    r => { r.items[0].contentId = 'invented'; },
    r => { r.items[1].contentId = r.items[0].contentId; },
    r => { r.includedFactorIds.pop(); },
    r => { r.focusedQuestion = '你这次徒步应该选择哪个领队？'; },
  ];
  for (const mutate of mutations) {
    const output = response(); mutate(output);
    await assert.rejects(createPostReviewer({ async generate() { return { output }; } }).review(context, plan, items), /invalid_post_review/u);
  }
});
test('不准确的引文不作为匹配依据，保留其他真实依据并把缺口标明', async () => {
  const output = response();
  output.items[0].matches.push({ factorId: 'team', evidenceQuote: '商业俱乐部已经确保安全' });
  const result = await createPostReviewer({ async generate() { return { output }; } }).review(context, plan, items);
  assert.deepEqual(result.items[0].matchedFactors.map(f => f.factorId), ['route']);
  assert.deepEqual(result.items[0].unmatchedFactors.map(f => f.factorId), ['team']);
  assert.ok(!JSON.stringify(result).includes('已经确保安全'));
});

test('模型可排除无关帖，但原帖身份和链接始终来自官方结果', async () => {
  const output = response(); output.items[1].offTopic = true;
  const result = await createPostReviewer({ async generate() { return { output }; } }).review(context, plan, items);
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].post.url, items[0].post.url);
});

test('直接讨论所选条件的帖子优先于有更多命中条件的对照案例', async () => {
  const output = response();
  output.items[0].fit = 'comparison';
  output.items[0].matches.push({ factorId: 'team', evidenceQuote: '商业俱乐部应提供领队资质' });
  output.items[1].fit = 'direct';
  output.items[1].matches = [{ factorId: 'route', evidenceQuote: '成熟步道有清晰路标' }];
  const sourceItems = [item('route-post', '成熟步道有清晰路标，商业俱乐部应提供领队资质。'), item('general-post', '成熟步道有清晰路标，仍需评估天气变化。')];
  const reviewer = createPostReviewer({ async generate() { return { output }; } });
  const result = await reviewer.review(context, plan, sourceItems);
  assert.equal(result.items[0].post.contentId, 'general-post');
  assert.equal(result.items[1].fit, 'comparison');
  output.items[1].matches = [];
  const unproven = await reviewer.review(context, plan, sourceItems);
  assert.equal(unproven.items.find(i => i.post.contentId === 'general-post').fit, 'background');
});
