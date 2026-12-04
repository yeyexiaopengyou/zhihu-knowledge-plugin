import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildConstraintReportPrompt, parseConstraintReport, looksNegated } from '../constraint-report.js';
import { createDebateEngine } from '../debate.js';

const CONS = [{text: '6 个月要回本'}, {text: '手上现金不到 5 万'}];

test('结算汇总的提示词把约束和发言都摆出来，并明确不判谁赢', () => {
  const prompt = buildConstraintReportPrompt('现在开奶茶店还能赚钱吗', CONS, [
    {seq: 1, text: '我表姐那家店旺季一天两千流水'},
    {seq: 2, text: '回本周期按日流水算要 14 个月'},
  ]);
  assert.match(prompt, /现在开奶茶店还能赚钱吗/);
  assert.match(prompt, /6 个月要回本/);
  assert.match(prompt, /1\. 我表姐那家店旺季一天两千流水/);
  assert.match(prompt, /2\. 回本周期按日流水算要 14 个月/);
  assert.match(prompt, /不许写成「谁更有道理」/);
  assert.match(prompt, /"covered"/);
  // 约束最多只带 2 条，别把整份问卷塞给模型
  const many = buildConstraintReportPrompt('q', [...CONS, {text: '第三条'}, {text: '第四条'}], [{seq: 1, text: 'x'}]);
  assert.doesNotMatch(many, /第三条/);
});

test('只认带 seq 和 why 的行，最多各 2 条、why 截到 30 字', () => {
  const parsed = parseConstraintReport(JSON.stringify({
    covered: [
      {seq: 2, why: '算了 14 个月回本，直接对上 6 个月'},
      {seq: 5, why: '提了现金不到 5 万'},
      {seq: 9, why: '这条超出上限应被丢掉'},
    ],
    missed: [{seq: 1, why: '只讲旺季日流水'}, {seq: 'x', why: ''}],
    note: '多数论据在讲流水和位置，只有丙方算了回本周期。',
  }));
  assert.deepEqual(parsed.covered.map((r) => r.seq), [2, 5]);
  assert.deepEqual(parsed.missed.map((r) => r.seq), [1]);
  assert.equal(parsed.note, '多数论据在讲流水和位置，只有丙方算了回本周期。');
});

test('模型写小作文也能从中间抠出 JSON；完全没有 JSON 就返回 null', () => {
  const wrapped = '好的，我分析一下：\n```json\n{"covered":[{"seq":3,"why":"正面算了回本"}],"missed":[],"note":"只有一条落在条件上"}\n```\n以上。';
  const parsed = parseConstraintReport(wrapped);
  assert.equal(parsed.covered.length, 1);
  assert.equal(parsed.covered[0].seq, 3);
  assert.equal(parseConstraintReport('这场辩论很精彩，双方都有道理。'), null);
  assert.equal(parseConstraintReport(''), null);
  assert.equal(parseConstraintReport(null), null);
});

test('三样全空当作没产出，不要塞个空壳块给界面', () => {
  assert.equal(parseConstraintReport('{"covered":[],"missed":[],"note":""}'), null);
  assert.equal(parseConstraintReport('{"covered":[],"missed":[],"note":"   "}'), null);
  // 只有 note 也算有产出
  assert.deepEqual(parseConstraintReport('{"note":"都在讲位置"}'), {covered: [], missed: [], note: '都在讲位置'});
});

test('模型把「未算房贷学费账」写进 covered（实测真犯过），按字面意思挪回 missed', () => {
  // 真接口第一次的原文：两条本该是「没覆盖」，却全塞在 covered 里
  const parsed = parseConstraintReport(JSON.stringify({
    covered: [
      {seq: 2, why: '提有经验者先别慌，未算房贷学费账'},
      {seq: 4, why: '区分有经验程序员，未触及还贷学费'},
    ],
    missed: [{seq: 1, why: '只讲历史预言落空，未提还贷学费'}],
    note: '四条都在争论 AI 取不取代，没人算还贷和学费的时间账',
  }));
  assert.deepEqual(parsed.covered, []);
  assert.deepEqual(parsed.missed.map((r) => r.seq), [1, 2]);
  assert.match(parsed.missed[1].why, /^提有经验者/);
  // 正面算账的不许被误伤
  assert.equal(looksNegated('算了 14 个月回本，直接对上 6 个月'), false);
  assert.equal(looksNegated('提了现金不到 5 万'), false);
  assert.equal(looksNegated('他说没风险，算了三个月回本'), false);
  assert.equal(looksNegated('只谈旺季流水，没有算回本周期'), true);
  assert.equal(looksNegated('未涉及他的预算'), true);
});

function fakeDebate() {
  return {
    constraints: [{text: '6 个月要回本'}],
    topicQuery: '现在开奶茶店还能赚钱吗',
    stance: {proposition: {question: '现在开奶茶店还能赚钱吗'}},
    personas: [
      {personaId: 'p1', name: '王姐', campId: 'a'},
      {personaId: 'p2', name: '小李', campId: 'b'},
    ],
    rounds: [
      {index: 1, attacker: 'p2', utterance: {text: '我表姐那家店旺季一天流水两千'}},
      {index: 2, attacker: 'p1', utterance: {text: '按日流水算回本要十四个月'}},
    ],
  };
}

test('结算汇总走引擎：seq 还原成发言人名字，约束只带 2 条', async () => {
  let seen = null;
  const engine = createDebateEngine({
    llm: async ({user}) => {
      seen = user;
      return '{"covered":[{"seq":2,"why":"算了回本周期"}],"missed":[{"seq":1,"why":"只讲旺季流水"}],"note":"只有一条落在条件上"}';
    },
  });
  const out = await engine.constraintReport(fakeDebate());
  assert.equal(out.ok, true);
  assert.deepEqual(out.constraints, ['6 个月要回本']);
  assert.deepEqual(out.covered, [{seq: 2, why: '算了回本周期', who: '王姐'}]);
  assert.deepEqual(out.missed, [{seq: 1, why: '只讲旺季流水', who: '小李'}]);
  assert.equal(out.note, '只有一条落在条件上');
  assert.match(seen, /王姐|小李|旺季一天流水/);
});

test('没有约束 / 没有发言就不问模型；模型没回、乱写也都返回 ok:false 而不是抛错', async () => {
  let calls = 0;
  const engine = createDebateEngine({llm: async () => { calls += 1; return '{}'; }});
  const noCons = fakeDebate();
  noCons.constraints = [];
  assert.deepEqual(await engine.constraintReport(noCons), {ok: false, reason: 'no_constraints'});
  const noRounds = fakeDebate();
  noRounds.rounds = [];
  assert.deepEqual(await engine.constraintReport(noRounds), {ok: false, reason: 'no_rounds'});
  assert.equal(calls, 0);

  const junk = createDebateEngine({llm: async () => '这场辩论很精彩。'});
  assert.deepEqual(await junk.constraintReport(fakeDebate()), {ok: false, reason: 'parse', tries: 2});
  const boom = createDebateEngine({llm: async () => { throw new Error('429'); }});
  assert.deepEqual(await boom.constraintReport(fakeDebate()), {ok: false, reason: 'empty', tries: 2});
  // 空回一次就撞上 429 的常见情况：第二次拿到就成，别把「第一次没回」直接当成失败
  let n = 0;
  const flaky = createDebateEngine({llm: async () => {
    n += 1;
    return n === 1 ? '' : '{"missed":[{"seq":1,"why":"只讲旺季流水"}],"note":"都在讲流水"}';
  }});
  const retried = await flaky.constraintReport(fakeDebate());
  assert.equal(retried.ok, true);
  assert.equal(retried.tries, 2);
  assert.deepEqual(retried.missed.map((r) => r.seq), [1]);
  // 模板模式（没有 llm）也不该炸
  const template = createDebateEngine();
  assert.equal((await template.constraintReport(fakeDebate())).ok, false);
});

test('口径护栏：约束只在结算出现一次，逐句打标的代码不许回来', () => {
  const debate = readFileSync(new URL('../debate.js', import.meta.url), 'utf8');
  assert.match(debate, /"\/api\/debate\/constraint-report"/);
  assert.doesNotMatch(debate, /api\/debate\/fits|checkFits|judgeFits/);
  const stage = readFileSync(new URL('../../web/debate-stage.js', import.meta.url), 'utf8');
  assert.doesNotMatch(stage, /ds-fit|fitNote/);
  const owner = readFileSync(new URL('../../web/owner-card.js', import.meta.url), 'utf8');
  assert.match(owner, /appendConstraintReport\(root\)/);
  assert.match(owner, /你的约束视角/);
  assert.match(owner, /\/api\/debate\/constraint-report/);
});
