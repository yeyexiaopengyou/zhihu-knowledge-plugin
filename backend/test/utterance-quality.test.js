// 「一句话的质量」合同测试（第一批扩到 4 条断言）：
//   ① 同一发言人两轮不许像（只在未复用弹药的轮次查）+ 同一论据全场 ≤ 2 次
//   ② 第 2–16 轮与对方整句原文连续重合 ≤ 8 字、字符占比 < 60%
//   ③ 主发言轮不命中禁用词、字数 [15,50]、不以逗号/顿号/连接词结尾
//   ④ 弹药 100% 是原帖真子串，且正常 LLM 那一路也要记 ammoUsed
// 另外仍然守着前几轮用户点名的三类东西——解说腔判词、碎片当主语的病句、别题的主持人弹药。
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDebateEngine, polishUtterance } from '../debate.js';
import { stripVerdictTalk, parseDebaterAnswer } from '../fallacies.js';
import { bigramJaccard, longestCommonRun } from '../ammo.js';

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

// 断言用的语料（更接近真实帖子的长度：一篇能切出 4–6 条弹药，16 轮里才不会句句复用）
const RICH_POSTS = [
  post('owner', '我三年前拿四十万在小区门口开了个面馆。位置是自己蹲两周数出来的客流，租金谈到每月六千，所以成本心里有数。新手最怕没数就签合同，别把五十万一次性砸进去。', 520),
  post('r1', '开店这事我支持，但别裸着上。先做三个月外卖试水，租金谈成押一付三，再把菜单砍到十道以内，回本周期能压到一年半。', 410),
  post('r2', '我表姐在巷口开水果店，旺季一天流水八千，位置对了比什么都强。她的经验是宁可多花两万转好铺位，也不要图便宜选死角。', 300),
  post('r3', '与其上班熬着，不如早点自己干。我第二年就比同事挣得多，前提是肯起早、肯守店、肯算账。', 180),
  post('l1', '别急着辞职，先把摊位摆起来测一个月客流，再决定签不签铺子。我见过太多人周五辞职，下周一才去数人流，钱就是这样烧掉的。', 380),
  post('l2', '没必要开店，淡季四个月房租照付，很多人撑不到第二年。现金留在手里才有退路，真要试就先兼职做起来。', 260),
  post('l3', '五十万看着多，装修进货押金一过就见底。没有六个月生活费垫着，千万别把全部家当押在铺子上。', 140),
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

// ===================== 第一批新增：发言质量的 4 条硬断言 =====================

// 跑满 16 轮（llm=null 走兜底路径）。兜底句是「靶词 + 原帖弹药 + 短句壳」拼的，
// 所以这里量到的就是用户最常看到的那个降级画面。
async function playFullGame() {
  const debate = engine.createDebate({ posts: RICH_POSTS, sourceContentId: 'owner' });
  let state = debate;
  for (let index = 1; index <= 16; index += 1) {
    const round = await engine.runRound(state, index, { fastStamps: true });
    state = { ...state, rounds: [...state.rounds, round] };
  }
  return state;
}

// 这位分身最后一次「非兜底」的发言；没有就退回首句原话（和引擎里切碎片的取法一致）
function opponentTextOf(state, round) {
  let text = '';
  for (const prev of state.rounds) {
    if (prev.index < round.index && prev.attacker === round.target && prev.utterance && !prev.utterance.synthetic) {
      text = String(prev.utterance.text || '');
    }
  }
  if (text) return text;
  const target = state.personas.find((p) => p.personaId === round.target);
  return String(target?.quotes?.[0]?.text || target?.belief || '');
}

test('断言①：同一发言人两轮不许像（未复用弹药的轮次），同一论据全场 ≤ 2 次', async () => {
  const state = await playFullGame();
  const ammoCount = {};
  for (const round of state.rounds) {
    if (round.ammoUsed) ammoCount[round.ammoUsed] = (ammoCount[round.ammoUsed] || 0) + 1;
  }
  // 同一句弹药全场最多用 2 次（复用弹药的那两轮本来就该长得很像，所以只查没复用的）
  for (const [ammo, count] of Object.entries(ammoCount)) {
    assert.ok(count <= 2, `同一论据被用了 ${count} 次：${ammo}`);
  }
  let compared = 0;
  for (const persona of state.personas) {
    const mine = state.rounds.filter((round) => round.attacker === persona.personaId && round.ammoUsed);
    for (let a = 0; a < mine.length; a += 1) {
      for (let b = a + 1; b < mine.length; b += 1) {
        const ra = mine[a];
        const rb = mine[b];
        if (ammoCount[ra.ammoUsed] > 1 || ammoCount[rb.ammoUsed] > 1) continue;
        compared += 1;
        const score = bigramJaccard(ra.utterance.text, rb.utterance.text);
        assert.ok(score < 0.52, `第 ${ra.index} 轮和第 ${rb.index} 轮太像（${score.toFixed(2)}）：\n  ${ra.utterance.text}\n  ${rb.utterance.text}`);
      }
    }
  }
  assert.ok(compared > 0, '一次都没比到，说明弹药没记回 round（ammoUsed 缺失）');
});

test('断言②：第 2–16 轮与对方整句原文，连续重合 ≤ 8 字且占比 < 60%', async () => {
  const state = await playFullGame();
  for (const round of state.rounds) {
    if (round.index < 2) continue;
    const oppText = opponentTextOf(state, round);
    if (!oppText) continue;
    const say = String(round.utterance.text || '');
    const run = longestCommonRun(say, oppText).length;
    assert.ok(run <= 8, `第 ${round.index} 轮和对方原话连续重合 ${run} 字：${say}`);
    const share = [...say].filter((ch) => oppText.includes(ch)).length / say.length;
    assert.ok(share < 0.6, `第 ${round.index} 轮有 ${(share * 100).toFixed(0)}% 的字来自对方原话：${say}`);
  }
});

test('断言③：主发言轮不命中禁用词、字数 [15,50]、不以逗号/顿号/连接词结尾', async () => {
  const state = await playFullGame();
  const banned = /(?:我认(?![可识真为同])|我不认(?![同可识真为])|我接住了|接住了|我记着|这条撑不起来|这句站不住|别的不说|先说结论|这说明|恰恰证明|本质上|换言之|综上|说到底)/u;
  const badTail = /(?:[，,、；;：:]|但是|但|因为|所以|而且|如果|虽然|尽管|不过|然后|就是|和|跟)$/u;
  for (const round of state.rounds) {
    const say = String(round.utterance.text || '');
    assert.ok(!banned.test(say), `第 ${round.index} 轮命中禁用词：${say}`);
    assert.ok(say.length >= 15 && say.length <= 50, `第 ${round.index} 轮字数越界（${say.length}）：${say}`);
    assert.ok(!badTail.test(say), `第 ${round.index} 轮结尾是半截话：${say}`);
  }
});

test('断言④：弹药 100% 是原帖真子串；正常 LLM 那一路也要记 ammoUsed', async () => {
  const state = await playFullGame();
  const postTexts = (state.corpus || []).map((row) => String(row.text || ''));
  for (const persona of state.personas) {
    postTexts.push(String(persona.source?.postText || persona.source?.summary || ''));
  }
  let checked = 0;
  for (const round of state.rounds) {
    if (!round.ammoUsed) continue;
    checked += 1;
    assert.ok(postTexts.some((text) => text.includes(round.ammoUsed)), `弹药不是原帖真子串：${round.ammoUsed}`);
  }
  assert.ok(checked > 0, '整局一条弹药都没用上（兜底句退回了主张，违反 D14）');

  // 正常路径（模型说话了）：只要它引用了原帖那句事实，就必须记回 round.ammoUsed，
  // 否则「模型用的弹药」和「兜底避让的弹药」是两套账，下一轮兜底还会再拿同一句凑数。
  const llm = async ({ user }) => {
    const line = String(user || '').split('\n').find((row) => row.startsWith('你手上的事实')) || '';
    const ammo = line.replace('你手上的事实（原帖原话，能直接用，别改成书面语）：', '').split(' / ')[0].trim();
    return JSON.stringify({ say: `我按实际经历说，${ammo}，这点谁也改不了` });
  };
  const liveEngine = createDebateEngine({ llm });
  const debate = liveEngine.createDebate({ posts: RICH_POSTS, sourceContentId: 'owner' });
  const round = await liveEngine.runRound(debate, 1);
  assert.equal(round.utterance.synthetic, false, '模型说话时不该标成兜底句');
  assert.ok(round.ammoUsed, '正常路径用了弹药却没记回 round.ammoUsed');
  assert.ok(postTexts.some((text) => text.includes(round.ammoUsed)), '模型路径的弹药也必须是原帖真子串');
});

// ===================== 第二批：断言⑤ =====================

// 一个「每条都判章」的假裁判：用来压测单局盖章上限。distortFrom 取对方原话的头 4 个字（双源之一）。
function alwaysStampJudge() {
  return async ({ system, user }) => {
    if (!String(system).includes('逻辑裁判')) return JSON.stringify({ say: '这事得掰扯清楚，先看现实再说别的。' });
    const blocks = String(user).split(/\n(?=【\d+】)/u);
    const results = blocks.map((block) => {
      const i = Number((block.match(/【(\d+)】/u) || [])[1]);
      const said = (block.match(/发言：([^\n]*)/u) || [])[1] || '';
      const opp = (block.match(/对方刚才说的那句：([^\n]*)/u) || [])[1] || '';
      if (!i) return null;
      if (!opp) {
        // 开场句不许判稻草人：给一个不需要对方原话的类
        return { i, fallacy: '以偏概全', evidence: said.slice(0, 6), why: '只拿一个例子就推成全体' };
      }
      return { i, fallacy: '稻草人', evidence: said.slice(0, 6), why: '把他的条件去掉照着极端版本回', distortFrom: opp.slice(0, 4) };
    }).filter(Boolean);
    return JSON.stringify({ results });
  };
}

test('断言⑤：5 谬误白名单 + 双源吸附 + 单局 ≤ 4 章 + 判负 + 用户不吃章', async () => {
  // ① 白名单与双源吸附（闸门本体）
  const { gateStamp, FALLACY_NAMES } = await import('../fallacies.js');
  assert.deepEqual([...FALLACY_NAMES], ['稻草人', '以偏概全', '虚假两难', '滑坡', '人身攻击']);
  const say = '要么就干要么就等死，你自己选';
  const opp = '我建议先试三个月再决定';
  const ok = { fallacy: '稻草人', evidenceText: '要么就干要么就等死', why: '把他的条件去掉了，推向极端', distortFrom: '先试三个月' };
  assert.equal(gateStamp(ok, { text: say, oppText: opp }).ok, true, '双源都吸附得上就该盖章');
  assert.equal(gateStamp({ ...ok, why: '不对' }, { text: say, oppText: opp }).ok, false, 'why 太短要丢');
  assert.equal(gateStamp({ ...ok, why: '这是稻草人' }, { text: say, oppText: opp }).ok, false, 'why 复述谬误名要丢');
  assert.equal(gateStamp({ ...ok, evidenceText: '原文里没有这句' }, { text: say, oppText: opp }).ok, false, '证据不在原句要丢');
  assert.equal(gateStamp({ ...ok, distortFrom: '' }, { text: say, oppText: opp }).ok, false, '稻草人没有 distortFrom 要丢');
  assert.equal(gateStamp({ ...ok, distortFrom: '这句话对方没说过' }, { text: say, oppText: opp }).ok, false, 'distortFrom 不在对方原句要丢');
  assert.equal(gateStamp({ fallacy: '人身攻击', evidenceText: '你自己选', why: '只骂人不讲理由也不看论据' }, { text: say, oppText: opp }).ok, true, '非稻草人不强制 distortFrom');

  // ② 单局盖章上限 4，且先保埋雷轮（第 4/8/12 轮）
  const judge = alwaysStampJudge();
  const capped = createDebateEngine({ llm: judge });
  let state = capped.createDebate({ posts: RICH_POSTS, sourceContentId: 'owner' });
  for (let index = 1; index <= 16; index += 1) {
    const round = await capped.runRound(state, index);
    state = { ...state, rounds: [...state.rounds, round] };
  }
  const stamped = state.rounds.filter((round) => (round.stamps || []).length > 0).length
    + state.rounds.reduce((sum, round) => sum + (round.retroStamps || []).length, 0);
  assert.ok(stamped <= 4, `单局盖章不能超过 4 个，实际 ${stamped}`);
  const keptIndexes = [];
  for (const round of state.rounds) {
    if ((round.stamps || []).length) keptIndexes.push(round.index);
    for (const retro of round.retroStamps || []) keptIndexes.push(retro.index);
  }
  assert.ok(keptIndexes.length > 0, '至少要盖出一个章');
  if (stamped >= 4) assert.ok(keptIndexes.includes(4), `超限时要先保埋雷轮，实际保了 ${keptIndexes.join(',')}`);

  // ③ 第 16 轮打满、没人被打空 → 按血量判负（不是「X 赢」）
  const quiet = createDebateEngine({ llm: null });
  let clean = quiet.createDebate({ posts: POSTS, sourceContentId: 'owner' });
  for (let index = 1; index <= 16; index += 1) {
    const round = await quiet.runRound(clean, index, { fastStamps: true });
    clean = { ...clean, rounds: [...clean.rounds, round] };
  }
  const last = clean.rounds[15];
  assert.equal(last.hpOver, true, '第 16 轮必须收尾');
  assert.ok(last.hpLoser, '打满没人被打空时要按血量判负');
  assert.equal(last.hpWinner, undefined, '判负不复用「X 赢」那条路');
  assert.ok(['lowest_hp', 'more_stamps', 'campid'].includes(last.hpVerdict), `判负理由要可解释：${last.hpVerdict}`);

  // ④ 用户（you）恒不吃章：用户自己那一轮不盖章，扣血记录里也永远没有 user
  const userTurn = await quiet.runUserTurn(clean, { text: '我就是不想裸辞，先把副业做起来再说。', replyTo: clean.personas[0].personaId, index: 16 });
  assert.deepEqual(userTurn.userRound.stamps, [], '用户发言不盖章');
  for (const round of [...clean.rounds, userTurn.aiRound]) {
    if (round.attacker === 'user') assert.deepEqual(round.stamps || [], [], '用户那一轮不许有章');
    for (const hit of round.hpDelta || []) assert.notEqual(hit.personaId, 'user', '扣血不许落到用户身上');
  }
});

// ===================== 第二批：快速重试 / 兜底句可切 / 提示词措辞 =====================

test('429 快速空回：预算够就立刻重打一次，并把重试记回 round', async () => {
  let attempts = 0;
  const llm = async () => {
    attempts += 1;
    // 第一次：2.5 秒内快速空回（真实世界里的 429）；第二次：给出正常发言
    if (attempts === 1) return null;
    return JSON.stringify({ say: '我按实际经历说，裸辞之后空窗期求职确实更难' });
  };
  const engine = createDebateEngine({ llm });
  const debate = engine.createDebate({ posts: RICH_POSTS, sourceContentId: 'owner' });
  const round = await engine.runRound(debate, 1);
  assert.equal(attempts, 2, '快速空回应该立刻重打一次');
  assert.equal(round.retries, 1, '重试次数要写回 round（下一轮据此算预算）');
  assert.equal(round.utterance.synthetic, false, '重打成功就该用模型这句');

  // 预算闸门：本局已经用了 21 次调用、又不是埋雷轮 → 不重打，直接降级
  let blockedAttempts = 0;
  const blocked = async () => { blockedAttempts += 1; return null; };
  const tightEngine = createDebateEngine({ llm: blocked });
  const tightDebate = tightEngine.createDebate({ posts: RICH_POSTS, sourceContentId: 'owner' });
  const fakeRounds = Array.from({ length: 20 }, (_, i) => ({
    index: i + 1, attacker: 'p1', target: 'p2',
    utterance: { text: '占位一句足够长的话，用来把预算垫高', synthetic: true },
    received: { fragments: [], completeness: 0 },
  }));
  const tightRound = await tightEngine.runRound({ ...tightDebate, rounds: fakeRounds }, 21);
  assert.equal(blockedAttempts, 1, '预算紧张且不是埋雷轮时不该重打');
  assert.equal(tightRound.retries, undefined, '没重试就不该记重试账');
});

test('兜底句里只有「原帖弹药」那半截可被下一轮切取，句壳前缀不切', async () => {
  const engine = createDebateEngine({ llm: null });
  const debate = engine.createDebate({ posts: RICH_POSTS, sourceContentId: 'owner' });
  const first = await engine.runRound(debate, 1, { fastStamps: true });
  assert.equal(first.utterance.synthetic, true, '没有模型时这条路一定走兜底句');
  assert.ok(first.utterance.cuttable, '兜底句要把弹药那半截标成可切');
  assert.ok(!first.utterance.cuttable.includes('之前先看现实'), '句壳前缀不许出现在可切内容里');
  const second = await engine.runRound({ ...debate, rounds: [first] }, 2, { fastStamps: true });
  assert.equal(second.received.from, 'utterance', '第二轮的碎片应该来自兜底句里那截弹药');
  for (const fragment of second.received.fragments) {
    assert.ok(first.utterance.cuttable.includes(fragment), `碎片必须来自可切弹药：${fragment}`);
  }
  // 那截弹药必须是这位答主原帖里的真子串
  const postTexts = (debate.corpus || []).map((row) => String(row.text || ''));
  for (const persona of debate.personas) postTexts.push(String(persona.source?.postText || persona.source?.summary || ''));
  assert.ok(postTexts.some((t) => t.includes(first.utterance.cuttable)), '可切弹药也必须是原帖真子串');
});

test('提示词不再用「漏给你的半句」，这句话出现也会被剥掉/作废', async () => {
  const { buildLlmPrompt } = await import('../debate.js');
  const prompt = buildLlmPrompt(
    { quotes: [{ text: '我反对冲动裸辞' }], neverYield: '不该冲动', camp: '反对', headline: '不该冲动裸辞' },
    { fragments: ['实在受不了再裸辞'] },
    null,
    { stage: 'fragments', hook: '裸辞' },
  );
  assert.ok(!prompt.includes('漏给你的半句'), '提示词里不许再出现这句（模型会念进台词）');
  assert.ok(prompt.includes('对方刚才漏出来的词'), '换成口语说法');

  // 模型把这句话念进台词：要么被剥掉，要么整句作废走兜底（总之不许上墙）
  const parsed = parseDebaterAnswer(JSON.stringify({ say: '漏给你的半句是：实在受不了再裸辞，可这不能当借口' }));
  assert.ok(!parsed.say.includes('漏给你的半句'), `没剥干净：${parsed.say}`);
  const engine = createDebateEngine({ llm: async () => JSON.stringify({ say: '你漏给我的那半句：先减工作量，可这解决不了根上的问题' }) });
  const debate = engine.createDebate({ posts: RICH_POSTS, sourceContentId: 'owner' });
  const round = await engine.runRound(debate, 1);
  assert.ok(!String(round.utterance.text).includes('漏给我的那半句'), `模型把提示词念出来了：${round.utterance.text}`);
});
