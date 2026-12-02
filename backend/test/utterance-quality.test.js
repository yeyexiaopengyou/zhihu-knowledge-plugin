// 「一句话的质量」合同测试：
// 用户实测点名三类不能上墙的东西——解说腔判词（「这条撑不起来」）、
// 把对方半截碎片当主语的病句、以及莫名其妙的主持人弹药。
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDebateEngine, polishUtterance } from '../debate.js';
import { stripVerdictTalk, parseDebaterAnswer } from '../fallacies.js';

const QUESTION = '手里有 50 万，要不要辞职去开店？';
function post(contentId, summary, votes = 0) {
  return {
    contentId,
    title: QUESTION,
    summary,
    url: `https://www.zhihu.com/question/1/answer/${contentId}`,
    authorName: `${contentId}作者`,
    tags: [],
    voteUpCount: votes,
  };
}

// 2 支持 + 2 反对 + 1 个和稀泥（进观众席）
const POSTS = [
  post('owner', '我辞了职才开的店，前四个月几乎没有周末。50 万花到还剩 11 万时才第一次月账打平。', 400),
  post('s1', '我觉得应该开店，位置空着就是在等人，租金现在还能谈，越等越贵。', 320),
  post('s2', '开小店是值得的，我表姐在巷口开店旺季一天流水八千，位置对了比什么都强。', 120),
  post('o1', '别急着辞职，先把摊位摆起来测一个月客流，再决定签不签铺子。', 280),
  post('o2', '没必要开店，淡季四个月房租照付，很多人撑不到第二年。', 80),
  post('m1', '因人而异吧，每个人情况不一样，家里条件、现金流都能改变答案，没有标准答案。', 60),
];

const engine = createDebateEngine({ llm: null });

test('判词剥离：「别的不说…这条撑不起来」整块拿走，「我不认同」不许误伤', () => {
  const bad = '别的不说了，面对现实生活的重重压力——我觉得这条撑不起来。';
  const out = stripVerdictTalk(bad);
  assert.equal(out.hit, true);
  assert.ok(!/撑不起来|别的不说/u.test(out.text), out.text);

  // 用户原话：「这条撑不起来」这类句子必须能被识别出来
  assert.equal(stripVerdictTalk('这条撑不起来。').hit, true);
  assert.equal(stripVerdictTalk('你这句站不住脚，别拿老黄历吓人。').hit, true);
  // 「我不认」只封接话腔，「我不认同」是正常表态
  assert.equal(stripVerdictTalk('我不认同你说的压力仍在，先看现金流。').hit, false);
  const parsed = parseDebaterAnswer(JSON.stringify({ say: '我不认同你说的压力仍在，先看现金流。' }));
  assert.match(parsed.say, /我不认同/u);
});

test('模型句子只剩判词/残片时整句作废（交给「主张+理由」的句子顶上）', async () => {
  // 这一句剥完只剩「面对现实生活的重重压力」——读得通，但没有观点，不能上墙
  const bare = polishUtterance('别的不说了，面对现实生活的重重压力——我觉得这条撑不起来。');
  assert.equal(bare.ok, false);
  assert.equal(bare.reason, 'meta_talk');
  // 剥完还有立场 → 放行（只把判词拿掉）
  const kept = polishUtterance('你说考研是避难所，这话不成立：读研三年一样要从零开始。');
  assert.equal(kept.ok, true);
  assert.ok(!/这话不成立/u.test(kept.text), kept.text);
  assert.match(kept.text, /读研三年/u);
});

test('兜底模板只说「自己的主张 + 自己的理由」，不再拼碎片、不再下判词', async () => {
  const debate = engine.createDebate({ posts: POSTS, sourceContentId: 'owner' });
  let state = debate;
  for (let i = 1; i <= 6; i += 1) {
    const round = await engine.runRound(state, i, { fastStamps: true });
    const text = String(round.utterance && round.utterance.text || '');
    assert.ok(text.length >= 10, `第 ${i} 轮太短：${text}`);
    assert.ok(!/(这条|这句|这话)[^，。；]{0,6}(撑不起来|站不住|不成立|说不通)/u.test(text), `第 ${i} 轮在下判词：${text}`);
    assert.ok(!/别的不说/u.test(text), `第 ${i} 轮在念稿：${text}`);
    assert.ok(!/听着顺，真正的坑是/u.test(text), `第 ${i} 轮碎片当主语：${text}`);
    // 模板句必须能独立读懂：要么有逗号分句，要么是完整的一句
    assert.ok(/[，。]/u.test(text), `第 ${i} 轮像残片：${text}`);
    state = { ...state, rounds: [...state.rounds, round] };
  }
});

test('主持人只抛对得上主问题的原话：别题的原话宁可不出', async () => {
  // ① 正常赛程：第 5 轮有主持人
  const debate = engine.createDebate({ posts: POSTS, sourceContentId: 'owner' });
  let state = debate;
  for (let i = 1; i <= 5; i += 1) {
    const round = await engine.runRound(state, i, { fastStamps: true });
    state = { ...state, rounds: [...state.rounds, round] };
  }
  const drop = state.rounds.find((round) => round.moderator);
  assert.ok(drop, '第 5 轮应该有主持人');
  assert.match(drop.moderator.text, /还有一条没人接/u);
  assert.ok(drop.moderator.authorName, '要能说清这条原话是谁的');

  // ② 观众席全是别题的原话（真实事故：聊躺平却抛瑞士建筑师的工时）→ 干脆不抛
  const foreign = {
    ...debate,
    stance: {
      ...debate.stance,
      sidelines: [{
        contentId: 'x1',
        authorName: '南宫',
        title: '如何看待瑞士建筑师的工作时长？',
        text: '瑞士的建筑师，已经是这个国家所有行业里工时最长的「牛马」。',
        url: 'https://www.zhihu.com/question/9/answer/1',
      }],
    },
    rounds: [],
  };
  let next = foreign;
  for (let i = 1; i <= 5; i += 1) {
    const round = await engine.runRound(next, i, { fastStamps: true });
    next = { ...next, rounds: [...next.rounds, round] };
  }
  assert.equal(next.rounds.find((round) => round.moderator), undefined, '别题的原话不许抛');
});
