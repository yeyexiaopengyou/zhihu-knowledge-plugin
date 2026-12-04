import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { Repository, TopicContextService } from './core.js';
import { buildSearchPlan, ContextPostRetriever, createLocalPostsSearch } from './retrieval.js';
import { createContextServer } from './server.js';

async function setup(query = '如何选择露营帐篷') {
  const s = new TopicContextService({ repository: await new Repository().open() });
  const { token } = await s.createSession(); const r = await s.resolve(token, { query });
  const payload = { topicKey: r.topic.key, status: 'answered', expectedRevision: 0, questionnaireVersion: r.questionnaire.version, answers: Object.fromEntries(r.questionnaire.questions.map(q => [q.id, q.options[0].id])), note: '私人文字不要发送搜索' };
  const c = await s.update(token, payload);
  return { s, token, r, c, payload, input: { topicKey: r.topic.key, expectedRevision: c.revision } };
}
const post = (id, summary = '露营帐篷预算有限，比较性价比') => ({ contentId: id, contentType: 'answer', title: '露营帐篷选择', summary, url: `https://www.zhihu.com/question/123/answer/${id}`, tags: [], authorName: '来源作者', isSample: false });
test('同一答卷短时重复检索复用评分，修改答卷后重新检索', async () => {
  const x = await setup();
  let calls = 0;
  const retriever = new ContextPostRetriever({
    contextService: x.s,
    postsService: { async search() { calls++; return { posts: [post('1')], meta: { mode: 'official' } }; } },
    reviewer: { async review(context, plan, items) { return { focusedQuestion: plan.focusedQuestion, items }; } },
  });
  await retriever.search(x.token, x.input);
  const firstCalls = calls;
  await retriever.search(x.token, x.input);
  assert.equal(calls, firstCalls);
  const updated = await x.s.update(x.token, { ...x.payload, expectedRevision: x.c.revision, status: 'skipped' });
  await assert.rejects(retriever.search(x.token, x.input), { code: 'conflict' });
  const result = await retriever.search(x.token, { ...x.input, expectedRevision: updated.revision });
  assert.ok(calls > firstCalls);
  assert.equal(result.items[0].rating, null);
});
test('根据不同答案生成不同的具体问题与检索词，不外发补充和未知属性', async () => {
  const { s, token, c, payload } = await setup(); const plan = buildSearchPlan(c);
  assert.ok(plan.queries.some(q => q.includes('预算有限'))); assert.ok(plan.queries.length <= 4); assert.ok(plan.queries.includes('露营帐篷'));
  assert.ok(!JSON.stringify(plan).includes(payload.note)); assert.equal(plan.problems[0].source.type, 'user_answer');
  const updated = await s.update(token, { ...payload, expectedRevision: c.revision, answers: { ...payload.answers, budget: 'budget_unknown' } });
  const second = buildSearchPlan(updated); assert.ok(!second.queries.some(q => q.includes('预算有限'))); assert.notDeepEqual(plan.queries, second.queries);
  const skipped = await s.update(token, { ...payload, expectedRevision: updated.revision, status: 'skipped' });
  assert.deepEqual(buildSearchPlan(skipped).queries, ['露营帐篷']); assert.equal(buildSearchPlan(skipped).factors.length, 0); assert.equal(buildSearchPlan(skipped).problems.length, 1);
});
test('不同领域和开放对象生成自身检索词', async () => {
  for (const [query, term] of [['考研如何择校', '考研 择校'], ['租房怎么选', '租房'], ['电脑怎么选', '电脑'], ['如何选择园艺工具', '园艺工具']]) {
    const { c } = await setup(query); assert.equal(buildSearchPlan(c).base, term);
  }
});
test('四个答案汇总成一个问题，后两题也进入检索，未知项不进入问题', async () => {
  const x = await setup();
  const plan = buildSearchPlan(x.c);
  assert.equal(plan.problems.length, 1);
  for (const f of plan.factors) {
    assert.ok(plan.focusedQuestion.includes(f.value));
    if (f.source.type === 'user_answer') assert.ok(plan.queries.some(q => q.includes(f.term)));
  }
  const unknown = await x.s.update(x.token, { ...x.payload, expectedRevision: x.c.revision, answers: Object.fromEntries(x.r.questionnaire.questions.map(q => [q.id, q.options.find(o => o.unknown).id])) });
  assert.equal(buildSearchPlan(unknown).factors.length, 0);
  assert.ok(!buildSearchPlan(unknown).focusedQuestion.includes('不确定'));
});
test('检索合并去重、排除原帖、按情景词相关度排列，并保留来源', async () => {
  const x = await setup(); const calls = [];
  const adapter = { async search(query, limit, exclude) { calls.push({ query, exclude }); return { posts: [post('1', '无情景命中'), post('2'), post('3'), { ...post('4'), url: post('2').url }], meta: { mode: 'local' } }; } };
  const retriever = new ContextPostRetriever({ contextService: x.s, postsService: adapter });
  const r = await retriever.search(x.token, { ...x.input, excludeContentId: '3' });
  assert.ok(calls.every(call => call.exclude === '3')); assert.equal(r.items.length, 2); assert.equal(r.items[0].post.contentId, '2'); assert.ok(r.items[0].matchedFactors.length); assert.equal(r.meta.searches[0].mode, 'local');
});
test('综合视图保留原查询次序和未命中帖，模型只审阅前十条', async () => {
  const x = await setup();
  const base = buildSearchPlan(x.c).base;
  const reference = Array.from({ length: 10 }, (_, i) => post('base' + i, '介绍帐篷的不同外形。'));
  const focused = Array.from({ length: 10 }, (_, i) => post('focus' + i));
  const retriever = new ContextPostRetriever({
    contextService: x.s,
    postsService: { async search(q) { return { posts: q === base ? reference : focused, meta: {mode:'official'} }; } },
    reviewer: { async review(context, plan, items) {
      assert.equal(items.length, 10);
      return {items, focusedQuestion:plan.focusedQuestion};
    } },
  });
  const result = await retriever.search(x.token, {...x.input, sort:'default'});
  assert.equal(result.meta.reviewStatus, 'model');
  assert.equal(result.items.length, 20);
  assert.deepEqual(result.items.slice(0,10).map(i => i.post.contentId), reference.map(p => p.contentId));
  assert.deepEqual(result.items[0].matched_dimensions, []);
});

test('部分失败可返回其余帖子，全失败与零结果明确区分', async () => {
  const x = await setup(); let count = 0;
  const retriever = new ContextPostRetriever({ contextService: x.s, postsService: { async search() { if (++count === 1) throw Error('secret detail'); return { posts: [post('1')], meta: { mode: 'official' } }; } } });
  const partial = await retriever.search(x.token, x.input); assert.equal(partial.meta.partialFailure, true); assert.equal(partial.items.length, 1); assert.ok(!JSON.stringify(partial).includes('secret detail'));
  retriever.posts = { async search() { throw Error('unavailable'); } }; assert.equal((await retriever.search(x.token, x.input)).meta.status, 'unavailable');
  retriever.posts = { async search() { return { posts: [], meta: { mode: 'local' } }; } }; assert.equal((await retriever.search(x.token, x.input)).meta.status, 'empty');
});
test('摘要整理失败仍保留真实帖和简短摘录，整理期间答卷改变则拒绝旧结果', async () => {
  const x = await setup();
  const retriever = new ContextPostRetriever({ contextService: x.s, postsService: { async search() { return { posts: [post('1')], meta: { mode: 'official' } }; } }, reviewer: { async review() { throw Error('private-provider-details'); } } });
  const result = await retriever.search(x.token, x.input);
  assert.equal(result.meta.reviewStatus, 'unavailable');
  assert.equal(result.items[0].briefSource, 'excerpt');
  assert.ok(result.items[0].brief.length <= 120);
  assert.ok(!JSON.stringify(result).includes('private-provider-details'));
  retriever.reviewer = { async review(c, plan, items) { await x.s.update(x.token, { ...x.payload, expectedRevision: x.c.revision, status: 'skipped' }); return { focusedQuestion: plan.focusedQuestion, items }; } };
  await assert.rejects(retriever.search(x.token, x.input), { status: 409 });
});
test('非法输入、会话隔离、旧修订号与检索期间修改均拒绝', async () => {
  const x = await setup(); const retriever = new ContextPostRetriever({ contextService: x.s, postsService: { async search() { return { posts: [], meta: { mode: 'local' } }; } } });
  await assert.rejects(retriever.search(x.token, {}), { status: 400 });
  const other = await x.s.createSession(); await assert.rejects(retriever.search(other.token, x.input), { status: 404 });
  await assert.rejects(retriever.search(x.token, { ...x.input, expectedRevision: 0 }), { status: 409 });
  let changed = false;
  retriever.posts = { async search() { if (!changed) { changed = true; await x.s.update(x.token, { ...x.payload, expectedRevision: 1, status: 'skipped' }); } return { posts: [], meta: { mode: 'local' } }; } };
  await assert.rejects(retriever.search(x.token, x.input), { status: 409 });
});
test('任意本地语料可导入搜索，不依赖仓库 sample，危险 URL 拒绝', async () => {
  const temp = await mkdtemp(path.join(os.tmpdir(), 'zhitan-retrieval-test-'));
  try {
    const file = path.join(temp, 'posts.json'); await writeFile(file, JSON.stringify({ posts: [post('21'), { ...post('22'), title: '园艺工具', summary: '园艺工具的选购经历' }] }));
    const adapter = await createLocalPostsSearch(file);
    const result = await adapter.search('园艺工具', 10); assert.equal(result.meta.mode, 'local'); assert.equal(result.posts.length, 1); assert.equal(result.posts[0].contentId, '22'); assert.equal(result.posts[0].isSample, false);
    assert.equal((await adapter.search('不存在的词', 10)).posts.length, 0);
    await writeFile(file, JSON.stringify({ posts: [{ ...post('1'), url: 'javascript:alert(1)' }] })); await assert.rejects(createLocalPostsSearch(file));
  } finally { await rm(temp, { recursive: true, force: true }); }
});
test('HTTP 会话答题后可自动调用检索 API', async t => {
  const x = await setup(); const retriever = new ContextPostRetriever({ contextService: x.s, postsService: { async search() { return { posts: [post('1')], meta: { mode: 'local' } }; } } });
  const server = createContextServer(x.s, retriever); await new Promise(r => server.listen(0, '127.0.0.1', r)); t.after(() => new Promise(r => { server.close(r); server.closeAllConnections(); }));
  const base = `http://127.0.0.1:${server.address().port}/api/v1/topic-context/posts`;
  const response = await fetch(base, { method: 'POST', headers: { Cookie: `zhitan_context=${x.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(x.input) });
  assert.equal(response.status, 200); assert.equal((await response.json()).items.length, 1);
  assert.equal((await fetch(base, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(x.input) })).status, 401);
});
