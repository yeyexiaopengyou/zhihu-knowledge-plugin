// 阶段 2 接线自测（v1.2 版）：一张卡 = 一个真人 = 一篇真实帖；同派结盟、只跨派开打。
// 用户的定义（原话）：四个人都会互相说话；谁说话都是自己的原话，不存在「弹药库」；
// 甲丙同派、乙丁同派时，甲攻击乙，乙可以反击，同派的丁也可以在自己的那一对里接着上。
// 刻意独立成文件：旧的 213 条断言一条都不改，这里只加新的契约。
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createDebateEngine, buildRoundSchedule } from "../debate.js";

const QUESTION = "考研还是直接工作？";
function post(contentId, summary, votes = 0) {
  return {
    contentId,
    title: QUESTION,
    summary,
    url: `https://www.zhihu.com/question/1/answer/${contentId}`,
    authorName: `${contentId}答主`,
    tags: [],
    voteUpCount: votes,
  };
}

// 势均：2 支持 + 2 反对（甲丙同派、乙丁同派）
const TWO_BY_TWO = [
  post("owner", "我考研上岸了，现在在准备考公。考研这两年给我最大的变化是心态，别指望它一步到位。", 400),
  post("s1", "我觉得应该先考研，学历是门槛，很多岗位连门都不让你进。读研三年出来，起点完全不一样。", 320),
  post("s2", "考研值得，尤其本科一般的话，读研是改命的机会，别被「工作几年更有经验」骗了。", 120),
  post("o1", "别急着考研，先工作两年更划算。攒经验攒钱，还能看清自己到底想干嘛，很多人考完研还是迷茫。", 280),
  post("o2", "没必要考研，现在很多岗位看作品不看学历，读研三年出来同学都已经带项目了。", 80),
];

// 三打一：3 支持 + 1 反对（用户明确说这种不该开打）
const THREE_ON_ONE = [
  TWO_BY_TWO[0], TWO_BY_TWO[1], TWO_BY_TWO[2],
  post("s3", "必须先考研，不然连简历筛选都过不了，本科生的机会越来越少。", 60),
  TWO_BY_TWO[3],
];

// 三国局：2 支持 + 2 反对 + 1 个方案派
const THREE_CAMPS = [
  ...TWO_BY_TWO,
  post("p1", "看情况，如果家里条件一般，可以先工作两年再考，边干边考也行，至少不脱节。", 150),
];

const engine = createDebateEngine({ llm: null });

test("四个人四张卡两派：卡数=人数，同派两人分开站，不合并成一张", () => {
  const debate = engine.createDebate({ posts: TWO_BY_TWO, sourceContentId: "owner" });
  assert.equal(debate.stance.ok, true);
  assert.equal(debate.stance.camps.length, 2, "两派");
  assert.equal(debate.personas.length, 4, "四个真人就四张卡");
  // 交错上场：p1/p3 同派，p2/p4 同派 —— 第 1 轮就是跨派开火
  assert.equal(debate.personas[0].campId, debate.personas[2].campId);
  assert.equal(debate.personas[1].campId, debate.personas[3].campId);
  assert.notEqual(debate.personas[0].campId, debate.personas[1].campId);
  assert.deepEqual(
    new Set(debate.personas.map((p) => p.source.contentId)).size, 4,
    "四个人必须是四篇不同的真实帖",
  );
});

test("每张卡只说自己的原话：主张与引用都出自本人那篇帖", () => {
  const debate = engine.createDebate({ posts: TWO_BY_TWO, sourceContentId: "owner" });
  for (const persona of debate.personas) {
    const own = persona.source.summary;
    assert.ok(own.includes(persona.headline), `主张不是本人原话：${persona.headline}`);
    for (const quote of persona.quotes) assert.ok(own.includes(quote.text), `引用不是本人原话：${quote.text}`);
    assert.equal(persona.keyArguments, undefined, "不许再有「弹药库」");
  }
});

test("同派不互打：排期里不存在同一派的两个人对轰", () => {
  const debate = engine.createDebate({ posts: TWO_BY_TWO, sourceContentId: "owner" });
  const byId = new Map(debate.personas.map((p) => [p.personaId, p]));
  assert.equal(debate.roundPlan.length, 16, "一局固定 16 轮");
  for (const slot of debate.roundPlan) {
    assert.notEqual(
      byId.get(slot.attacker).campId,
      byId.get(slot.target).campId,
      `同派互打：${slot.attacker}→${slot.target}`,
    );
  }
});

test("16 轮把跨派对手都打透：每人都会跟对面每个人来复，还带加时", () => {
  const debate = engine.createDebate({ posts: TWO_BY_TWO, sourceContentId: "owner" });
  const byId = new Map(debate.personas.map((p) => [p.personaId, p]));
  // 甲(p1) 的对手：乙(p2)、丁(p4)，各来复一次（攻击两次）
  const p1Targets = debate.roundPlan.filter((s) => s.attacker === "p1").map((s) => s.target);
  assert.deepEqual([...new Set(p1Targets)].sort(), ["p2", "p4"]);
  assert.ok(p1Targets.length >= 4, `16 轮里甲至少要打 4 次，实际 ${p1Targets.length}`);
  // 每一对都成对出现：先打再还手
  const pairs = new Set(debate.roundPlan.map((s) => s.pair));
  for (const slot of debate.roundPlan) {
    assert.ok(pairs.has(slot.pair.split("-").reverse().join("-")), `缺了还手那一轮：${slot.pair}`);
  }
  // 加时轮（pass≥2）存在，且不是从头再来一遍同一招
  assert.ok(debate.roundPlan.some((s) => s.pass >= 2), "16 轮需要加时，应该有 pass≥2 的轮次");
  for (const slot of debate.roundPlan) assert.ok(byId.has(slot.attacker) && byId.has(slot.target));
});

test("盟友同一轮插话：甲打乙的当口，乙的同派丁立刻顶一句", async () => {
  const debate = engine.createDebate({ posts: TWO_BY_TWO, sourceContentId: "owner" });
  const first = await engine.runRound(debate, 1, { fastStamps: true });
  const byId = new Map(debate.personas.map((p) => [p.personaId, p]));
  assert.equal(first.attacker, "p1");
  assert.equal(first.target, "p2");
  assert.ok(Array.isArray(first.extras) && first.extras.length === 1, "第 1 轮就该有盟友插话");
  const ally = first.extras[0];
  assert.equal(ally.ally, true);
  assert.equal(ally.target, "p1", "盟友回击的是刚才那个攻击者");
  assert.equal(byId.get(ally.attacker).campId, byId.get("p2").campId, "插话的必须是挨打那派的盟友");
  assert.notEqual(ally.attacker, "p2", "盟友不是挨打的人本人");
  assert.ok(String(ally.utterance.text || "").length > 0);
});

test("盟友插话有额度上限：一局最多 4 次，不会把模型额度打穿", async () => {
  let debate = engine.createDebate({ posts: TWO_BY_TWO, sourceContentId: "owner" });
  let extras = 0;
  for (let i = 1; i <= 16; i += 1) {
    const round = await engine.runRound(debate, i, { fastStamps: true });
    debate = { ...debate, rounds: [...debate.rounds, round] };
    extras += Array.isArray(round.extras) ? round.extras.length : 0;
  }
  assert.equal(debate.rounds.length, 16);
  assert.ok(extras >= 1, "至少插过一次");
  assert.ok(extras <= 4, `盟友插话最多 4 次，实际 ${extras}`);
});

test("四人四派没有盟友：1:1:1:1 的场子上不会硬塞插话", async () => {
  const posts = [
    TWO_BY_TWO[0],
    post("s1", "我觉得应该先考研，学历是门槛，很多岗位连门都不让你进。读研三年出来，起点完全不一样。", 320),
    post("o1", "别急着考研，先工作两年更划算。攒经验攒钱，还能看清自己到底想干嘛，很多人考完研还是迷茫。", 280),
    post("p1", "看情况，如果家里条件一般，可以先工作两年再考，边干边考也行，至少不脱节。", 150),
    post("p2", "边工作边考研也行，脱产风险太大，在职二战更稳，至少有收入垫底。", 90),
  ];
  const debate = engine.createDebate({ posts, sourceContentId: "owner" });
  assert.equal(debate.personas.length, 4);
  assert.equal(new Set(debate.personas.map((p) => p.campId)).size, 4, "四派各一人");
  const first = await engine.runRound(debate, 1, { fastStamps: true });
  assert.equal(first.extras, undefined, "没有盟友就不插话");
});

test("三国局：三派四张卡，第三派也有人上场，轮次按跨派对算", () => {
  const debate = engine.createDebate({ posts: THREE_CAMPS, sourceContentId: "owner" });
  assert.equal(debate.stance.camps.length, 3);
  assert.equal(debate.personas.length, 4, "最多 4 张人卡");
  const campIds = new Set(debate.personas.map((p) => p.campId));
  assert.equal(campIds.size, 3, "三派都要有人在场");
  assert.equal(debate.roundPlan.length, 16, "一局固定 16 轮（跨派对 5 对不够就加时）");
  assert.equal(debate.roundTotal, 16);
});

test("三打一不开打：3 支持 + 1 反对按「围观」熔断，并说明原因", () => {
  const debate = engine.createDebate({ posts: THREE_ON_ONE, sourceContentId: "owner" });
  assert.equal(debate.stance.ok, false);
  assert.ok(debate.stance.fuse.codes.includes("lopsided"), `实际：${debate.stance.fuse.codes.join(",")}`);
  assert.match(debate.stance.fuse.messages.join(" "), /围观/u);
  assert.equal(debate.stance.mode, "legacy", "降级路径要标出来，前端据此走散场卡");
  assert.ok(debate.personas.length >= 2, "降级也得出得了卡，不能把界面搞崩");
});

test("帖主不入营：personas 里没有 owner，命题卡单独带帖主站位", () => {
  const debate = engine.createDebate({ posts: THREE_CAMPS, sourceContentId: "owner" });
  assert.equal(debate.personas.some((p) => p.personaId === "owner"), false);
  assert.equal(debate.owner.personaId, "owner");
  assert.equal(debate.stance.proposition.question, "考研还是直接工作");
  assert.ok(debate.stance.proposition.ownerStance);
});

test("一边倒的真实样本：拿不到排期就退回老配对，同时带出 fuse（不崩、不硬演）", () => {
  const sample = JSON.parse(readFileSync(new URL("../../data/sample-posts.json", import.meta.url), "utf8"));
  const debate = engine.createDebate({
    posts: sample.posts, sourceContentId: sample.posts[0].contentId, maxGroups: 4,
  });
  assert.equal(debate.stance.ok, false);
  assert.equal(debate.stance.mode, "legacy");
  assert.equal(debate.roundPlan.length, 0, "不开打就没有混战排期");
  assert.ok(debate.personas.length >= 2);
  for (const persona of debate.personas) {
    assert.ok(!/^(不必|应该)(我|你|他|她|它|这|那)/u.test(persona.headline), `降级病句：${persona.headline}`);
  }
});

test("stance 出给前端时不含正文全文、不含弹药库", () => {
  const debate = engine.createDebate({ posts: THREE_CAMPS, sourceContentId: "owner" });
  const json = JSON.stringify(debate.stance);
  assert.equal(json.includes('"raw"'), false);
  assert.equal(json.includes("keyArguments"), false);
  assert.ok(json.length < 4000, `stance 体积过大：${json.length}`);
});

test("每轮真的按排期走：R1、R2 与 roundPlan 一致", async () => {
  const debate = engine.createDebate({ posts: TWO_BY_TWO, sourceContentId: "owner" });
  const first = await engine.runRound(debate, 1, { fastStamps: true });
  const second = await engine.runRound({ ...debate, rounds: [first] }, 2, { fastStamps: true });
  assert.equal(first.attacker, debate.roundPlan[0].attacker);
  assert.equal(first.target, debate.roundPlan[0].target);
  assert.equal(second.attacker, debate.roundPlan[1].attacker);
  assert.equal(second.target, debate.roundPlan[1].target);
  assert.equal(second.target, first.attacker, "第 2 轮必须是第 1 轮被打的人还手");
});

test("buildRoundSchedule 对没有阵营信息的旧数据返回空（保持老配对规矩）", () => {
  assert.deepEqual(buildRoundSchedule([]), []);
  assert.deepEqual(buildRoundSchedule([{ personaId: "p1" }, { personaId: "p2" }]), []);
});
