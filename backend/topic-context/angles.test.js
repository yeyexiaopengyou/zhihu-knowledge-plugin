import test from 'node:test';
import assert from 'node:assert/strict';
import { DomainError, Repository, TopicContextService } from './core.js';
import { createContextServer } from './server.js';
import { ContextPostRetriever } from './retrieval.js';

test('页内问卷从生成、可选筛选到实际查帖', async t => {
  const service = new TopicContextService({ repository: await new Repository().open() });
  const query = '公交线路调整的影响';
  const searches = [];
  const retriever = new ContextPostRetriever({ contextService: service, postsService: {
    async search(term) {
      searches.push(term);
      const url = 'https://www.zhihu.com/question/' + searches.length;
      return { posts: [{ contentId: String(searches.length), title: query, summary: term, url }], meta: { mode: 'official' } };
    },
  } });
  let generationAttempts = 0;
  const model = {
    info: () => ({ configured: true, cacheKey: 'fixture' }),
    async generate() {
      if (++generationAttempts === 1) throw new DomainError(502, 'model_invalid_json', 'unexpected prose');
      return { provider: { name: 'fixture' }, output: { topic: { identity: '公交调整', label: query }, reason: '了解调整影响', facts: {},
        q: [
          ['关注重点', '换乘衔接', '通勤时间', '不确定 / 暂不提供'],
          ['核心议题', '线路覆盖', '换乘次数', '班次密度'],
          ['信源对比视角', '公交公司公告', '乘客反馈', '媒体调查'],
        ] } };
    },
  };
  const server = createContextServer(service, retriever, model);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }));
  const base = 'http://127.0.0.1:' + server.address().port + '/api/v1/topic-context/';
  const headers = { 'Content-Type': 'application/json', 'X-Zhitan-Client': 'questionnaire' };
  async function request(path, payload, expected = 200) {
    const response = await fetch(base + path, { method: path === 'answers' ? 'PUT' : 'POST', headers, body: JSON.stringify(payload) });
    const data = await response.json();
    assert.equal(response.status, expected, JSON.stringify(data));
    return data;
  }
  const session = await request('session', {}, 201);
  headers.Authorization = 'Bearer ' + session.token;
  const result = await request('model/resolve', { query });
  assert.equal(generationAttempts, 2);
  const { questions, version } = result.questionnaire;
  assert.deepEqual(questions.map(q => q.selection_mode), ['multi', 'single', 'multi']);
  assert.deepEqual(questions.map(q => q.source_comparison), [false, false, true]);
  assert.equal(questions[0].options.length, 2);
  assert.ok(questions.every(q => q.title && q.hint && !q.options.some(o => o.unknown)));
  const key = { topicKey: result.topic.key };
  let revision = result.context.revision;
  async function save(payload) {
    const context = await request('answers', { ...key, questionnaireVersion: version, expectedRevision: revision, ...payload });
    revision = context.revision;
    return context;
  }
  async function findPosts() {
    searches.length = 0;
    return request('posts', { ...key, expectedRevision: revision });
  }
  async function overview() {
    const { plan, items, sort, default_compare_tab } = await findPosts();
    assert.equal(sort, 'default');
    assert.equal(default_compare_tab, 'timeline');
    assert.ok(items.every(item => !Object.hasOwn(item, 'match_score')));
    assert.deepEqual(searches, [query]);
    assert.equal(plan.mode, 'topic_only');
    assert.deepEqual(plan.factors, []);
    assert.equal(items.length, 1);
  }
  await t.test('空数组、null 和省略维度均可进入综合概览', async () => {
    await save({ selections: { q1: [], q2: null } });
    await overview();
    await save({});
    await overview();
  });
  await t.test('单选可取消，多选信源分别检索，自定义角度参与匹配', async () => {
    await save({ selections: { q2: ['a1'], q3: ['a1'] } });
    {
      const single = await findPosts();
      assert.deepEqual(single.plan.sourceComparisons, []);
      assert.deepEqual(single.plan.situationSourceAngles.map(s => [s.label, s.selected]), [
        ['公交公司公告', true], ['乘客反馈', false], ['媒体调查', false],
      ]);
      for (const angle of single.plan.situationSourceAngles) {
        assert.ok(searches.includes(angle.query));
        assert.ok(single.items.some(i => i.matchedQueries.includes(angle.query)));
      }
    }
    const ctx = await save({ selections: { q1: ['a1', 'a2'], q2: [], q3: ['a1', 'a2'] }, custom_angles: ['周末末班车', '周末末班车'] });
    assert.equal(ctx.answers.some(a => a.questionId === 'q2'), false);
    assert.deepEqual(ctx.custom_angles, ['周末末班车']);
    const { plan, items, sort, default_compare_tab } = await findPosts();
    assert.equal(sort, 'match');
    assert.equal(default_compare_tab, 'source');
    assert.ok(items.every((item, i) => item.match_score >= 0 && item.match_score <= 100 && (!i || items[i-1].match_score >= item.match_score)));
    assert.ok(items.some(item => item.matched_dimensions.includes('周末末班车')));
    assert.deepEqual(plan.sourceComparisons.map(s => s.label), ['公交公司公告', '乘客反馈']);
    for (const { query: sourceQuery } of plan.sourceComparisons) {
      assert.ok(searches.includes(sourceQuery));
      assert.ok(items.some(i => i.matchedQueries.includes(sourceQuery)));
    }
    assert.ok(searches.some(q => q.includes('周末末班车')));
    assert.ok(items.some(i => i.matchedFactors.some(f => f.value === '周末末班车')));
    assert.equal(new Set(plan.factors.map(f => f.id)).size, 5);
    const restored = await request('model/resolve', { query });
    assert.deepEqual(restored.context, ctx);
  });
  await t.test('非法多选和超长补充不会覆盖已保存条件', async () => {
    const payload = { ...key, questionnaireVersion: version, expectedRevision: revision };
    await request('answers', { ...payload, selections: { q2: ['a1', 'a2'] } }, 400);
    await request('answers', { ...payload, custom_angles: ['长'.repeat(41)] }, 400);
  });
  await t.test('带条件跳过时清空全部选择并返回原问题结果', async () => {
    const ctx = await save({ skipped: true, selections: { q3: ['a1', 'a2'] }, custom_angles: ['旧补充'] });
    assert.deepEqual(ctx.answers, []);
    assert.deepEqual(ctx.custom_angles, []);
    await overview();
  });
});
