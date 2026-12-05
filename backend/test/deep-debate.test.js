import test from "node:test";
import assert from "node:assert/strict";
import {
  createDebateEngine, buildDiscussionMessages, buildOwnerAnswerAsync,
  summarizeSelectedEntries, buildDigest, handleDebate,
} from "../debate.js";
import {
  stageForDeepRound, buildDeepDebaterSystem, parseDeepDebaterAnswer,
} from "../fallacies.js";
import { createLlmFromEnv, llmStats } from "../llm.js";

const QUESTION = "手里有 50 万，要不要辞职去开店？";
function post(contentId, summary, votes = 0) {
  return {
    contentId,
    title: QUESTION,
    summary,
    url: `https://www.zhihu.com/question/999/answer/${contentId}`,
    authorName: `${contentId}答主`,
    tags: [],
    voteUpCount: votes,
  };
}

const POSTS = [
  post("owner", "我辞职开过社区咖啡馆，50 万花到第 4 个月只剩 11 万才第一次月度打平。真正考验人的不是装修花多少钱，而是淡季连续几个月没进账时，房租和人工照付不误。", 400),
  post("s1", "我觉得应该趁现在开店，好位置空着就是在等人。现在商业铺面租金处于低点，议价空间比两年前大得多，而且小成本轻餐饮回本周期并不长。只要前期选址紧盯社区刚需，把单日客单价和翻台率算清楚，50 万完全够做一家盈利的小店。", 320),
  post("s2", "开小店是值得的，我表姐在老小区巷口开的熟食店旺季一天流水八千。不要被网上吓唬人的创业失败故事劝退，只要亲自盯店、控制好食材损耗，现金流回笼比打工快得多。", 180),
  post("o1", "别急着辞职开店，先把周末摊位或社区团购做起来测两个月真实复购率，再决定签不签商铺租约。很多人把偶尔一两天的热闹当成稳定客流，一辞职签下三年租约就没有回头路了。", 290),
  post("o2", "没必要为了开店把 50 万全押上，淡季四个月房租和人工照付，很多小白撑不到第二年。尤其现在线下消费偏谨慎，保留主业现金流比盲目单干安全得多。", 210),
];

function mockRes() {
  return {
    statusCode: 0, body: "",
    writeHead(status) { this.statusCode = status; },
    end(chunk) { this.body = chunk || ""; },
  };
}

function mockReq(payload) {
  const body = JSON.stringify(payload);
  const handlers = {};
  const req = {
    method: "POST",
    on(event, fn) { handlers[event] = fn; return req; },
    destroy() {},
  };
  queueMicrotask(() => {
    handlers.data?.(Buffer.from(body, "utf8"));
    handlers.end?.();
  });
  return req;
}

test("三幕阶段划分与深度 system prompt：完整注入原帖正文并明确事实/推理边界", () => {
  assert.equal(stageForDeepRound(1, 8).act, 1);
  assert.equal(stageForDeepRound(2, 8).act, 1);
  assert.equal(stageForDeepRound(3, 8).act, 2);
  assert.equal(stageForDeepRound(6, 8).act, 2);
  assert.equal(stageForDeepRound(7, 8).act, 3);
  assert.equal(stageForDeepRound(8, 8).act, 3);

  const engine = createDebateEngine({ llm: null });
  const debate = engine.createDebate({ posts: POSTS, sourceContentId: "owner", playMode: "deep", scenario: "预算50万；在职有房贷" });
  const system = buildDeepDebaterSystem({
    persona: debate.personas[0],
    question: QUESTION,
    scenario: debate.scenario,
    stage: stageForDeepRound(3, 8),
    contradictionAxis: "趁低租金窗口开店 vs 先兼职测复购",
    allStances: ["甲方（支持开店）", "乙方（反对裸辞）"],
  });
  assert.ok(system.includes(debate.personas[0].source.summary.slice(0, 60)), "system 必须注入完整原帖正文，而非 18 字残片");
  assert.ok(system.includes("全场核心矛盾焦点"));
  assert.ok(system.includes("趁低租金窗口开店 vs 先兼职测复购"));
  assert.ok(system.includes("跳出帖子自由推演"));
  assert.ok(system.includes("预算50万；在职有房贷"));
});

test("parseDeepDebaterAnswer：直接接收 70-180 字深度纯文本、兼容 JSON、拦截 AI 穿帮词", () => {
  const rich = "你拿周末摆摊测复购听起来很稳，但你漏了一个前提：用户问的是要不要辞职全职开店。周末兼职测出的零散客流，和背上固定月租后的淡季抗压完全是两回事，你这套试错测不出连续四个月低流水的现金流底线。";
  const ok = parseDeepDebaterAnswer(rich);
  assert.equal(ok.ok, true);
  assert.equal(ok.say, rich, "98 字深度发言不应被 50 字截断");

  const withPrefix = parseDeepDebaterAnswer("甲方：你只盯着旺季单日八千，却故意不提淡季四个月房租照付的现实压力。");
  assert.equal(withPrefix.ok, true);
  assert.ok(!withPrefix.say.startsWith("甲方："));

  const wrappedJson = parseDeepDebaterAnswer('```json\n{"say":"你把商业租金低点当成稳赚前提，却忽略了消费降级下复购率掉一半怎么办？"}\n```');
  assert.equal(wrappedJson.ok, true);
  assert.match(wrappedJson.say, /商业租金低点/);

  assert.equal(parseDeepDebaterAnswer("作为一名AI语言模型，我无法替您做开店决定。").ok, false);
  assert.equal(parseDeepDebaterAnswer("非常抱歉，我目前无法针对您的问题提供更多信息。").ok, false);
});

test("深度圆桌 8 轮全流程：单局恰好 8 次辩手调用（0 盟友、0 模型裁判），携带多轮对话历史且不误杀深度回复", async () => {
  const captured = [];
  const llm = async (req) => {
    captured.push(req);
    const n = captured.length;
    return `第${n}轮正面回应：你刚才提到的前提忽略了固定房租与淡季现金流错配，而且你拿单一旺季样本外推全年回报，放在在职有房贷的读者处境里根本扛不住连续四个月零进账，请问你打算怎么兜底？`;
  };

  const engine = createDebateEngine({ llm });
  let debate = engine.createDebate({
    posts: POSTS, sourceContentId: "owner", playMode: "deep", scenario: "预算50万；在职有房贷",
  });
  assert.equal(debate.playMode, "deep");
  assert.equal(debate.roundTotal, 8);

  for (let i = 1; i <= 8; i += 1) {
    const round = await engine.runRound(debate, i);
    assert.equal(round.stampsBy, "rule", "深度模式裁判不消耗模型额度");
    assert.equal(round.extras, undefined, "深度模式默认关闭盟友插话");
    assert.equal(round.utterance.synthetic, false, "不应被 quality_echo 或 50 字闸门误杀");
    assert.equal(round.utterance.generatedBy, "llm");
    assert.ok(round.utterance.text.length > 70, `深度回复长度应 > 70 字，实际 ${round.utterance.text.length}`);
    assert.ok(round.utterance.sourceCitation?.url, "必须保留真实原帖溯源");
    debate = { ...debate, rounds: [...debate.rounds, round] };
  }

  assert.equal(captured.length, 8, "8 轮深度圆桌总共只消耗 8 次模型调用");
  // 第 4 轮起 messages 应包含前序多轮历史，不再失忆
  assert.ok(Array.isArray(captured[3].messages) && captured[3].messages.length >= 3, "必须以多轮 messages 数组注入前序对话");
  assert.ok(captured[3].messages.some((m) => m.content.includes("第1轮正面回应") || m.content.includes("第2轮正面回应")));
  assert.equal(debate.rounds[7].hpOver, true, "第 8 轮结束时标记收尾");
});

test("深度模式模型不可用时不拼原文兜底，也不写入或推进回合", async () => {
  const failingLlm = async () => null;
  const engine = createDebateEngine({ llm: failingLlm });
  const debate = engine.createDebate({ posts: POSTS, sourceContentId: "owner", playMode: "deep" });

  await assert.rejects(
    () => engine.runRound(debate, 1),
    (error) => error.code === "model_unavailable" && /本轮没有推进/u.test(error.message),
  );
  assert.deepEqual(debate.rounds, [], "失败时原 debate 不应被追加任何规则拼接的发言");
});

test("深度模式用户追问超时只返回错误，不退成摘要摘录或伪造答复", async () => {
  let callSignal = null;
  const hang = ({ signal }) => {
    callSignal = signal;
    return new Promise(() => {});
  };
  const engine = createDebateEngine({ llm: hang });
  const debate = {
    playMode: "deep",
    roundTotal: 8,
    rounds: [],
    personas: [
      {
        personaId: "p1", name: "有条件裸辞", headline: "存款能覆盖全家开销时才考虑裸辞",
        source: { contentId: "source-1", title: QUESTION, summary: "存款要能覆盖全家开销。" },
        quotes: [],
      },
      {
        personaId: "p2", name: "谨慎裸辞", headline: "只有20万存款时不要轻易裸辞",
        source: { contentId: "source-2", title: QUESTION, summary: "只有20万存款时不要轻易裸辞。" },
        quotes: [],
      },
    ],
    corpus: [
      { contentId: "source-1", text: "你的存款能不能覆盖全家（包括房贷、孩子教育、日常开销）至少12-18个月？" },
    ],
  };
  await assert.rejects(
    () => engine.runUserTurn(debate, {
      text: "原文里12到18个月的依据是什么？请告诉我写的那句话。",
      replyTo: "p1",
      index: 1,
      budgetMs: 600,
    }),
    (error) => error.code === "timeout" && /本轮没有推进/u.test(error.message),
  );
  assert.equal(callSignal?.aborted, true, "外层预算到期时应取消底层模型调用");
  assert.deepEqual(debate.rounds, [], "超时不得提交用户轮或摘要兜底回答");
});

test("第四幕 AI 思辨总结：1 次模型调用产出 4 块结构化洞察并锚定真实原帖，同步接通 digest", async () => {
  const engine = createDebateEngine({ llm: null });
  let debate = engine.createDebate({ posts: POSTS, sourceContentId: "owner", playMode: "deep", scenario: "预算50万；在职有房贷" });
  debate = {
    ...debate,
    rounds: [
      {
        index: 1, attacker: debate.personas[0].personaId, target: debate.personas[1].personaId,
        utterance: { text: "现在商铺租金低点正是窗口期，社区刚需小店控好翻台率能跑通。", synthetic: false },
        received: { fragments: ["先测复购"] }, stamps: [],
      },
      {
        index: 2, attacker: debate.personas[1].personaId, target: debate.personas[0].personaId,
        utterance: { text: "你漏算了读者还有房贷，淡季四个月零进账会直接击穿50万现金流，应该先兼职摆摊测复购。", synthetic: false },
        received: { fragments: ["租金低点"] }, stamps: [],
      },
    ],
  };

  let summaryCalls = 0;
  const summaryLlm = async ({ system, user }) => {
    summaryCalls += 1;
    assert.match(system, /圆桌思辨总结官/);
    assert.match(user, /淡季四个月零进账/);
    return JSON.stringify({
      lead: "这场讨论揭示：50万能不能辞职开店，本质不在启动资金够不够，而在能否扛住淡季现金流断档。",
      consensus: [
        { text: "无论是否辞职，都必须先核实真实客流与单店账目，不能凭感觉签约。", from: [debate.personas[0].personaId, debate.personas[1].personaId, "fake-id"] },
      ],
      coreDisagreements: [
        { topic: "试错方式与风险窗口", essence: "一方看重低租金窗口期先占好位，另一方要求先用兼职副业验证复购再辞职。", sides: [debate.personas[0].personaId, debate.personas[1].personaId] },
      ],
      decisionBoundaries: [
        { condition: "你手头除了50万还有独立家庭备用金，且能承受半年零收入", recommendation: "可考虑趁低租金窗口期拿社区刚需铺面并紧盯翻台率。", personaId: debate.personas[0].personaId },
        { condition: "你在职且背有房贷，50万是全部积蓄", recommendation: "绝不建议直接裸辞签约，先用周末摊位或团购测两个月复购率。", personaId: debate.personas[1].personaId },
      ],
      openQuestions: [
        { question: "目标商圈过去一年的淡旺季人流差究竟有多大？", why: "决定淡季现金流安全垫需要准备 3 个月还是 6 个月。" },
      ],
    });
  };

  const summary = await buildOwnerAnswerAsync(debate, { llm: summaryLlm });
  assert.equal(summaryCalls, 1, "第四幕总结只花 1 次调用");
  assert.equal(summary.generatedBy, "llm");
  assert.equal(summary.fallbackReason, null);
  assert.match(summary.lead, /现金流断档/);
  // 校验幻觉 personaId 已被过滤，合法 personaId 自动回填真实原帖链接
  assert.equal(summary.act4.consensus[0].from.includes("fake-id"), false);
  assert.equal(summary.act4.decisionBoundaries.length, 2);
  assert.equal(summary.act4.decisionBoundaries[0].sourceUrl, debate.personas[0].source.url);
  assert.equal(summary.act4.openQuestions.length, 1);
  assert.ok(summary.aiTakeaways.length >= 4);

  // 接入 digest 后，takeaways 替换为真 AI 思辨精华供收藏卡带勾选
  const digest = buildDigest(debate, { ownerSummary: summary });
  assert.equal(digest.takeawaysBy, "llm");
  assert.deepEqual(digest.takeaways, summary.aiTakeaways);
  assert.ok(digest.act4.decisionBoundaries.length === 2);
});

test("llm.js 原生支持 messages 数组、放宽长度上限并记录 successes 统计", async (t) => {
  const seen = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    seen.push({ url, body: JSON.parse(options.body) });
    return Response.json({ choices: [{ message: { content: "这是一条原生多轮返回。" } }] });
  });
  const call = createLlmFromEnv({
    LLM_API_KEY: "test-key",
    LLM_BASE_URL: "https://mock.example/v1",
    LLM_MODEL: "test-model",
    LLM_MIN_INTERVAL_MS: "0",
  });
  const beforeSuccesses = llmStats.successes;
  const out = await call({
    messages: [
      { role: "system", content: "系统指令：" + "甲".repeat(2000) },
      { role: "user", content: "第一轮对手发言" },
      { role: "assistant", content: "我的第一轮回应" },
      { role: "user", content: "第二轮对手反击" },
    ],
  });
  assert.equal(out, "这是一条原生多轮返回。");
  assert.equal(seen[0].body.messages.length, 4);
  assert.equal(seen[0].body.messages[0].content.length, 2005, "system 不再被截断到 1200 字");
  assert.equal(seen[0].body.max_tokens, 450);
  assert.equal(llmStats.successes, beforeSuccesses + 1);
  assert.equal(llmStats.model, "test-model");
});

test("HTTP 入口：/api/debate/start 默认深度 8 轮模式，playMode=fallacy_game 可一键回退，/conclude 可用", async () => {
  const startDeep = mockRes();
  await handleDebate(mockReq({ posts: POSTS, sourceContentId: "owner" }), startDeep, "/api/debate/start");
  assert.equal(startDeep.statusCode, 200);
  const deepDebate = JSON.parse(startDeep.body);
  assert.equal(deepDebate.playMode, "deep");
  assert.equal(deepDebate.roundTotal, 8);

  const startLegacy = mockRes();
  await handleDebate(mockReq({ posts: POSTS, sourceContentId: "owner", playMode: "fallacy_game" }), startLegacy, "/api/debate/start");
  assert.equal(startLegacy.statusCode, 200);
  const legacyDebate = JSON.parse(startLegacy.body);
  assert.equal(legacyDebate.playMode, undefined);
  assert.equal(legacyDebate.roundTotal, 16);

  const concludeRes = mockRes();
  await handleDebate(mockReq({ debate: deepDebate, ruleOnly: true }), concludeRes, "/api/debate/conclude");
  assert.equal(concludeRes.statusCode, 200);
  const concluded = JSON.parse(concludeRes.body);
  assert.equal(concluded.generatedBy, "rule");
  assert.ok(concluded.act4);

  const sel = [
    { label: "第 2 轮 · 乙方 → 甲方", text: "淡季四个月房租照付才是击穿50万现金流的关键风险。" },
    { label: "决策分界线", text: "若在职且背房贷 → 先用周末摊位测两个月真实复购率，别直接裸辞。" },
  ];
  const aiSum = await summarizeSelectedEntries({
    topicQuery: QUESTION,
    selected: sel,
    llm: async () => JSON.stringify({
      summary: ["50万开店的核心风险在于淡季固定房租击穿现金流。", "在职且有房贷时应先用周末摊位测两个月复购，避免盲目裸辞。"],
      clash: "低租金窗口抢位 vs 淡季现金流安全垫",
      note: "签约前先测两个月复购并预留半年零收入备用金。",
    }),
  });
  assert.equal(aiSum.generatedBy, "llm");
  assert.equal(aiSum.summary.length, 2);
  assert.match(aiSum.clash, /现金流/);

  const sumRes = mockRes();
  await handleDebate(mockReq({ topicQuery: QUESTION, selected: sel, ruleOnly: true }), sumRes, "/api/debate/summarize-selection");
  assert.equal(sumRes.statusCode, 200);
  const sumBody = JSON.parse(sumRes.body);
  assert.equal(sumBody.generatedBy, "rule");
  assert.equal(sumBody.summary.length, 2);
  assert.ok(!sumBody.summary[0].includes("第 2 轮"), "规则降级也应剥离聊天流水账前缀");

  const emptySumRes = mockRes();
  await handleDebate(mockReq({ topicQuery: QUESTION, selected: [] }), emptySumRes, "/api/debate/summarize-selection");
  assert.equal(emptySumRes.statusCode, 400);
});

test("分析/因果题 AI 观点抽取：为什么戴拿奥特曼的人气远远不如迪迦奥特曼 产出贴题视角而非「觉得该干/别干」", async () => {
  const q = "为什么戴拿奥特曼的人气远远不如迪迦奥特曼";
  const uPost = (contentId, summary, votes) => ({
    contentId, title: q, summary,
    url: `https://www.zhihu.com/question/99/answer/${contentId}`,
    authorName: `${contentId}答主`, tags: [], voteUpCount: votes,
  });
  const posts = [
    uPost("u0", "迪迦和戴拿都是平成三杰，但国内口碑和国民度差距非常明显。", 500),
    uPost("u1", "迪迦当年在各大省级卫视和央视黄金档轮播多年，戴拿引进渠道少得多，曝光度本身差了一大截，非常重要。", 360),
    uPost("u2", "迪迦作为平成第一部有极强的先入为主光环，大古人设也更符合大众审美，没必要否认情怀加成。", 290),
    uPost("u3", "戴拿前期风格偏夸张喜剧，大结局又直接被黑洞吞噬过于压抑，劝退了不少低龄观众，别怪热度低。", 240),
    uPost("u4", "其实戴拿的单元回质量很值得肯定，只是宣发和播放平台完全不如迪迦，才显得人气落差大。", 190),
  ];
  const seenPrompts = [];
  const llm = async ({ user }) => {
    seenPrompts.push(user);
    return JSON.stringify({
      stances: [
        { i: 1, side: "播出渠道差距", claim: "迪迦当年电视台覆盖广，戴拿引进渠道太少导致曝光不足", why: "省级卫视和央视黄金档轮播差距", cond: "" },
        { i: 2, side: "先入为主效应", claim: "迪迦作为平成首作占据了情怀先机，大古人设更讨喜", why: "先入为主光环与主角气质差异", cond: "" },
        { i: 3, side: "剧情风格受众窄", claim: "戴拿前期偏搞笑结局又太悲壮，导致低龄受众流失严重", why: "基调反差大且结局压抑", cond: "" },
        { i: 4, side: "播出渠道差距", claim: "戴拿本身单元回质量不差，主要是宣发和平台不如迪迦", why: "播放平台落差拉大国民度差距", cond: "" },
      ],
      rebuttals: [
        "盖亚引进渠道同样不如迪迦，但核心粉丝讨论度依然很高，不能只归咎于电视台",
        "戴拿结局留白恰恰是平成三杰里最浪漫的一笔，并不是低龄观众流失的唯一原因",
      ],
    });
  };
  const engine = createDebateEngine({ llm });
  const debate = engine.createDebate({ posts, sourceContentId: "u0", playMode: "deep" });
  await engine.refineCamps(debate);
  assert.equal(seenPrompts.length, 1);
  assert.match(seenPrompts[0], /原因分析或评价对比类问题/);
  assert.equal(debate.stance.refined, true, `refine 应成功，实际错误: ${debate.stance.refineError}`);
  const labels = debate.stance.camps.map((c) => c.label);
  assert.deepEqual(labels, ["播出渠道差距", "先入为主效应", "剧情风格受众窄"]);
  assert.equal(debate.stance.axis, "播出渠道差距 vs 先入为主效应");
  assert.ok(!/觉得该干|觉得别干|出国/u.test(JSON.stringify(debate.stance)));
});
