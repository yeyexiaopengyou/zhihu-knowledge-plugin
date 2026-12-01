// 主持人抛新弹药 / 阵营成员抽屉数据 / 收藏记录带比分 —— 三件事的契约测试
import test from "node:test";
import assert from "node:assert/strict";
import { createDebateEngine } from "../debate.js";
import { buildDigest } from "../digest.js";
import { scoreClaimReadability, pickReadableClaim, parseUserStance, buildUserStancePrompt } from "../stance-extract.js";

const QUESTION = "手里有 50 万，要不要辞职去开店？";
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

// 2 支持 + 2 反对 + 1 个和稀泥（进观众席，正好当主持人的新弹药）
const POSTS = [
  post("owner", "我辞了职才开的店，前四个月几乎没有周末。50 万花到还剩 11 万时才第一次月账打平。", 400),
  post("s1", "我觉得应该开店，位置空着就是在等人，租金现在还能谈，越等越贵。", 320),
  post("s2", "开小店是值得的，我表姐在巷口开店旺季一天流水八千，位置对了比什么都强。", 120),
  post("o1", "别急着辞职，先把摊位摆起来测一个月客流，再决定签不签铺子。", 280),
  post("o2", "没必要开店，淡季四个月房租照付，很多人撑不到第二年。", 80),
  post("m1", "因人而异吧，每个人情况不一样，家里条件、现金流都能改变答案，没有标准答案。", 60),
];

const engine = createDebateEngine({ llm: null });

async function playRounds(debate, total) {
  let state = debate;
  for (let i = 1; i <= total; i += 1) {
    const round = await engine.runRound(state, i, { fastStamps: true });
    state = { ...state, rounds: [...state.rounds, round] };
  }
  return state;
}

test("阵营成员卡：每派带完整名单（含没上场的人），供抽屉和主持人取料", () => {
  const debate = engine.createDebate({ posts: POSTS, sourceContentId: "owner" });
  const camps = debate.stance.camps;
  assert.ok(camps.length >= 2);
  for (const camp of camps) {
    assert.ok(Array.isArray(camp.members), "每个阵营都要有 members");
    assert.equal(camp.members.length, camp.memberIds.length, "members 与 memberIds 对齐");
    for (const member of camp.members) {
      assert.ok(member.contentId, "成员要能回到原帖");
      assert.ok(member.text && member.text.length >= 4, "成员要有一句自己的原话");
      assert.ok(member.url, "成员要带原帖链接");
    }
  }
});

test("主持人抛新弹药：只在第 5/9/13 轮出现，内容来自观众席且不重复", async () => {
  const debate = engine.createDebate({ posts: POSTS, sourceContentId: "owner" });
  assert.ok((debate.stance.sidelines || []).length > 0, "这份 fixture 里应该有人进观众席");
  const state = await playRounds(debate, 13);
  const withModerator = state.rounds.filter((round) => round.moderator);
  assert.deepEqual(withModerator.map((round) => round.index), [5, 9, 13], "只在 5/9/13 抛");
  for (const round of withModerator) {
    assert.match(round.moderator.text, /还有一条没人接/u);
    assert.ok(!/谁认|我认/u.test(round.moderator.text), "主持人措辞不许出现接话腔");
    assert.ok(round.moderator.url, "要能点回去看那条原话");
  }
  // 同一句不重复抛（观众席有多少条就轮着用）
  const used = withModerator.map((round) => round.moderator.contentId);
  assert.equal(new Set(used).size, Math.min(used.length, (state.stance.sidelines || []).length));
});

test("主持人不会抢「回答用户」那一轮", async () => {
  const debate = engine.createDebate({ posts: POSTS, sourceContentId: "owner" });
  let state = await playRounds(debate, 4);
  const turn = await engine.runUserTurn(state, {
    text: "我只有 50 万，最坏能亏多长时间？", replyTo: state.personas[0].personaId, index: 5,
  });
  // 只把「用户那句」塞进历史（模拟 AI 没答上来的情况）：下一轮必须先回答用户
  state = { ...state, rounds: [...state.rounds, turn.userRound] };
  const round = await engine.runRound(state, 5, { fastStamps: true });
  assert.equal(round.replyToUser, true, "这一轮的任务是回答用户");
  assert.equal(round.moderator, undefined, "不许同时抛弹药抢戏");
});

test("收藏记录（digest）带上终局比分", () => {
  const debate = engine.createDebate({ posts: POSTS, sourceContentId: "owner" });
  const finished = {
    ...debate,
    hp: { c1: 0, c2: 100 },
    hpMax: 100,
    hpOut: ["c1"],
    hpWinner: "c2",
    rounds: [{
      index: 1, attacker: "p1", target: "p2",
      utterance: { text: "这条街两个铺面都空着，现在谈租金最划算。" },
      stamps: [{ fallacy: "稻草人", evidenceText: "现在谈租金" }],
      received: { fragments: ["先摆摊"] },
    }],
  };
  const digest = buildDigest(finished);
  assert.ok(digest.score, "digest 要有 score");
  assert.equal(digest.score.winner, "c2");
  assert.deepEqual(digest.score.out, ["c1"]);
  assert.deepEqual(digest.score.hp, { c1: 0, c2: 100 });
  assert.equal(digest.score.camps.length, debate.stance.camps.length);
  assert.ok(digest.score.camps.every((camp) => camp.label && camp.size >= 1));
});

// ---------- 开局 1 次调用：让模型给每派起口号 ----------
test("refineCamps：逐篇抽观点后重建阵营（主张 + 理由 + 条件，每人一条）", async () => {
  // 新契约：读每篇正文 → 模型吐 {stances:[{i,side,claim,why,cond}], rebuttals:[…]}
  // → 代码按方向归并成 2–4 派；每张人卡写他自己那条主张（不再是整派一个口号）。
  const llm = async ({ system, user }) => {
    if (String(system).includes("格式化工具") && String(user).includes("主问题")) {
      return JSON.stringify({
        stances: [
          { i: 1, side: "支持", claim: "该开店，位置空着就是在等人", why: "租金只会越来越贵", cond: "" },
          { i: 2, side: "反对", claim: "别开店，淡季房租照付撑不住", why: "很多人撑不到第二年", cond: "" },
          { i: 3, side: "有条件", claim: "先摆摊测一个月客流再决定", why: "用最小成本试错", cond: "手里得留着备用金" }
        ],
        rebuttals: ["位置好坏靠经营，不是靠抢铺子，先算清淡季怎么活", "你说的客流是旺季的，四个月淡季房租你打算怎么付？"]
      });
    }
    return JSON.stringify({ say: "我觉得应该先考个证再说。" });
  };
  const engine = createDebateEngine({ llm });
  const debate = engine.createDebate({ posts: POSTS, sourceContentId: "owner" });
  assert.ok(Array.isArray(debate.corpus) && debate.corpus.length >= 2, "开局要带上抽取语料");
  await engine.refineCamps(debate);
  assert.equal(debate.stance.refined, true);
  assert.equal(debate.stance.refinedBy, "extract");
  // 阵营由模型抽出来的观点归并而成（2–4 派）
  assert.ok(debate.stance.camps.length >= 2, "至少要两派");
  const claims = debate.stance.camps.map((camp) => camp.headline);
  assert.ok(claims.some((claim) => claim.includes("开门") || claim.includes("开店")), "主张要来自模型抽取：" + claims.join(" / "));
  // 每派一个发言人，卡面写他自己的主张
  assert.equal(debate.personas.length, debate.stance.camps.length, "一人一派");
  debate.personas.forEach((persona, index) => {
    assert.equal(persona.campId, debate.stance.camps[index].campId);
    assert.ok(persona.claim && persona.claim.length >= 6, "人卡要有自己的主张：" + persona.personaId);
    assert.equal(persona.headline, persona.claim);
  });
  // 理由/条件要能落到卡面
  const withWhy = debate.stance.camps.filter((camp) => camp.why);
  assert.ok(withWhy.length >= 1, "至少要有一派带理由");
  // 参考反驳（给用户下场用）不能预填，但要有两条
  assert.equal(debate.stance.rebuttals.length, 2, "要产出两条贴题的反驳建议");
  // 血条按新派重开，轮次排期重建
  assert.deepEqual(Object.keys(debate.hp).sort(), debate.stance.camps.map((camp) => camp.campId).sort());
  assert.equal(debate.roundTotal, debate.roundPlan.length);
  assert.ok(debate.stance.refineRaw.includes("开店"), "模型原始回包要留在 stance 上便于排查");
});

test("refineCamps：抽取结果不合格（跑题/只有名词/悬空指代）就不动阵营，保留规则标签", async () => {
  const llm = async () => JSON.stringify({
    stances: [
      { i: 1, side: "支持", claim: "这件事", why: "", cond: "" },
      { i: 2, side: "反对", claim: "因为它本来就是这样的", why: "", cond: "" }
    ],
    rebuttals: []
  });
  const engine = createDebateEngine({ llm });
  const debate = engine.createDebate({ posts: POSTS, sourceContentId: "owner" });
  const before = debate.stance.camps.map((camp) => camp.label).join("|");
  await engine.refineCamps(debate);
  assert.notEqual(debate.stance.refined, true, "不合格的抽取不能生效");
  assert.equal(debate.stance.camps.map((camp) => camp.label).join("|"), before, "阵营名不能被垃圾覆盖");
  assert.equal(debate.stance.refineError, "camps<2", "要记下失败原因便于排查");
});

test("refineCamps：模型乱答（口号带数字/是提问/太短）就保留规则标签", async () => {
  const llm = async () => JSON.stringify({
    camps: [
      { i: 1, label: "50万够不够", claim: "看看" },
      { i: 2, label: "算不算另一种", claim: "" },
    ],
  });
  const engine = createDebateEngine({ llm });
  const debate = engine.createDebate({ posts: POSTS, sourceContentId: "owner" });
  const labels = debate.stance.camps.map((c) => c.label).join("|");
  const out = await engine.refineCamps(debate);
  assert.equal(out.stance.refined, undefined, "不合格的回答不能生效");
  assert.equal(out.stance.camps.map((c) => c.label).join("|"), labels);
});

test("refineCamps：没有模型时原样返回，不抛错", async () => {
  const engine = createDebateEngine({ llm: null });
  const debate = engine.createDebate({ posts: POSTS, sourceContentId: "owner" });
  const out = await engine.refineCamps(debate);
  assert.equal(out, debate);
});


// ---------- 强行开战：用户当孤胆反方，1 挑 N ----------
test("startChallenge：用户那句成为场上一席，共识派轮番回它", () => {
  const engine = createDebateEngine({ llm: null });
  const debate = engine.createDebate({ posts: POSTS, sourceContentId: "owner" });
  // 先把它做成「吵不起来」的样子（真实链路里这时的 stance.ok 是 false）
  debate.stance = { ...debate.stance, ok: false, camps: [], fuse: { codes: ["one_sided"], messages: ["88% 的回答站在同一边。"] } };
  const claim = "我有独家低成本货源，房租还能谈到七折。";
  const out = engine.startChallenge(debate, claim);
  assert.equal(out.stance.ok, true, "开战后必须是能打的局面");
  assert.equal(out.stance.mode, "challenge");
  assert.equal(out.stance.camps.length, 2, "两派：共识派 + 你");
  assert.equal(out.stance.camps[1].campId, "you");
  assert.equal(out.stance.camps[1].memberIds[0], "challenger");
  assert.equal(out.stance.camps[1].members[0].text, claim, "你这句话原样上场，不改写");
  assert.equal(out.challengerClaim, claim);
  const challenger = out.personas.find((p) => p.personaId === "challenger");
  assert.ok(challenger, "场上必须有 challenger 这一席");
  assert.equal(challenger.campId, "you");
  assert.equal(challenger.belief, claim);
  assert.ok(Array.isArray(challenger.quotes) && challenger.quotes[0].text === claim, "接口要求 quotes 结构");
  // 排期：只让 AI 打你，绝不出现「你」自己发言的轮次
  assert.ok(out.roundPlan.length > 0, "要有排期，否则前端点下一轮会乱");
  assert.ok(out.roundPlan.every((step) => step.target === "challenger"), "每一轮都该打在你这席上");
  assert.ok(out.roundPlan.every((step) => step.attacker !== "challenger"), "不能替用户说话");
  assert.deepEqual(Object.keys(out.hp).sort(), ["consensus", "you"], "血条两条：共识派 + 你");
});

test("startChallenge：空话/太短直接拒绝，不静默开一场空战", () => {
  const engine = createDebateEngine({ llm: null });
  const debate = engine.createDebate({ posts: POSTS, sourceContentId: "owner" });
  assert.throws(() => engine.startChallenge(debate, ""), /至少/);
  assert.throws(() => engine.startChallenge(debate, "嗯"), /至少/);
  assert.throws(() => engine.startChallenge(debate, "x".repeat(130)), /120/);
});


// ---------- 用户立场：从问卷推算，并按立场并入同派 ----------
test("suggestUserStance：按问卷推出「他自己的主张」（要求理由与条件）", async () => {
  const llm = async ({ system, user }) => {
    if (String(system).includes("格式化工具") && String(user).includes("情景问卷")) {
      return JSON.stringify({
        claim: "我会先在现有岗位攒够启动资金再辞职创业",
        why: "问卷里我最怕现金流断",
        cond: "手里留足一年生活费",
      });
    }
    return JSON.stringify({ say: "x" });
  };
  const engine = createDebateEngine({ llm });
  const debate = engine.createDebate({ posts: POSTS, sourceContentId: "owner" });
  const result = await engine.suggestUserStance(debate, {
    summary: "围绕这次选择，你最不希望妥协的是什么：不占用太多时间精力",
    customAngles: ["家里有小孩要照顾"],
  });
  assert.equal(result.ok, true);
  assert.equal(result.from, "model");
  assert.ok(result.stance.claim.includes("启动资金"), "主张要来自模型：" + result.stance.claim);
  assert.ok(result.stance.why, "要带理由");
  assert.ok(result.stance.cond, "要带条件");
});

test("suggestUserStance：模型不可用或总结不出来时返回 ok:false，绝不把问卷选项硬拼成观点", async () => {
  // 用户拍板：问卷信息不够旗帜鲜明时，不能直接把答案当观点，必须由模型总结；
  // 总结不了就让前端退回「自己写一句 / 挑个角度」。
  const engine = createDebateEngine({ llm: null });
  const debate = engine.createDebate({ posts: POSTS, sourceContentId: "owner" });
  const noModel = await engine.suggestUserStance(debate, {
    summary: "围绕这次选择，你最不希望妥协的是什么：不占用太多时间精力",
  });
  assert.equal(noModel.ok, false, "没有模型时不许硬拼");
  assert.equal(noModel.reason, "llm_off");

  const chatty = createDebateEngine({
    llm: async () => JSON.stringify({ claim: "看不出来", why: "", cond: "" }),
  });
  const tooShort = await chatty.suggestUserStance(debate, { summary: "预算：每月 3000 元" });
  assert.equal(tooShort.ok, false, "主张不成立时也不许硬上");

  const empty = await engine.suggestUserStance(debate, {});
  assert.equal(empty.reason, "no_profile", "没有问卷就直接说不");
});

test("startChallenge：用户始终独立成席（不给他划阵营），各派轮番打他", () => {
  const engine = createDebateEngine({ llm: null });
  const debate = engine.createDebate({ posts: POSTS, sourceContentId: "owner" });
  debate.stance.camps[0].headline = "该开店，位置空着就是在等人";
  debate.stance.camps[0].label = "该开店，位置空着就是在等人";
  debate.personas[0].campId = debate.stance.camps[0].campId;
  const out = engine.startChallenge(debate, {
    claim: "该开店，位置空着就是在等人，越等越贵",
    why: "租金只会涨",
    cond: "现金流能撑半年",
  });
  // 即使用户的话和第一派很像，也不并进去：并错派比不并派更糟（用户拍板）
  assert.equal(out.challengerCampId, "you");
  const challenger = out.personas.find((p) => p.personaId === "challenger");
  assert.equal(challenger.campId, "you");
  assert.equal(challenger.camp, "你（自己的立场）");
  assert.equal(challenger.why, "租金只会涨");
  assert.equal(challenger.cond, "现金流能撑半年");
  // 原来的几派原样保留，你的这一席是新增的
  const userCamp = out.stance.camps.find((camp) => camp.campId === "you");
  assert.ok(userCamp, "要有你自己那一席");
  assert.equal(userCamp.claim, undefined);
  assert.equal(userCamp.headline, "该开店，位置空着就是在等人，越等越贵");
  // 每一轮都打在你这席上，没有任何「自己人打自己人」
  assert.ok(out.roundPlan.every((step) => step.target === "challenger"));
});


// ---------- 用户立场的可读性：绕口 / 塞满细节的句子一律不要 ----------
test("可读性：绕口的双重否定、塞家底的句子判为不可读", () => {
  const bad1 = scoreClaimReadability("不认可以等AI取代程序员，该先保住现金流并验证稳定顾客，家里有小孩。");
  assert.equal(bad1.readable, false, "绕口 + 太长 + 塞细节，应该判不可读");
  assert.ok(bad1.problems.length >= 2);
  const bad2 = scoreClaimReadability("有小孩且现金流不能断时，不该辞职进大厂，应考公务员");
  assert.equal(bad2.readable, false, "家庭细节塞进主张，应该判不可读");
  const bad3 = scoreClaimReadability("取决于能否找到稳定顾客");
  assert.equal(bad3.readable, false, "「取决于能否」这种绕口写法应该判不可读");
  const good = scoreClaimReadability("先保住现在的工作，别急着赌AI换赛道");
  assert.equal(good.readable, true, "人话应该通过：" + JSON.stringify(good.problems));
});

test("可读性：多个候选里挑最好读的那句；全不可读就返回 null", () => {
  const picked = pickReadableClaim([
    "不认可以等AI取代程序员，该先保住现金流并验证稳定顾客，家里有小孩。",
    "AI近几年还取代不了程序员，先别急着转行",
  ]);
  assert.equal(picked, "AI近几年还取代不了程序员，先别急着转行");
  assert.equal(pickReadableClaim(["取决于能否找到稳定顾客", "视情况而定"]), null);
  // 模型给两个候选时，解析层自动挑可读的那句
  const parsed = parseUserStance(JSON.stringify({
    claims: ["不认可以等AI取代程序员，家里有小孩", "先保住现在的工作，别急着赌AI换赛道"],
    why: "现金流断不得", cond: "收入稳定再谈",
  }));
  assert.equal(parsed.claim, "先保住现在的工作，别急着赌AI换赛道");
  assert.equal(parsed.claims.length, 2);
});


// ---------- 立场必须从「问卷勾选的维度」推出来 ----------
test("用户立场 prompt：必须逐条带上「问什么 + 他选了什么」，并要求产出角度", () => {
  const prompt = buildUserStancePrompt("AI 会不会取代程序员", {
    topic: "35岁转行",
    answers: [
      { question: "你最不希望妥协的是什么", options: ["现金流不能断", "不占用太多业余时间"] },
      { question: "更希望先解决哪个疑问", options: ["能不能边工作边试"] },
    ],
    customAngles: ["家里有小孩"],
  });
  assert.ok(prompt.includes("现金流不能断"), "要带上他勾的选项原文");
  assert.ok(prompt.includes("能不能边工作边试"), "两道题都要带上");
  assert.ok(prompt.includes("angle"), "要模型给出角度");
  assert.ok(prompt.includes("必须能看出"), "要说明立场得从这些维度推出来");
  assert.ok(!prompt.includes("只依据上面这些情况推断，不许编造"), "旧版泛泛的措辞应该被替换");
});

test("用户立场解析：带 angle，并且从多个候选里挑好读的那句", () => {
  const parsed = parseUserStance(JSON.stringify({
    angle: "先保现金流",
    claims: ["不认可以等AI取代程序员，家里有小孩", "先边上班边看，别急着转行"],
    why: "家里开销大", cond: "业余时间先试",
  }));
  assert.equal(parsed.angle, "先保现金流");
  assert.equal(parsed.claim, "先边上班边看，别急着转行");
  assert.equal(parsed.cond, "业余时间先试");
  // 全不可读 → claim 为 null，交给用户自己写
  const bad = parseUserStance(JSON.stringify({ angle: "不确定", claims: ["取决于能否找到稳定顾客"], why: "", cond: "" }));
  assert.equal(bad.claim, null);
});
