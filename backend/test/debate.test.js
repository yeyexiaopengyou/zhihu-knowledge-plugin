// AI 辩驳模块自测（node --test，零依赖，ESM）
// 覆盖工作单第 6 节要求的至少 6 条断言，外加三个 cutFragments 自我示例与接口冒烟。
// 运行：cd backend && node --test
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  clusterPersonas, buildPersona, cutFragments, polishUtterance,
  detectFallacies, createDebateEngine, handleDebate, stanceClause, parseDebaterAnswer,
  buildOwnerAnswer,
} from "../debate.js";
import { FALLACY_NAMES, TACTIC_MODULES, buildDebaterSystem } from "../fallacies.js";
import { buildAuthorPersona, refineAuthorStance, chatWithAuthor } from "../author.js";

// 读取真实样本帖，确保测试用的是契约里的真实字段而非编造数据
const sample = JSON.parse(readFileSync(new URL("../../data/sample-posts.json", import.meta.url), "utf8"));
const posts = sample.posts;

// ---------- cutFragments：核心机制 ----------
// 规则已更新（契约 3.3 + 返工单）：碎片由「删字符」得到，因此是**子序列**而非连续子串；
// completeness 上限由 0.4 调整为 0.6（第一批 D10：碎片放宽到 3 片，占比上限 0.6）。
test("cutFragments 的每条碎片都是原文子序列", () => {
  for (const post of posts) {
    const { fragments } = cutFragments(post.summary);
    for (const fragment of fragments) {
      assert.ok(isSubsequence(fragment, post.summary), `碎片应是原文子序列：${fragment}`);
    }
  }
});

test("cutFragments 的 completeness 恒 ≤ 0.6", () => {
  for (const post of posts) {
    const { fragments, completeness } = cutFragments(post.summary);
    assert.ok(completeness <= 0.6, `completeness 越界：${completeness}`);
    // 二次核验：碎片字数和 ÷ 原文长度确实 ≤ 0.6
    const ratio = fragments.reduce((sum, f) => sum + f.length, 0) / post.summary.length;
    assert.ok(ratio <= 0.6 + 1e-9, `实际占比越界：${ratio}`);
  }
});

// 三个自我示例（返工单第四节返工 1）：必须是可独立成句的片段，且都是子序列。
test("cutFragments 三个自我示例：切出可成句片段且为子序列", () => {
  const turnText = "我反对的不是创业，而是借钱创业";
  const turn = cutFragments(turnText); // 极端化：删掉「的不是」与「而是…」
  assert.ok(turn.fragments.includes("我反对创业"), `应切出「我反对创业」，实际：${turn.fragments}`);
  assert.ok(turn.fragments.every((f) => isSubsequence(f, turnText)));
  assert.ok(!turn.fragments.some((f) => f.includes("借钱")), "应丢掉「而是借钱」之后");

  const qualifierText = "在没现金流的情况下创业很危险";
  const qualifier = cutFragments(qualifierText); // 绝对化：删掉条件状语
  assert.ok(qualifier.fragments.includes("创业很危险"), `应切出「创业很危险」，实际：${qualifier.fragments}`);
  assert.ok(qualifier.fragments.every((f) => isSubsequence(f, qualifierText)));
  assert.ok(!qualifier.fragments.some((f) => f.includes("情况下")), "应删掉条件状语");

  const conditionText = "如果你没有退路，就别借";
  const condition = cutFragments(conditionText); // 去条件化：只留结论
  assert.ok(condition.fragments.includes("别借"), `应切出「别借」，实际：${condition.fragments}`);
  assert.ok(condition.fragments.every((f) => isSubsequence(f, conditionText)));
  assert.ok(!condition.fragments.some((f) => f.includes("如果")), "应丢掉「如果…」条件");
});

// ---------- polishUtterance：只删不加 ----------
test("polishUtterance 的输出是输入的子序列", () => {
  const cases = ["其实我觉得这件事可能有道理", "当然你说的也有，但必须算账", "也许我们都不容易，但别借"];
  for (const input of cases) {
    const { text } = polishUtterance(input);
    assert.ok(isSubsequence(text, input), `输出应是输入子序列：${text}`);
  }
});

test("polishUtterance 删完不为空；删空时回退原文并置 ok=false", () => {
  const normal = polishUtterance("其实可能也许当然算清楚再决定");
  assert.ok(normal.text.length > 0);
  // 整句都是软化词：删完会空，必须回退原文
  const allSoft = polishUtterance("其实可能也许");
  assert.ok(allSoft.text.length > 0, "删空应回退原文");
  assert.equal(allSoft.ok, false);
});

// ---------- detectFallacies：证据可定位 ----------
test("detectFallacies 的 evidenceText 都能在 utterance 里找到", () => {
  const samples = [
    { text: "你就是个蠢货，根本不懂" },
    { text: "要么辞职要么一辈子打工，没有别的" },
    { text: "再这样下去迟早倾家荡产" },
    { text: "你无非是想说开店稳赚，可现金流才是命门" },
  ];
  for (const utterance of samples) {
    const stamps = detectFallacies(utterance, { text: "现金流决定能不能辞职" });
    for (const stamp of stamps) {
      assert.ok(utterance.text.includes(stamp.evidenceText), `证据应是子串：${stamp.evidenceText}`);
      assert.ok([
        "稻草人", "以偏概全", "虚假两难", "滑坡", "人身攻击",
      ].includes(stamp.fallacy), "谬误名必须在 5 个之内");
    }
  }
});

test("detectFallacies 规则命中各类谬误，无模型时确定性盖章", () => {
  assert.ok(detectFallacies({ text: "你这个废物" }, { text: "" }).some((s) => s.fallacy === "人身攻击"));
  assert.ok(detectFallacies({ text: "不是赢就是输" }, { text: "" }).some((s) => s.fallacy === "虚假两难"));
  assert.ok(detectFallacies({ text: "所有人都会失败" }, { text: "" }).some((s) => s.fallacy === "以偏概全"));
  assert.ok(detectFallacies({ text: "你无非是想说稳赚" }, { text: "现金流" }).some((s) => s.fallacy === "稻草人"));
});

// ---------- clusterPersonas / buildPersona ----------
test("clusterPersonas 分出的组 label 为中文短语，不含「组N」，sourceIds 非空", () => {
  const groups = clusterPersonas(posts, { maxGroups: 5 });
  assert.ok(groups.length >= 2, "开店样本应至少分出 2 组");
  for (const group of groups) {
    // 第三批 D12：营名 / 主张零截断，长度不设上限（放不下交给 CSS 折行）
    assert.ok(group.label && group.label.length > 0, "label 必须有内容");
    assert.ok(!group.label.includes("…"), "营名不许再带省略号（零截断）");
    assert.ok(!/组\s*\d/.test(group.label), "label 不许出现「组N」");
    assert.ok(group.sourceIds.length >= 1 && group.sourceIds.length <= 5);
  }
});

test("buildPersona 的 source 四字段原样拷贝，quotes 都是 summary 子串，neverYield 只一条", () => {
  const persona = buildPersona(posts[0], "先把账算清", 0);
  assert.equal(persona.source.contentId, posts[0].contentId);
  assert.equal(persona.source.summary, posts[0].summary); // 一字不改
  assert.equal(persona.source.url, posts[0].url);
  assert.ok(persona.belief.length > 0);
  assert.equal(typeof persona.neverYield, "string"); // 只一条（字符串）
  for (const quote of persona.quotes) assert.ok(posts[0].summary.includes(quote.text), "quote 应是子串");
});

// ---------- 引擎：llm = null 的完整链路 ----------
test("llm = null 时 createDebate + runRound 能跑出完整 Debate", async () => {
  const engine = createDebateEngine({ llm: null });
  assert.equal(engine.mode, "template");
  const debate = engine.createDebate({ posts, sourceContentId: "sample-answer-001", maxGroups: 5 });
  assert.ok(debate.personas.length >= 2);
  assert.equal(debate.state, "in_progress");
  assert.deepEqual(debate.rounds, []);
  for (const persona of debate.personas) { // 每个分身都绑定真实来源帖
    assert.ok(posts.some((p) => p.contentId === persona.source.contentId), "分身来源必须真实存在");
  }

  // 连跑 4 轮，逐轮校验契约 3.3 的硬规则
  let state = debate;
  for (let index = 1; index <= 4; index += 1) {
    const round = await engine.runRound(state, index);
    assert.equal(round.index, index);
    assert.ok(round.received.completeness > 0 && round.received.completeness <= 0.6);
    const target = state.personas.find((p) => p.personaId === round.target);
    // 碎片从「对方最后一次可切的发言」切的：模型句整句可切，兜底句只切里面的原帖弹药（utterance.cuttable）
    const previousText = cutSource(state, round.target) || target.quotes[0]?.text || target.belief;
    for (const fragment of round.received.fragments) {
      assert.ok(isSubsequence(fragment, previousText), `碎片应是对方发言的子序列：${fragment}`);
    }
    assert.ok(round.utterance.text.length > 0);
    assert.ok(round.utterance.guessedClaim.length > 0); // 必填
    assert.ok(round.utterance.restatement.length > 0); // 必填
    for (const stamp of round.stamps) {
      assert.ok(round.utterance.text.includes(stamp.evidenceText), "印章证据必须在发言里");
    }
    state = { ...state, rounds: [...state.rounds, round] };
  }
  assert.equal(state.rounds.length, 4);
});

// ---------- handleDebate：HTTP 入口冒烟 ----------
test("handleDebate health 返回 ok 与 template 模式", async () => {
  const res = mockRes();
  await handleDebate({ method: "GET" }, res, "/api/debate/health");
  assert.equal(res.statusCode, 200);
  const body = JSON.parse(res.body);
  assert.equal(body.status, "ok");
  assert.equal(body.mode, "template");
  // health 还要暴露 LLM 调用计数（成本防线要可观测），但字段会随实现演进，不整体比对
  assert.ok(body.llm && typeof body.llm.calls === "number", "health 应暴露 LLM 调用计数");
});

test("handleDebate start 返回 Debate；模型不可用时 round 明确失败而不伪造发言", async () => {
  const startRes = mockRes();
  await handleDebate(mockReq({ posts, sourceContentId: "sample-answer-001" }), startRes, "/api/debate/start");
  assert.equal(startRes.statusCode, 200);
  const debate = JSON.parse(startRes.body);
  assert.ok(debate.personas.length >= 2);

  const roundRes = mockRes();
  await handleDebate(mockReq({ debate, index: 1 }), roundRes, "/api/debate/round");
  assert.equal(roundRes.statusCode, 503);
  const result = JSON.parse(roundRes.body);
  assert.equal(result.error.code, "model_unavailable");
  assert.match(result.error.message, /本轮没有推进/u);
});

test("round 接受数字字符串 index；无模型时返回可重试失败而不是参数错误", async () => {
  const startRes = mockRes();
  await handleDebate(mockReq({ posts, sourceContentId: "sample-answer-001" }), startRes, "/api/debate/start");
  const debate = JSON.parse(startRes.body);

  // 前端从 dataset / 输入框里拿到的是 "1"，不该被判成参数不合法
  const first = mockRes();
  await handleDebate(mockReq({ debate, index: "1" }), first, "/api/debate/round");
  assert.equal(first.statusCode, 503);
  const step1 = JSON.parse(first.body);
  assert.equal(step1.error.code, "model_unavailable", "数字字符串 index 应通过参数校验并进入模型路径");

  // 忘了把 debate 赋回去：rounds 还是 0，却能接着跑 → 只提示，不阻断
  const skipped = mockRes();
  await handleDebate(mockReq({ debate, index: 3 }), skipped, "/api/debate/round");
  assert.equal(skipped.statusCode, 503);
  const step3 = JSON.parse(skipped.body);
  assert.equal(step3.error.code, "model_unavailable", "合法的非连续轮次仍进入生成路径，不因轮次差异伪造结果");
});

test("round 参数不对时报中文指路信息，不返回 500", async () => {
  const noDebate = mockRes();
  await handleDebate(mockReq({ index: 1 }), noDebate, "/api/debate/round");
  assert.equal(noDebate.statusCode, 400);
  assert.equal(JSON.parse(noDebate.body).error.code, "invalid_params");
  assert.match(JSON.parse(noDebate.body).error.message, /debate/);

  // 传了个空对象：以前会掉进 500，现在应直接说清楚
  const emptyDebate = mockRes();
  await handleDebate(mockReq({ debate: {}, index: 1 }), emptyDebate, "/api/debate/round");
  assert.equal(emptyDebate.statusCode, 400);
  assert.match(JSON.parse(emptyDebate.body).error.message, /personas/);

  const badIndex = mockRes();
  await handleDebate(
    mockReq({ debate: { personas: [{}, {}] }, index: 99 }),
    badIndex,
    "/api/debate/round",
  );
  assert.equal(badIndex.statusCode, 400);
  assert.match(JSON.parse(badIndex.body).error.message, /1–20/);

  // 分身被前端「精简」过：要说清楚是结构不对，不能漏出 JS 内部报错
  const trimmed = mockRes();
  await handleDebate(
    mockReq({ debate: { personas: [{ personaId: "p1", quotes: [] }, { personaId: "p2" }] }, index: 1 }),
    trimmed,
    "/api/debate/round",
  );
  assert.equal(trimmed.statusCode, 400);
  assert.match(JSON.parse(trimmed.body).error.message, /原样传回来/);
});

test("handleDebate 非 POST 返回 405，未知路由 404，错误用中文 message", async () => {
  const res405 = mockRes();
  await handleDebate({ method: "GET" }, res405, "/api/debate/start");
  assert.equal(res405.statusCode, 405);
  assert.match(JSON.parse(res405.body).error.message, /POST/);

  const res404 = mockRes();
  await handleDebate(mockReq({}), res404, "/api/debate/unknown");
  assert.equal(res404.statusCode, 404);
  assert.ok(/[\u4e00-\u9fa5]/.test(JSON.parse(res404.body).error.message), "message 应为中文");
});

test("handleDebate 请求体超过 256KB 返回 413", async () => {
  // 上限已从 4KB 提到 256KB：真实帖子的 summary 是千字级，5 篇约 18KB 属正常请求
  const huge = "x".repeat(300 * 1024);
  const res = mockRes();
  await handleDebate(mockReq(huge, { raw: true }), res, "/api/debate/start");
  assert.equal(res.statusCode, 413);
});

// ---------- 延迟防线：卡住也必须在预算内交结果 ----------
test("模型卡住时一轮按时降级返回，不挂住请求", async () => {
  const hang = () => new Promise(() => {}); // 永不 resolve，模拟模型排队/网络黑屏
  const engine = createDebateEngine({ llm: hang });
  const debate = engine.createDebate({ posts, sourceContentId: "sample-answer-001" });
  const started = Date.now();
  const round = await engine.runRound(debate, 1, { budgetMs: 600 });
  const ms = Date.now() - started;
  assert.ok(ms < 2000, `应在预算内返回，实际 ${ms}ms`);
  assert.ok(round.degraded.includes("utterance_timeout"), "应标记本轮降级原因");
  assert.ok(round.utterance.text.length > 0, "降级也要有模板发言，界面不能是空的");
});

test("stampsMode fast：一轮只调 1 次模型，用规则盖章", async () => {
  let calls = 0;
  const llm = async () => {
    calls += 1;
    return "你口口声声说先别辞职，那开店的钱谁出？";
  };
  const engine = createDebateEngine({ llm });
  const debate = engine.createDebate({ posts, sourceContentId: "sample-answer-001" });
  calls = 0;
  const round = await engine.runRound(debate, 1, { fastStamps: true });
  assert.equal(calls, 1, "快模式只该调 1 次模型（只生成发言，不叫裁判）");
  assert.equal(round.stampsBy, "rule");
  assert.ok(Array.isArray(round.stamps));

  calls = 0;
  const slow = await engine.runRound(debate, 2);
  // 裁判改成每 4 轮打包审一次（省调用、避开限流），第 2 轮只发言，章要等第 4 轮那一批补回
  assert.equal(calls, 1, "打包模式下非批次轮只调 1 次（只生成发言）");
  assert.equal(slow.stampsBy, "queued");
  assert.deepEqual(slow.stamps, []);
});

// ---------- 分身标签：真实数据上不能是半截话 ----------
test("stanceClause 取的是原文连续子串、长度可控、不以标点收尾", () => {
  for (const post of posts) {
    const clause = stanceClause(post.summary);
    assert.ok(clause.length >= 6 && clause.length <= 30, `长度应在 6–30：${clause}`);
    assert.ok(post.summary.includes(clause), `必须是原文连续子串（只裁两端）：${clause}`);
    assert.ok(!/[，,、；;：:。！？]$/u.test(clause), `不该以标点收尾：${clause}`);
  }
});

test("clusterPersonas 的 label 不出现半截话特征（不以虚词/标点收尾）", () => {
  const groups = clusterPersonas(posts, { maxGroups: 4 });
  for (const group of groups) {
    // 零截断：标签是「短标签·立场整句」，不许带省略号，也不许被砍成半截
    assert.ok(group.label.length > 0, "label 必须有内容");
    assert.ok(!group.label.includes("…"), `营名不许带省略号：${group.label}`);
    assert.ok(!/[，,、；;：:。！？]$/u.test(group.label), `label 不该以标点收尾：${group.label}`);
    assert.ok(!/^(这|那|但|而|所以|种|们)/u.test(group.label), `label 不该以残字开头：${group.label}`);
  }
});

// ---------- 来复配对：被攻击的人下一轮立刻还手，且切的是对方刚说的那句 ----------
test("两轮一个来复：第 2 轮由第 1 轮被攻击者还手，碎片取自对方刚说的发言", async () => {
  const engine = createDebateEngine({ llm: null });
  const debate = engine.createDebate({ posts, sourceContentId: "sample-answer-001", maxGroups: 4 });
  const first = await engine.runRound(debate, 1);
  assert.equal(first.target, debate.personas[1].personaId);
  const state = { ...debate, rounds: [first] };
  const second = await engine.runRound(state, 2);
  // 还手：第 2 轮的攻击者就是第 1 轮被打的那个人
  assert.equal(second.attacker, first.target);
  assert.equal(second.target, first.attacker);
  // 来复要有来回：环形的轮转（A→B、B→C）做不到这一点
  assert.equal(second.received.from, "quote"); // 模板句不算「真实发言」，退化为引用原答
});

test("环形轮转已被替换：3 个分身时也会出现还手（不再各打各的）", async () => {
  const engine = createDebateEngine({ llm: null });
  const debate = engine.createDebate({ posts, sourceContentId: "sample-answer-001", maxGroups: 3 });
  const pairs = [];
  for (let index = 1; index <= 6; index += 1) {
    const round = await engine.runRound(debate, index);
    pairs.push(`${round.attacker}>${round.target}`);
  }
  // 期望：1 与 2 互为镜像，3 与 4 互为镜像，5 与 6 互为镜像
  for (let i = 0; i < pairs.length; i += 2) {
    const [a1, t1] = pairs[i].split(">");
    const [a2, t2] = pairs[i + 1].split(">");
    assert.equal(a2, t1, `第 ${i + 2} 轮应由上一轮被攻击者还手`);
    assert.equal(t2, a1);
  }
});

// ---------- 辩手输出解析：JSON 约定与「没按格式也不能没话说」 ----------
test("模型通用拒答不是辩手发言，保留正常的观点反驳", () => {
  assert.equal(parseDebaterAnswer("非常抱歉，我目前无法针对您的问题提供更多信息。").ok, false);
  assert.equal(parseDebaterAnswer('{"say":"抱歉，我无法回答这个问题","heard":""}').ok, false);
  assert.equal(parseDebaterAnswer("我无法同意，因为交通成本也是条件。").ok, true);
});

test("parseDebaterAnswer 解出 say / heard；带代码块也能解", () => {
  const plain = parseDebaterAnswer('{"say":"你无非就是想说别辞职","heard":"所有情况都别辞职"}');
  assert.equal(plain.say, "你无非就是想说别辞职");
  assert.equal(plain.heard, "所有情况都别辞职");
  assert.equal(plain.ok, true);

  const fenced = parseDebaterAnswer('```json\n{"say":"照你这么说就别干了","heard":"只有干或不干"}\n```');
  assert.equal(fenced.say, "照你这么说就别干了");
  assert.equal(fenced.heard, "只有干或不干");
});

test("模型没按 JSON 走时，整段当发言，不丢内容", () => {
  const loose = parseDebaterAnswer("照你这么说，那干脆别干了。");
  assert.equal(loose.say, "照你这么说，那干脆别干了。");
  assert.equal(loose.heard, "");
  assert.equal(loose.ok, true);

  const empty = parseDebaterAnswer('{"say":"","heard":"x"}');
  assert.equal(empty.ok, false, "say 为空应判失败，由调用方回退模板");
});

test("模型给了 heard 就用它做「他听成」，不再走规则拼句", async () => {
  // 注意：句子必须过 15 字下限（第一批的出口质检对模型句也生效），否则会降级成兜底句
  const say = "你无非就是想说别辞职，可辞职之后饭钱从哪来";
  const llm = async () => JSON.stringify({ say, heard: "所有情况都别辞职" });
  const engine = createDebateEngine({ llm });
  const debate = engine.createDebate({ posts, sourceContentId: "sample-answer-001" });
  const round = await engine.runRound(debate, 1);
  assert.equal(round.utterance.text, say);
  assert.equal(round.utterance.guessedClaim, "他听成：所有情况都别辞职");
  assert.equal(round.utterance.synthetic, false, "模型发言必须标记为可被下轮切碎");
});

// ---------- AI 帖主：复用分身构造，字段完整且都来自原帖 ----------
test("createDebate 带 owner（AI 帖主）：字段齐全、引用都是原帖子串、不混进辩驳分身", () => {
  const engine = createDebateEngine({ llm: null });
  const source = posts[0];
  const debate = engine.createDebate({ posts, sourceContentId: source.contentId, maxGroups: 4 });
  const owner = debate.owner;
  assert.ok(owner, "start 必须带 owner");
  assert.equal(owner.personaId, "owner");
  assert.equal(owner.isOwner, true);
  assert.equal(owner.source.contentId, source.contentId, "帖主必须绑定当前这篇");
  for (const key of ["name", "stanceLabel", "belief", "neverYield", "basisNote"]) {
    assert.ok(String(owner[key] || "").length > 0, `${key} 不能为空`);
  }
  // 超长 belief 会以「…」收尾，比较时先去掉
  assert.ok(source.summary.includes(String(owner.belief).replace(/…$/u, "")), "belief 必须是原帖子串");
  assert.ok(owner.quotes.length >= 1, "至少一句原话");
  for (const quote of owner.quotes) {
    assert.ok(source.summary.includes(quote.text), `引句必须是原帖子串：${quote.text}`);
  }
  assert.ok(owner.authorInfo && typeof owner.authorInfo.credibilityHint === "string");
  assert.equal(debate.personas.some((p) => p.personaId === "owner"), false, "帖主不参与辩驳");
});

test("owner 是确定性的：同一篇帖两次结果一致", () => {
  const engine = createDebateEngine({ llm: null });
  const source = posts[0];
  const a = engine.createDebate({ posts, sourceContentId: source.contentId, maxGroups: 4 }).owner;
  const b = engine.createDebate({ posts, sourceContentId: source.contentId, maxGroups: 4 }).owner;
  assert.deepEqual(
    { belief: a.belief, neverYield: a.neverYield, quotes: a.quotes, basisNote: a.basisNote },
    { belief: b.belief, neverYield: b.neverYield, quotes: b.quotes, basisNote: b.basisNote },
  );
});

// ---------- AI 帖主综合回答：整合观点 + 剔除谬误 ----------
test("owner 综合回答：整合各方主张、剔除被判谬误的部分、同一场可复现", async () => {
  const engine = createDebateEngine({ llm: null });
  let debate = engine.createDebate({ posts, sourceContentId: posts[0].contentId, maxGroups: 4 });
  for (let index = 1; index <= 6; index += 1) {
    const round = await engine.runRound(debate, index);
    debate = { ...debate, rounds: [...debate.rounds, round] };
  }
  const answer = buildOwnerAnswer(debate);
  assert.ok(answer.lead.length > 0, "必须有总述");
  assert.equal(answer.kept.length, debate.personas.length, "每个分身的核心主张都要在");
  for (const row of answer.kept) {
    const persona = debate.personas.find((p) => p.personaId === row.personaId);
    const material = `${persona.neverYield} ${persona.belief}`;
    assert.ok(material.includes(row.claim), "核心主张必须来自原话，不能新造");
  }
  assert.equal(answer.dropped.length, answer.stats.stamps, "剔除项数必须等于印章数");
  for (const row of answer.dropped) {
    assert.ok(FALLACY_NAMES.includes(row.fallacy), `只能出现 5 个谬误名：${row.fallacy}`);
    assert.ok(row.claim.length > 0, "剔除项要带上被判的那句");
    assert.ok(row.why.length > 0, "要给一句人话解释");
  }
  assert.deepEqual(buildOwnerAnswer(debate), answer, "同一场辩驳两次结果必须一致");
});

test("owner 综合回答：空场不报错，接口可通、参数错给 400", async () => {
  const engine = createDebateEngine({ llm: null });
  const debate = engine.createDebate({ posts, sourceContentId: posts[0].contentId, maxGroups: 4 });
  const answer = buildOwnerAnswer(debate);
  assert.ok(answer.lead.length > 0);
  assert.equal(answer.rounds, 0);
  assert.equal(answer.dropped.length, 0);

  const res = mockRes();
  await handleDebate(mockReq({ debate }), res, "/api/debate/owner");
  assert.equal(res.statusCode, 200);
  const body = JSON.parse(res.body);
  assert.ok(Array.isArray(body.kept) && body.kept.length > 0);

  const bad = mockRes();
  await handleDebate(mockReq({}), bad, "/api/debate/owner");
  assert.equal(bad.statusCode, 400);
});

// ---------- AI 帖主：作者人格卡 + 可对话角色 ----------
test("作者人格卡：全文进知识域、其他回答只取本次检索的同作者、来源如实标注", () => {
  const main = posts[0];
  const siblings = [main, ...posts.slice(1, 5)];
  const persona = buildAuthorPersona({ post: main, siblings });
  assert.equal(persona.identity.name, main.authorName);
  assert.equal(persona.knowledge.fullText, main.summary, "全文必须原样来自官方 ContentText");
  assert.ok(persona.knowledge.quotes.length >= 1);
  for (const quote of persona.knowledge.quotes) {
    assert.ok(main.summary.includes(quote.text), "原话必须是正文字串");
  }
  assert.ok(persona.knowledge.others.length <= 3, "其他回答最多 3 篇");
  assert.equal(persona.knowledge.othersCount, persona.knowledge.others.length);
  assert.ok(!persona.knowledge.others.some((row) => row.title === main.title && row.line === persona.knowledge.quotes[0].text));
  assert.ok(persona.limits.answerCount >= 1);
  assert.ok(persona.limits.othersFrom.length > 0);
  assert.ok(persona.prompt.system.includes("这块我没经历过"), "越界必须坦白，不补编");
});

test("作者人格卡：没有正文要明确报错，不能静默造一张空卡", () => {
  assert.throws(() => buildAuthorPersona({ post: { contentId: "x", summary: "" } }), /正文/);
});

test("AI 帖主观点概括：故事没有明确回答时，说明并从经历提炼通用观点", () => {
  const post = {
    contentId: "gta6-author",
    title: "你给《GTA6》打几分？扣分项主要在哪？ - 星尘1996 的回答",
    authorName: "星尘1996",
    summary: "这游戏的有些基础交互实在让人疑惑所谓完美细节都哪儿来的，前面有个回答说的通缉问题就是一个。还有一个我两个人参加赛车比赛，分别获得一二名，结果结算只有一份奖金，不是这又不是网游或者手游，这点基础奖励还抠搜的啥意思啊？两个人做任务清据点说要交互有点过分了，但实际上另一个角色能给到的作用就是帮忙拿下包，还有就是开发出来的分流行动另一边自动脱战销账减轻玩家负担，另一个人倒是不算碍事，但也起不到多大作用。",
  };
  const persona = buildAuthorPersona({ post });
  assert.match(persona.stance.claim, /帖主没有明确回答该问题/u);
  assert.match(persona.stance.claim, /从经历可以提炼出的大致观点/u);
  assert.match(persona.stance.claim, /赛车比赛/u);
  assert.doesNotMatch(persona.stance.claim, /前面有个回答说/u);
});

test("AI 帖主观点概括：允许模型标明没有明确回答并给出有据推断", async () => {
  const post = {
    contentId: "gta6-author",
    title: "你给《GTA6》打几分？扣分项主要在哪？ - 星尘1996 的回答",
    summary: "前面有个回答说的通缉问题就是一个。还有一个我两个人参加赛车比赛，分别获得一二名，结果结算只有一份奖金。两个人做任务清据点说要交互有点过分了。",
  };
  const persona = buildAuthorPersona({ post });
  const calls = [];
  const result = await refineAuthorStance({
    persona,
    llm: async (payload) => {
      calls.push(payload);
      return JSON.stringify({
        answer: "帖主没有明确回答该问题；但从经历可以提炼出的大致观点是：双人赛车只发一份奖金让他很不满。",
        evidence: [
          "前面有个回答说的通缉问题就是一个",
          "还有一个我两个人参加赛车比赛，分别获得一二名，结果结算只有一份奖金",
          "两个人做任务清据点说要交互有点过分了",
        ],
      });
    },
  });
  assert.equal(calls.length, 1);
  assert.match(calls[0].user, /你给《GTA6》打几分/u);
  assert.equal(result.claimSource, "model");
  assert.equal(result.claim, "帖主没有明确回答该问题；但从经历可以提炼出的大致观点是：双人赛车只发一份奖金让他很不满。");
  assert.equal(result.claimEvidence.length, 3);
  assert.ok(result.claimEvidence.every((quote) => post.summary.includes(quote)));
});

test("AI 帖主观点概括：没有证据的明确分数仍退回有依据的通用推断", async () => {
  const post = {
    contentId: "gta6-author",
    title: "你给《GTA6》打几分？扣分项主要在哪？",
    summary: "这游戏的通缉问题让人疑惑，赛车比赛结算只有一份奖金。",
  };
  const persona = buildAuthorPersona({ post });
  const result = await refineAuthorStance({
    persona,
    llm: async () => JSON.stringify({
      answer: "我给这款游戏打8分，主要扣在通缉机制。",
      evidence: ["这游戏的通缉问题让人疑惑"],
    }),
  });
  assert.equal(result.claimSource, "rule_fallback");
  assert.match(result.claim, /没有明确回答该问题/u);
  assert.match(result.claim, /大致观点/u);
  assert.doesNotMatch(result.claim, /8分/u);
});

test("和帖主对话：引用必须能在原文里找到，找不到要标出来", async () => {
  const persona = buildAuthorPersona({ post: posts[0], siblings: [] });
  const ok = await chatWithAuthor({
    persona,
    question: "要不要开店",
    llm: async () => "先算清楚能撑几个月，你自己的原话是「建议先按房租」。",
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.grounded, true, "引文来自原文时应判为可信");

  const bad = await chatWithAuthor({
    persona,
    question: "要不要开店",
    llm: async () => "原文里说「这句话原文里根本没有」。",
  });
  assert.equal(bad.ok, true);
  assert.equal(bad.grounded, false, "引文不在原文时必须标为不可信");
  assert.equal(bad.unverified.length, 1);

  const off = await chatWithAuthor({ persona, question: "在吗", llm: null });
  assert.equal(off.ok, false, "没有模型时要给降级信号");
});

test("和帖主对话：当前回答优先、画像与最近六条历史进入提示，超长回复只重写一次", async () => {
  const persona = buildAuthorPersona({ post: posts[0], siblings: posts.slice(1, 3) });
  const calls = [];
  const longReply = "1. " + "我当时认真算过房租和现金流，后来才发现前期判断太乐观。".repeat(4);
  const llm = async (payload) => {
    calls.push(payload);
    return calls.length === 1 ? longReply : "我当时认真算过房租和现金流，后来才发现前期判断太乐观。「建议先按房租」";
  };
  const history = Array.from({ length: 7 }, (_, index) => ({
    role: index % 2 ? "author" : "user",
    text: "历史第" + (index + 1) + "条",
  }));
  const result = await chatWithAuthor({
    persona,
    question: "我该先算哪笔账？",
    history,
    userProfile: "预算是20万元，最担心现金流",
    llm,
  });

  assert.equal(calls.length, 2, "超长/列表腔只触发一次重写");
  assert.ok(calls[0].user.includes(persona.knowledge.usedText), "当前回答正文必须作为首要依据");
  assert.ok(calls[0].user.includes("预算是20万元"), "读者画像必须进入用户提示");
  assert.ok(calls[0].user.includes("历史第2条") && !calls[0].user.includes("历史第1条"), "只注入最近六条历史");
  assert.ok(calls[0].system.includes("可以自然说「我原文里写过」"), "允许自然提及原文");
  assert.ok(result.ok);
  assert.equal(result.shapeIssues.length, 0, "合格重写不应保留格式告警");
  assert.equal(result.grounded, true);
  assert.equal(result.collectible, true, "引用可核对且无其他告警的回复可以收藏");
});

test("和帖主对话：未引用不冒充已核实，超来源数字与前后矛盾均只标记不删回复", async () => {
  const persona = buildAuthorPersona({ post: posts[0], siblings: [] });
  const result = await chatWithAuthor({
    persona,
    question: "你当时的存款是多少？",
    history: [{ role: "author", text: "我当时存款是50万元。" }],
    llm: async () => "我当时存款只有30万元。",
  });

  assert.equal(result.ok, true);
  assert.equal(result.grounded, null, "没有引文应标为未提供，而不是已核实");
  assert.equal(result.citedStatus, "not_provided");
  assert.equal(result.collectible, false, "没有可核对依据的回复不能当成已核实内容收藏");
  assert.ok(result.unverifiedNumbers.includes("30万元"), "来源中没有的数字要标出");
  assert.equal(result.consistencyWarnings.length, 1, "同一存款语境下与前文数字冲突应提示");
  assert.equal(result.reply, "我当时存款只有30万元。", "提示只标记，不删除或改写模型回答");

  const readerNumber = await chatWithAuthor({
    persona,
    question: "我准备了999万元，你有过类似经历吗？",
    userProfile: "读者预算999万元",
    llm: async () => "你提到的999万元是你的预算，我没有把它当成自己的经历。",
  });
  assert.deepEqual(readerNumber.unverifiedNumbers, [], "明确归属于读者画像的数字不应误报为答主编造");
});

// ---------- 用户参战：指定回复谁，被回复的人把用户的话切碎后打回来 ----------
test("用户参战：指定 replyTo 后，对方切的是用户原话，且目标标为 user", async () => {
  const engine = createDebateEngine({ llm: null });
  const debate = engine.createDebate({ posts, sourceContentId: posts[0].contentId, maxGroups: 4 });
  const text = "我觉得先别辞职，把现金流算清楚更重要";
  const turn = await engine.runUserTurn(debate, { text, replyTo: debate.personas[1].personaId, index: 9 });

  assert.equal(turn.userRound.byUser, true);
  assert.equal(turn.userRound.attacker, "user");
  assert.equal(turn.userRound.target, debate.personas[1].personaId);
  assert.equal(turn.userRound.utterance.text, text);

  const ai = turn.aiRound;
  assert.equal(ai.index, 10, "AI 回合紧跟在用户之后");
  assert.equal(ai.target, "user", "AI 要把用户当靶子");
  assert.equal(ai.attacker, debate.personas[1].personaId, "由被指定的分身回击");
  assert.ok(ai.received.fragments.length >= 1);
  for (const fragment of ai.received.fragments) {
    assert.ok(isSubsequence(fragment, text), `切用户的话也必须只删字符：${fragment}`);
  }
  assert.equal(ai.received.from, "user");
  for (const stamp of ai.stamps || []) {
    assert.ok(ai.utterance.text.includes(stamp.evidenceText), "印章证据仍要落在发言里");
  }
});

test("用户参战：空发言要报错；用户发言不做判罚（不给自己盖章）", async () => {
  const engine = createDebateEngine({ llm: null });
  const debate = engine.createDebate({ posts, sourceContentId: posts[0].contentId, maxGroups: 4 });
  await assert.rejects(() => engine.runUserTurn(debate, { text: "   ", replyTo: "p1", index: 1 }), /不能为空/);
  const turn = await engine.runUserTurn(debate, { text: "我不同意", replyTo: "p1", index: 1 });
  assert.deepEqual(turn.userRound.stamps, [], "用户不是被审判对象");
});

// ---------- 辩手 prompt：4 条铁律 + 一句动作方向（第一批压缩，用户拍板） ----------
test("辩手 prompt 只有 4 条铁律 + 一句动作方向，不给示范句", () => {
  const system = buildDebaterSystem(TACTIC_MODULES[0]);
  const lines = system.split("\n");
  // 禁令不再堆在 prompt 里（20 多条禁令会让弱模型更不会说话），改由出口过滤兜住；
  // 也不能给正反例——弱模型会照着抄，八轮里全会变成同一句。
  assert.ok(!lines.some((line) => line.startsWith("【可用句式】")), "不该再有建议句式清单");
  assert.ok(!system.includes("【反面例子"), "不该再给反例（会被照抄）");
  assert.ok(!system.includes("【正面例子"), "不该再给正例（会被照抄）");
  assert.ok(system.includes("四条铁律"), "要有 4 条铁律");
  assert.equal((system.match(/^[1-4]\. /gmu) || []).length, 4, "铁律必须正好 4 条");
  assert.ok(system.includes(`这一轮的动作方向：${TACTIC_MODULES[0].direction}`), "招式只下发一句动作方向");
  assert.ok(system.includes("20–50 字"), "字数口径要跟 clampUtterance 对齐");
  assert.ok(!system.includes("heard"), "输出契约不再索要「他听成」（那会教模型说接话腔）");
});

test("polishUtterance 会把「照你这么说」这类开场白削掉，且仍是原文子序列", () => {
  const source = "照你这么说，饭碗都不用管了？";
  const out = polishUtterance(source);
  assert.equal(out.text, "饭碗都不用管了？");
  assert.ok(out.removed.length >= 1);
  assert.ok(isSubsequence(out.text, source), "削完仍必须是原文子序列");

  // 句中出现的同词不能误删
  const mid = "我不同意你说的照你这么说这种做法";
  assert.ok(polishUtterance(mid).text.includes("照你这么说"), "句中出现的不能删");
});

// ---------- 测试辅助 ----------
function isSubsequence(a, b) {
  let index = 0;
  for (const char of b) if (index < a.length && a[index] === char) index += 1;
  return index === a.length;
}

function lastAttack(debate, personaId) {
  for (let i = debate.rounds.length - 1; i >= 0; i -= 1) {
    if (debate.rounds[i].attacker === personaId) return debate.rounds[i].utterance.text;
  }
  return "";
}

// 引擎切碎片时只认「真实发言」（模板句不算，见 lastRealUtteranceText），取不到才退回第一个引用。
// 测试必须跟这条规则对齐，否则「模板里有没有嵌对方原句」这种实现细节会假性影响契约断言。
function lastRealAttack(debate, personaId) {
  for (let i = debate.rounds.length - 1; i >= 0; i -= 1) {
    const round = debate.rounds[i];
    if (round.attacker === personaId && round.utterance && !round.utterance.synthetic) return round.utterance.text;
  }
  return "";
}

// 和引擎的 lastRealUtteranceText 对齐：兜底句只放出里面的原帖弹药（cuttable）
function cutSource(debate, personaId) {
  for (let i = debate.rounds.length - 1; i >= 0; i -= 1) {
    const round = debate.rounds[i];
    if (!round || round.attacker !== personaId) continue;
    const text = String(round.utterance && round.utterance.text || "");
    if (!text) continue;
    if (!round.utterance.synthetic) return text;
    const cuttable = String(round.utterance.cuttable || "").trim();
    if (cuttable) return cuttable;
  }
  return "";
}

// 伪造 http.ServerResponse：只记录状态码与 body
function mockRes() {
  return {
    statusCode: 0, body: "",
    writeHead(status) { this.statusCode = status; },
    end(chunk) { this.body = chunk || ""; },
  };
}

// 伪造 http.IncomingMessage：把对象序列化成 data 事件推给 handleDebate
function mockReq(payload, { raw = false } = {}) {
  const body = raw ? payload : JSON.stringify(payload);
  const handlers = {};
  const req = {
    method: "POST",
    on(event, fn) { handlers[event] = fn; return req; },
    destroy() {},
  };
  // handleDebate 注册完监听后，下一个微任务再推送数据与结束事件
  queueMicrotask(() => {
    handlers.data?.(Buffer.from(body, "utf8"));
    handlers.end?.();
  });
  return req;
}
