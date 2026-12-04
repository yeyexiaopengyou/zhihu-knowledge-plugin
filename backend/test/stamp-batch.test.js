// 批量盖章 + 模板兜底的自测（拍板方案：每 4 轮打包审一次，一局裁判只调 4 次）。
import test from "node:test";
import assert from "node:assert/strict";
import { createDebateEngine, stampsModeFromEnv } from "../debate.js";
import { buildFallacyBatchSystem, parseFallacyBatchAnswer, parseDebaterAnswer, detectFallacies } from "../fallacies.js";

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

// 势均 2:2：四个人四张卡、两个阵营（这样盟友插话也会发生）
const POSTS = [
  post("owner", "我考研上岸了，现在在准备考公。考研这两年给我最大的变化是心态，别指望它一步到位。", 400),
  post("s1", "我觉得应该先考研，学历是门槛，很多岗位连门都不让你进。读研三年出来，起点完全不一样。", 320),
  post("s2", "考研值得，尤其本科一般的话，读研是改命的机会，别被「工作几年更有经验」骗了。", 120),
  post("o1", "别急着考研，先工作两年更划算。攒经验攒钱，还能看清自己到底想干嘛，很多人考完研还是迷茫。", 280),
  post("o2", "没必要考研，现在很多岗位看作品不看学历，读研三年出来同学都已经带项目了。", 80),
];

// 一个「会答对」的假模型：辩手返回 JSON 发言，裁判返回批量结果（证据取各自发言的前 6 字）
function makeLlm(counter) {
  return async ({ system, user }) => {
    if (String(system).includes("逻辑裁判")) {
      const rows = [...String(user).matchAll(/【(\d+)】发言：([^\n]+)/gu)]
        .map((m) => ({ i: Number(m[1]), text: m[2] }));
      return JSON.stringify({
        results: rows.map((row) => ({
          i: row.i,
          fallacy: "以偏概全",
          evidence: row.text.slice(0, 6),
          why: "只拿一个例子就推成所有人的规律",
        })),
      });
    }
    counter.calls += 1;
    return JSON.stringify({ say: `这说法我不认，${String(user).slice(0, 6)}。` });
  };
}

async function playRounds(engine, debate, total) {
  let state = debate;
  for (let i = 1; i <= total; i += 1) {
    const round = await engine.runRound(state, i);
    state = { ...state, rounds: [...state.rounds, round] };
  }
  return state;
}

test("每 4 轮打包审一次：第 1–3 轮先排队，第 4 轮把这一批的章一起补回来", async () => {
  const counter = { calls: 0 };
  const engine = createDebateEngine({ llm: makeLlm(counter) });
  const debate = engine.createDebate({ posts: POSTS, sourceContentId: "owner" });
  const r1 = await engine.runRound(debate, 1);
  const r2 = await engine.runRound({ ...debate, rounds: [r1] }, 2);
  const r3 = await engine.runRound({ ...debate, rounds: [r1, r2] }, 3);
  assert.equal(r1.stampsBy, "queued");
  assert.equal(r3.stampsBy, "queued");
  assert.deepEqual(r3.stamps, []);

  const r4 = await engine.runRound({ ...debate, rounds: [r1, r2, r3] }, 4);
  assert.equal(r4.stampsBy, "model_batch");
  assert.ok(r4.stamps.length > 0, "第 4 轮自己也要有章");
  assert.ok(Array.isArray(r4.retroStamps) && r4.retroStamps.length === 3, "前 3 轮的章要补回来");
  for (const retro of r4.retroStamps) {
    assert.ok(retro.index >= 1 && retro.index <= 3);
    assert.ok(Array.isArray(retro.stamps) && retro.stamps.length > 0);
    assert.ok(retro.attacker, "补章要知道盖在谁的窗口上");
  }
});

test("一局 4 轮只花 1 次裁判调用（不再每轮 2 次）", async () => {
  const counter = { calls: 0 };
  const engine = createDebateEngine({ llm: makeLlm(counter) });
  const debate = engine.createDebate({ posts: POSTS, sourceContentId: "owner" });
  counter.calls = 0;
  const state = await playRounds(engine, debate, 4);
  // 4 次主发言 + 第 1 轮的盟友插话 1 次 + 第 4 轮的打包裁判 1 次（makeLlm 里裁判走另一支，不计数）
  assert.equal(counter.calls, 5, `4 轮应只有 5 次「发言」调用，实际 ${counter.calls}`);
  const batched = state.rounds.filter((round) => round.stampsBy === "model_batch");
  assert.equal(batched.length, 1, "4 轮里只有第 4 轮触发批量裁判");
  assert.equal(state.rounds.filter((round) => round.stampsBy === "queued").length, 3);
});

test("印章证据必须落在对应那一句发言里", async () => {
  const counter = { calls: 0 };
  const engine = createDebateEngine({ llm: makeLlm(counter) });
  const debate = engine.createDebate({ posts: POSTS, sourceContentId: "owner" });
  const state = await playRounds(engine, debate, 4);
  const byIndex = new Map(state.rounds.map((round) => [round.index, round]));
  const last = byIndex.get(4);
  for (const stamp of last.stamps) {
    assert.ok(last.utterance.text.includes(stamp.evidenceText), `证据不在本句里：${stamp.evidenceText}`);
  }
  for (const retro of last.retroStamps) {
    const round = byIndex.get(retro.index);
    for (const stamp of retro.stamps) {
      assert.ok(round.utterance.text.includes(stamp.evidenceText), `补章证据不在那句中：${stamp.evidenceText}`);
    }
  }
});

test("裁判答不上来时退回规则盖章，不整批丢章（宁漏不错）", async () => {
  const llm = async ({ system }) => {
    if (String(system).includes("逻辑裁判")) return "抱歉，我不太确定。";
    return JSON.stringify({ say: "我觉得应该先考研，这没得选。" });
  };
  const engine = createDebateEngine({ llm });
  const debate = engine.createDebate({ posts: POSTS, sourceContentId: "owner" });
  const state = await playRounds(engine, debate, 4);
  const last = state.rounds[3];
  assert.equal(last.stampsBy, "model_batch");
  assert.ok(Array.isArray(last.stamps), "规则兜底也要给出数组，不能是 undefined");
});

test("批量裁判 prompt 与解析器：5 个名字之内、证据必须是子串、条数对齐", async () => {
  const system = buildFallacyBatchSystem(3);
  assert.match(system, /人身攻击/u);
  assert.match(system, /以偏概全/u);
  assert.match(system, /distortFrom/u, "稻草人要指得出对方被歪曲的词");
  assert.ok(!system.includes("聚类错觉"), "砍掉的谬误名不许再出现");
  assert.match(system, /results/u);
  assert.match(system, /正好 3 条/u);
  const texts = ["你根本不懂，读研就是浪费时间。", "先工作两年更划算，攒经验才是真的。", "看情况吧。"];
  const parsed = parseFallacyBatchAnswer(
    JSON.stringify({
      results: [
        { i: 1, fallacy: "人身攻击", evidence: "你根本不懂" },
        { i: 2, fallacy: "自造名字", evidence: "先工作两年" },
        { i: 3, fallacy: "稻草人", evidence: "这句话根本不在原文里" },
      ],
    }),
    texts,
  );
  assert.equal(parsed.length, 3);
  assert.equal(parsed[0][0].fallacy, "人身攻击");
  assert.equal(parsed[0][0].evidenceText, "你根本不懂");
  assert.deepEqual(parsed[1], [], "自造名字必须丢弃");
  assert.equal(parsed[2][0].evidenceText, "看情况吧", "证据定位不到时退回首分句，保证盖得上");
});

// ---------- 句式黑名单：XX我认 / 我不认 / 我接住了 ----------
test("出口过滤：模型写出「我不认」「这话我认」「我接住了」会被删掉", () => {
  const cases = [
    "我不认这套，先工作两年更划算。",
    "这话我认，可读研三年也不亏。",
    "我接住了，那你说说谁的错。",
    "我认真想过，读研确实值。", // 不能误伤「认真」
  ];
  const parsed = cases.map((text) => parseDebaterAnswer(JSON.stringify({ say: text })));
  for (const item of parsed.slice(0, 3)) {
    assert.ok(item.ok, `应当还能解析出内容：${JSON.stringify(item)}`);
    assert.ok(!/我不认|我接住|我认了/.test(item.say), `黑名单句式没被清掉：${item.say}`);
    assert.ok(!/(这话|这句|这条|这点|这个说法|这套|你说的)我认/.test(item.say), `「XX我认」没被清掉：${item.say}`);
  }
  assert.match(parsed[3].say, /认真/u, "「我认真想过」不能被误伤");
});

// 第一批（用户拍板）：20 多条禁令从 prompt 里撤掉，交给出口过滤执行。
// 所以这里不再断言「prompt 写了禁令」，而是断言禁令真的在出口被执行。
test("接话腔不在 prompt 里堆，但一定会被出口过滤剥掉", async () => {
  const { buildDebaterSystem, tacticForRound, parseDebaterAnswer } = await import("../fallacies.js");
  const prompt = buildDebaterSystem(tacticForRound(3));
  assert.ok(!prompt.includes("我接住了"), "prompt 里不该再逐条列禁令");
  assert.ok(prompt.includes("四条铁律"), "保留 4 条铁律");
  const parsed = parseDebaterAnswer(JSON.stringify({ say: "这话我认，我接住了，可钱从哪来？" }));
  assert.ok(!/我认|我接住/u.test(parsed.say), `接话腔没被剥掉：${parsed.say}`);
});

test("兜底模板里不出现「我认/我不认/我接住了」", async () => {
  const engine = createDebateEngine({ llm: null });
  const debate = engine.createDebate({ posts: POSTS, sourceContentId: "owner" });
  const state = await playRounds(engine, debate, 8);
  for (const round of state.rounds) {
    assert.ok(!/我不认|我认了|我认领|我接住|接住了/.test(round.utterance.text), `模板里有禁句：${round.utterance.text}`);
    assert.ok(!/(这话|这句|这条|这点|这个说法|这套|你说的)我认/.test(round.utterance.text), `模板里有「XX我认」：${round.utterance.text}`);
  }
});

// ---------- 保险开关：DEBATE_STAMPS=rule ----------
test("DEBATE_STAMPS=rule：裁判 0 次调用，16 轮主发言全留给真模型", async () => {
  assert.equal(stampsModeFromEnv({ DEBATE_STAMPS: "rule" }), "rule");
  assert.equal(stampsModeFromEnv({ DEBATE_STAMPS: "batch" }), "batch");
  assert.equal(stampsModeFromEnv({}), "batch");
  assert.equal(stampsModeFromEnv({ DEBATE_STAMPS: "RULE" }), "rule");

  const before = process.env.DEBATE_STAMPS;
  process.env.DEBATE_STAMPS = "rule";
  try {
    const counter = { calls: 0 };
    const engine = createDebateEngine({ llm: makeLlm(counter) });
    const debate = engine.createDebate({ posts: POSTS, sourceContentId: "owner" });
    counter.calls = 0;
    const state = await playRounds(engine, debate, 4);
    // 4 次主发言 + 第 1 轮盟友插话 1 次；裁判一次都不叫
    assert.equal(counter.calls, 5, `规则盖章模式下不该有裁判调用，实际 ${counter.calls}`);
    for (const round of state.rounds) {
      assert.equal(round.stampsBy, "rule", "每轮都用规则盖章");
      assert.deepEqual(round.retroStamps, undefined, "规则模式下没有迟到补章");
    }
  } finally {
    if (before === undefined) delete process.env.DEBATE_STAMPS;
    else process.env.DEBATE_STAMPS = before;
  }
});
test("模板兜底句不是作文腔，也不再出现「口口声声/站不住/这套说辞」", async () => {
  const engine = createDebateEngine({ llm: null });
  const debate = engine.createDebate({ posts: POSTS, sourceContentId: "owner" });
  const state = await playRounds(engine, debate, 8);
  const banned = ["口口声声", "站不住", "这套说辞", "本质上", "底层逻辑", "综上所述", "首先，", "其次，"];
  for (const round of state.rounds) {
    const text = round.utterance.text;
    assert.ok(text.length >= 12 && text.length <= 60, `长度应在 12–60：${text}`);
    for (const word of banned) assert.ok(!text.includes(word), `兜底句里还有作文腔「${word}」：${text}`);
  }
});

test("模板兜底句引用的是当事人自己的原话（不会替对面说话）", async () => {
  const engine = createDebateEngine({ llm: null });
  const debate = engine.createDebate({ posts: POSTS, sourceContentId: "owner" });
  const byId = new Map(debate.personas.map((p) => [p.personaId, p]));
  const state = await playRounds(engine, debate, 8);
  const norm = (value) => String(value || "").replace(/[，,。！？：:；;、「」“”"'（）()\s]+/gu, "");
  for (const round of state.rounds) {
    const persona = byId.get(round.attacker);
    const own = norm([persona.belief, persona.neverYield, ...(persona.quotes || []).map((q) => q.text)]
      .filter(Boolean).join("。"));
    // 兜底句里至少要有一段 5 字是这个人自己帖子里的原文（不要求从句子开头/整句对齐）
    const text = norm(round.utterance.text);
    let cited = false;
    for (let i = 0; i + 5 <= text.length && !cited; i += 1) cited = own.includes(text.slice(i, i + 5));
    assert.ok(cited, `这句没引用自己的原话：${round.utterance.text}`);
  }
});

// ---------- 开场句不许瞎判 ----------
test("规则判定：没有对方发言时不出「稻草人」", () => {
  const text = "他认为开店稳赚，你无非是想说风险大。";
  const opening = detectFallacies({ text }, { text: "" });
  assert.equal(opening.some((s) => s.fallacy === "稻草人"), false, "开场句不该有稻草人");
  const afterPrev = detectFallacies({ text }, { text: "先摆摊测客流再签" });
  assert.equal(afterPrev.some((s) => s.fallacy === "稻草人"), true, "对方说过话之后才可能判稻草人");
});

test("批量裁判：模型硬判开场句稻草人，也会被后端丢掉", async () => {
  const llm = async ({ system, user }) => {
    if (String(system).includes("逻辑裁判")) {
      // 每条都硬判稻草人；distortFrom 取「对方刚才说的那句」的头 4 个字（双源之一）
      const blocks = String(user).split(/\n(?=【\d+】)/u);
      const rows = blocks.map((block) => {
        const i = Number((block.match(/【(\d+)】/u) || [])[1]);
        const said = (block.match(/发言：([^\n]*)/u) || [])[1] || "";
        const opp = (block.match(/对方刚才说的那句：([^\n]*)/u) || [])[1] || "";
        return i ? {
          i,
          fallacy: "稻草人",
          evidence: said.slice(0, 6),
          why: "把他的条件去掉，照着更极端的版本回",
          distortFrom: opp.slice(0, 4),
        } : null;
      }).filter(Boolean);
      return JSON.stringify({ results: rows });
    }
    return JSON.stringify({ say: "我觉得应该先考研，这没得商量。" });
  };
  const engine = createDebateEngine({ llm });
  const debate = engine.createDebate({ posts: POSTS, sourceContentId: "owner" });
  const state = await playRounds(engine, debate, 4);
  const r4 = state.rounds[3];
  const retroR1 = (r4.retroStamps || []).filter((item) => item.index === 1);
  const onFirst = [...(retroR1[0] ? retroR1[0].stamps : []), ...(state.rounds[0].stamps || [])];
  assert.equal(onFirst.some((stamp) => stamp.fallacy === "稻草人"), false, `开场句被盖了稻草人：${JSON.stringify(onFirst)}`);
  const later = (r4.retroStamps || []).filter((item) => item.index > 1).flatMap((item) => item.stamps);
  assert.ok(later.length > 0, "后面几句仍然要照常盖章");
});

// ---------- 阶段 6：血条 ----------
test("抓到逻辑谬误 = 暴击：2 营按 -42 扣被打那一句所属阵营的血", async () => {
  const counter = { calls: 0 };
  const engine = createDebateEngine({ llm: makeLlm(counter) });
  const debate = engine.createDebate({ posts: POSTS, sourceContentId: "owner" });
  assert.deepEqual(debate.hp, { c1: 100, c2: 100 }, "开局两派满血");
  assert.equal(debate.stampDamage, 42, "2 营每章 -42（D1）");
  const state = await playRounds(engine, debate, 4);
  const r4 = state.rounds[3];
  assert.ok(r4.hp, "每轮都要带当前血量");
  const hits = r4.hpDelta || [];
  assert.ok(hits.length > 0, "这一批有盖章，应该有扣血记录");
  for (const hit of hits) {
    assert.equal(hit.delta, -42, "2 营一处谬误 = -42");
    assert.equal(hit.base, 42);
    assert.equal(hit.multiplier, 1, "第 4 轮还没到尾盘，不该有 ×2");
    assert.ok(["c1", "c2"].includes(hit.campId));
  }
  // 每一派按「被判定那几句属于自己」的次数扣血
  const expected = { c1: 100, c2: 100 };
  for (const hit of hits) expected[hit.campId] = Math.max(0, expected[hit.campId] - 42);
  assert.deepEqual(r4.hp, expected, `血量应为 ${JSON.stringify(expected)}`);
});

test("血条随 debate 往下传：接口把 hp 一起带回来", async () => {
  const engine = createDebateEngine({ llm: null });
  const debate = engine.createDebate({ posts: POSTS, sourceContentId: "owner" });
  const first = await engine.runRound(debate, 1, { fastStamps: true });
  assert.ok(first.hp, "规则盖章模式下也要结算血量");
  const next = { ...debate, rounds: [first], hp: first.hp };
  assert.deepEqual(next.hp, first.hp);
});

test("某派被打空 → 标记出局，后续排期跳到还活着的对局", async () => {
  const engine = createDebateEngine({ llm: null });
  const debate = engine.createDebate({ posts: POSTS, sourceContentId: "owner" });
  // 手动把 c2 打空，模拟「已经出局」
  const dead = { ...debate, hp: { c1: 100, c2: 0 } };
  const round = await engine.runRound(dead, 1, { fastStamps: true });
  assert.equal(round.hpOver, true, "只剩一派还活着 → 这局标记收尾");
});

test("「XX谁认」也是禁句；「认真 / 认识 / 同意 / 认可」不能被误伤", () => {
  const cases = [
    ["这话谁认？我先说：铺面空着说明客流没起来。", /谁认/],
    ["这条我认，房租确实高。", /我认/],
    ["这条我认可，但也得算现金流。", /我认可/],
  ];
  for (const [text, banned] of cases) {
    const out = parseDebaterAnswer(JSON.stringify({ say: text }));
    assert.ok(!banned.test(out.say), `禁句没清干净：${out.say}`);
  }
  const keep = [
    "这条我认真想过，读研确实值。",
    "我同意你说的，先摆摊测客流更稳。",
    "我认可这个判断，位置确实值钱。",
    "我认识好几个开店的，都倒了。",
  ];
  for (const text of keep) {
    const out = parseDebaterAnswer(JSON.stringify({ say: text }));
    assert.equal(out.say, text, `这句不该被改动：${text}`);
  }
});

test("模型啰嗦时会被截到 50 字以内（分析腔不许整段贴上来）", async () => {
  const long = "脆皮车不背锅：犯罪侧写再隐蔽，也改不了前作只有飙车这一核心；说它影响结局却不影响爽，恰恰证明该系统的难度设计只服务结局";
  const llm = async () => JSON.stringify({ say: long });
  const engine = createDebateEngine({ llm });
  const debate = engine.createDebate({ posts: POSTS, sourceContentId: "owner" });
  const round = await engine.runRound(debate, 1, { fastStamps: true });
  assert.ok(round.utterance.text.length <= 50, `发言超过 50 字：${round.utterance.text.length} 字`);
  assert.ok(round.utterance.text.length >= 8, "也不能截成残句");
});

// ---------- 第二批：分档扣血 / 尾盘倍率 / 按血判负 ----------
test("分档扣血：2 营 -42 / 3 营 -34 / 4 营 -26，尾盘 13–16 轮按被判定轮次 ×2", async () => {
  const { stampDamageFor, hitDamage, LATE_ROUND_FROM } = await import("../debate.js");
  assert.equal(stampDamageFor(2), 42);
  assert.equal(stampDamageFor(3), 34);
  assert.equal(stampDamageFor(4), 26);
  assert.equal(stampDamageFor(5), 26, "5 派以上按 4 派算");
  assert.equal(LATE_ROUND_FROM, 13);
  assert.equal(hitDamage(26, 12), 26, "第 12 轮还没到尾盘");
  assert.equal(hitDamage(26, 13), 52, "第 13 轮起 ×2");
  assert.equal(hitDamage(42, 16), 84);
});

test("第 4 轮埋雷、尾盘 16 轮判负：hpDelta 的 index 记的是被判定那一轮", async () => {
  const engine = createDebateEngine({ llm: null });
  const debate = engine.createDebate({ posts: POSTS, sourceContentId: "owner" });
  let state = debate;
  for (let index = 1; index <= 16; index += 1) {
    const round = await engine.runRound(state, index, { fastStamps: true });
    state = { ...state, rounds: [...state.rounds, round] };
  }
  for (const round of state.rounds) {
    for (const hit of round.hpDelta || []) {
      assert.ok(hit.index >= 1 && hit.index <= round.index, "被判定轮次不能是本轮之后");
      assert.equal(hit.multiplier, hit.index >= 13 ? 2 : 1, `第 ${hit.index} 轮倍率不对`);
      assert.equal(hit.delta, -Math.round(hit.base * hit.multiplier));
    }
  }
  const last = state.rounds[15];
  assert.equal(last.hpOver, true, "第 16 轮必须收尾");
  assert.ok(last.hpLoser, "没人被打空时按血量判负");
  assert.equal(last.hpWinner, undefined, "判负不复用胜方字段");
});

// ---------- 判定精度：规则盖章只认硬证据（用户拍板「宁可少不能错」） ----------
test("规则盖章（strict）不误伤口语：只出现「最终/迟早/所有人/可笑」不盖章", async () => {
  const { detectFallacies } = await import("../fallacies.js");
  const prev = { text: "先减工作量再谈别的" };
  const kick = (sentence, extra = {}) => detectFallacies({ text: sentence, ...extra }, prev, { strict: true }).map((s) => s.fallacy);

  // 口语：这些都不该扣血
  assert.deepEqual(kick("最终我还是辞职了，现在挺好"), [], "「最终」单独出现不算滑坡");
  assert.deepEqual(kick("迟早要还房贷，先攒钱吧"), [], "「迟早」后面没有灾难推演，不算滑坡");
  assert.deepEqual(kick("所有人都知道这事不靠谱"), [], "全称词 + 没有断言，不算以偏概全");
  assert.deepEqual(kick("这想法有点可笑"), [], "「可笑」是批评语气，不算人身攻击");
  assert.deepEqual(kick("你无非是想说稳赚", { synthetic: true }), [], "兜底句一律不盖章");

  // 硬证据：这些仍然要盖章
  assert.ok(kick("开了这个口子迟早整个行业都得崩").includes("滑坡"), "后果推演要判滑坡");
  assert.ok(kick("所有人都会失败").includes("以偏概全"), "全称 + 断言要判以偏概全");
  assert.ok(kick("你这个废物").includes("人身攻击"), "直接骂人要判人身攻击");
  assert.ok(kick("不是赢就是输，你自己选").includes("虚假两难"));
  // 稻草人例外：规则路径永远不盖（拿不出 distortFrom，双源核对不了）
  assert.deepEqual(kick("你无非是想说开店稳赚"), [], "规则路径不盖稻草人");
  const loose = detectFallacies({ text: "你无非是想说开店稳赚" }, prev).map((s) => s.fallacy);
  assert.ok(loose.includes("稻草人"), "线索档仍然会把它当线索喂给模型");
});

test("裁判空回 + 发言全降级 → 一个章都不盖（strict 不碰机器拼的句子）", async () => {
  const llm = async ({ system }) => (String(system).includes("逻辑裁判") ? "抱歉，我不确定。" : null);
  const engine = createDebateEngine({ llm });
  const debate = engine.createDebate({ posts: POSTS, sourceContentId: "owner" });
  const state = await playRounds(engine, debate, 4);
  const last = state.rounds[3];
  assert.equal(last.stampsBy, "model_batch");
  assert.deepEqual(last.stamps, [], "兜底句不许被规则盖章");
  assert.deepEqual(last.retroStamps, undefined, "前几轮也不该补出章");
  assert.deepEqual(last.hp, { c1: 100, c2: 100 }, "没有章就不该扣血");
});
