// AI 帖主 · 综合回答（Owner Synthesis）
//
// 它解决的问题：一场辩驳结束后，用户要的不是「四个人各说各话的记录」，
// 而是一份**把各方能站住的部分合起来、把讨论中被判为站不住的部分剔掉**的完整认识。
//
// 数据全部来自已有产物，不新造事实：
//   · persona.belief / neverYield / quotes  —— 未被碎片化的原话（子串校验过的）
//   · digest.stamps                          —— 哪一轮、谁、哪个谬误、原句
//   · digest.standpoints / takeaways         —— 每轮重申与已提炼结论
//   · round.received.fragments               —— 只用来解释"为什么会被误读"，不直接展示
//
// 纯规则、确定性、0 次模型调用；同一场辩驳跑两次结果一致。

import { buildDigest } from "./digest.js";
import { describeFallacy } from "./fallacies.js";

// 条件句：如果…，就…；前提是…；在…情况下…
const CONDITION_PATTERNS = [
  /(?:如果|要是|假如|倘若)(.{4,36}?)[，,](.{4,48})/u,
  /(?:前提是|关键是)(.{4,36})/u,
  /在(.{2,14}?)(?:的情况下|的前提下|的时候)[，,](.{4,48})/u,
];

// 明确对立的词对：只有"A 方说 X、B 方说 not-X"才算真的对立，
// 早先那版用「含否定词/含主张词」判，结果把「看条件」和「别一刀切」也判成对立，噪声太大。
const OPPOSITES = [
  ["应该", "不该"], ["值得", "不值得"], ["有用", "没用"], ["重要", "不重要"],
  ["可以", "不可以"], ["必须", "没必要"], ["建议", "不建议"], ["先", "别急"], ["考研", "不考研"],
];

function opposes(aText, bText) {
  for (const [x, y] of OPPOSITES) {
    if (aText.includes(x) && !aText.includes(y) && bText.includes(y) && !bText.includes(x)) return true;
    if (bText.includes(x) && !bText.includes(y) && aText.includes(y) && !aText.includes(x)) return true;
  }
  return false;
}

// 被判为谬误的"证据句"里，纯连接词不是主张，不能进结论
const EVIDENCE_JUNK = /^(换言之|换句话说|但是|所以|而且|总之|简单说|也就是说)/u;

function textOf(value) {
  return typeof value === "string" ? value.trim() : "";
}

// 连续 n 字短语（中文不需要分词，n-gram 足够做"共同关键词"）
function grams(text, n) {
  const set = new Set();
  const clean = textOf(text).replace(/[\s，,。！？；：、（）()「」“”"']/gu, "");
  for (let i = 0; i + n <= clean.length; i += 1) set.add(clean.slice(i, i + n));
  return set;
}

function overlapCount(a, b, n) {
  const left = grams(a, n);
  if (left.size === 0) return 0;
  let hit = 0;
  for (const gram of grams(b, n)) if (left.has(gram)) hit += 1;
  return hit;
}

// 找出「多人共同承认」的关键短语：n 从长到短，取包含关系去重
function consensusPhrases(personas, n = 4) {
  const counts = new Map();
  for (const persona of personas) {
    const seen = grams(`${persona.belief} ${persona.neverYield || ""}`, n);
    for (const gram of seen) counts.set(gram, (counts.get(gram) || 0) + 1);
  }
  const shared = [...counts.entries()]
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
    .map(([gram]) => gram);
  const picked = [];
  for (const gram of shared) {
    if (picked.some((kept) => kept.includes(gram) || gram.includes(kept))) continue;
    picked.push(gram);
    if (picked.length >= 3) break;
  }
  return picked;
}

// 从原话里抽"条件 → 结论"，这是"全面认识"的关键：不同条件下答案不同
function conditionClauses(persona) {
  const pool = [persona.belief, persona.neverYield, ...(persona.quotes || []).map((q) => q.text)];
  const rows = [];
  for (const raw of pool) {
    const text = textOf(raw);
    if (!text) continue;
    for (const pattern of CONDITION_PATTERNS) {
      const match = pattern.exec(text);
      if (!match) continue;
      const when = textOf(match[1]);
      const then = textOf(match[2] || "");
      if (!when || when.length < 2) continue;
      rows.push({ when, then, personaId: persona.personaId, name: persona.name });
      break;
    }
  }
  return rows;
}

// 主函数：把一场辩驳收敛成一份综合回答
export function buildOwnerAnswer(debate) {
  const personas = (Array.isArray(debate?.personas) ? debate.personas : []).filter(Boolean);
  const rounds = (Array.isArray(debate?.rounds) ? debate.rounds : []).slice();
  const digest = buildDigest(debate);
  const byPersona = new Map(personas.map((p) => [p.personaId, p]));

  // ① 各方核心主张（原话，未经碎片化）
  const kept = personas.map((persona) => ({
    personaId: persona.personaId,
    name: persona.name,
    stance: textOf(persona.stanceLabel),
    claim: textOf(persona.neverYield) || textOf(persona.belief),
    belief: textOf(persona.belief),
    sourceTitle: textOf(persona.source?.title),
    sourceUrl: textOf(persona.source?.url),
  }));

  // ② 讨论中被判为站不住的部分：印章定位到原句 + 是谁说的
  const dropped = (digest.stamps || []).map((stamp) => {
    const round = rounds.find((item) => Number(item.index) === Number(stamp.round));
    const persona = byPersona.get(stamp.personaId);
    return {
      round: stamp.round,
      personaId: stamp.personaId,
      name: persona ? persona.name : stamp.personaId,
      fallacy: stamp.fallacy,
      claim: textOf(stamp.evidenceText),
      why: describeFallacy(stamp.fallacy),
      fullText: textOf(round?.utterance?.text),
    };
  }).filter((row) => row.claim.length >= 4 && !EVIDENCE_JUNK.test(row.claim))
    .filter((row, i, all) => all.findIndex((x) => x.claim === row.claim) === i);

  // ③ 多人共同承认的
  const shared = consensusPhrases(personas, 4);
  const consensus = shared.map((phrase) => ({
    text: phrase,
    from: personas
      .filter((p) => `${p.belief} ${p.neverYield || ""}`.includes(phrase))
      .map((p) => p.personaId),
  }));

  // ④ 仍然没谈拢的：一方偏否定、一方偏主张，且共同词很少
  const openPoints = [];
  for (let i = 0; i < personas.length; i += 1) {
    for (let j = i + 1; j < personas.length; j += 1) {
      const a = personas[i];
      const b = personas[j];
      const aText = `${a.belief} ${a.neverYield || ""}`;
      const bText = `${b.belief} ${b.neverYield || ""}`;
      if (!opposes(aText, bText)) continue;
      if (overlapCount(aText, bText, 3) >= 4) continue; // 说的其实是同一件事
      openPoints.push({
        a: { personaId: a.personaId, name: a.name, claim: textOf(a.neverYield) || textOf(a.belief) },
        b: { personaId: b.personaId, name: b.name, claim: textOf(b.neverYield) || textOf(b.belief) },
        reason: `${a.name} 与 ${b.name} 的落点相反：一方在讲条件与风险，一方在讲该不该做`,
      });
      if (openPoints.length >= 3) break;
    }
    if (openPoints.length >= 3) break;
  }

  // ④b 关注点不同：落点几乎不重合（不要求字面反义，只说明他们谈的不是同一件事）
  const differences = [];
  for (let i = 0; i < personas.length; i += 1) {
    for (let j = i + 1; j < personas.length; j += 1) {
      const a = personas[i];
      const b = personas[j];
      const aText = `${a.belief} ${a.neverYield || ""}`;
      const bText = `${b.belief} ${b.neverYield || ""}`;
      if (overlapCount(aText, bText, 4) > 1) continue; // 说的是同一件事
      differences.push({
        a: { personaId: a.personaId, name: a.name, focus: textOf(a.stanceLabel) || textOf(a.belief) },
        b: { personaId: b.personaId, name: b.name, focus: textOf(b.stanceLabel) || textOf(b.belief) },
      });
      if (differences.length >= 3) break;
    }
    if (differences.length >= 3) break;
  }

  // ⑤ 看条件：同一问题在不同条件下答案不同
  const conditions = personas
    .flatMap((persona) => conditionClauses(persona))
    .slice(0, 4);

  // 没有字面共同表述时，用"都同意要分条件"当共同点（这是从 conditions 推出来的，不是编的）
  if (consensus.length === 0 && conditions.length > 0) {
    consensus.push({
      text: "答案取决于具体条件，不是一刀切",
      from: [...new Set(conditions.map((row) => row.personaId))],
    });
  }

  // ⑥ 一句总述（规则拼装，不编事实）
  const pieces = [];
  if (kept.length) pieces.push(`${kept.length} 位答主在同一个问题上给出了可核对的原话`);
  if (dropped.length) pieces.push(`讨论中 ${dropped.length} 处说法被判为逻辑谬误，已从结论里剔除`);
  if (consensus.length) pieces.push(`共同承认的部分是「${consensus[0].text}」`);
  if (conditions.length && !consensus.some((row) => row.text.startsWith("答案取决于"))) {
    pieces.push(`答案取决于条件（例如：${conditions[0].when}）`);
  }
  const lead = pieces.length
    ? `${textOf(debate?.topicQuery) ? `关于「${textOf(debate.topicQuery)}」，` : ""}${pieces.join("；")}。`
    : "这场讨论还没产出可合并的结论。";

  return {
    debateId: textOf(debate?.debateId),
    topicQuery: textOf(debate?.topicQuery),
    sourceContentId: textOf(debate?.sourceContentId),
    rounds: rounds.length,
    lead,
    kept,
    dropped,
    consensus,
    openPoints,
    differences,
    conditions,
    sources: kept.map((row) => ({
      personaId: row.personaId,
      name: row.name,
      title: row.sourceTitle,
      url: row.sourceUrl,
    })),
    stats: {
      personas: personas.length,
      rounds: rounds.length,
      stamps: dropped.length,
      kept: kept.length,
      dropped: dropped.length,
      consensus: consensus.length,
      openPoints: openPoints.length,
      differences: differences.length,
      conditions: conditions.length,
    },
  };
}

// ===================== 第四幕：AI 思辨总结（1 次模型调用） =====================
const ACT4_SYSTEM = [
  "你是知探的圆桌思辨总结官。请通读整场辩驳的各方原帖依据与全部交锋记录，经由真正思考，替读者提炼一份高信息密度、可辅助决策的总结。",
  "",
  "硬原则：",
  "1. 绝不和稀泥、绝不写「各有道理/因人而异」之类的空话，也绝不替读者硬判「谁赢了」。",
  "2. 所有具体事实与依据必须忠于场上原帖和对话记录，绝不编造新案例或新数据。",
  "3. personaId / from / sides 只能填写材料里真实存在的分身编号（如 p1、p2）。",
  "4. 重点挖出「分歧背后的本质变量」和「什么具体条件下该倾向哪一派」。",
  "",
  "严格只输出一个 JSON 对象，不要 markdown 代码块或额外解释：",
  '{"lead":"1-2句核心洞察（40-100字）","consensus":[{"text":"共同底线或前提","from":["p1","p2"]}],"coreDisagreements":[{"topic":"核心分歧点","essence":"分歧背后的本质变量","sides":["p1","p2"]}],"decisionBoundaries":[{"condition":"如果读者满足某具体条件","recommendation":"更应参考的思路与理由","personaId":"p1"}],"openQuestions":[{"question":"场上尚未覆盖的关键待核实问题","why":"为什么决定选择前要先弄清"}]}',
].join("\n");

function buildAct4UserPrompt(debate) {
  const personas = (Array.isArray(debate?.personas) ? debate.personas : []).filter(Boolean);
  const rounds = (Array.isArray(debate?.rounds) ? debate.rounds : []).filter(Boolean);
  const byId = new Map(personas.map((p) => [p.personaId, p]));
  const lines = [
    `主问题：${textOf(debate?.topicQuery) || "未命名话题"}`,
  ];
  if (textOf(debate?.scenario)) {
    lines.push(`读者情景问卷：${textOf(debate.scenario).slice(0, 400)}`);
  }
  lines.push("", "【各分身及其原帖依据】");
  for (const p of personas) {
    const summary = textOf(p.source?.summary).replace(/\s+/gu, " ").slice(0, 320);
    const stance = textOf(p.headline || p.claim || p.stanceLabel || p.belief);
    lines.push(`- ${p.personaId}（${p.name}｜立场：${stance}｜原帖：《${textOf(p.source?.title)}》）：${summary}`);
  }
  lines.push("", "【全场交锋记录】");
  for (const round of rounds.slice(-16)) {
    const text = textOf(round?.utterance?.text);
    if (!text) continue;
    if (round.byUser) {
      const target = byId.get(round.target);
      lines.push(`第 ${round.index} 轮 [读者插话 → ${target ? `${target.personaId} ${target.name}` : round.target}]：${text}`);
    } else {
      const att = byId.get(round.attacker);
      const tgt = round.target === "user" ? { personaId: "user", name: "读者" } : byId.get(round.target);
      const tag = round.utterance?.synthetic ? "（原帖摘录）" : "";
      lines.push(`第 ${round.index} 轮 [${att ? `${att.personaId} ${att.name}` : round.attacker} → ${tgt ? `${tgt.personaId} ${tgt.name}` : round.target}]${tag}：${text}`);
    }
  }
  lines.push("", "请基于以上完整讨论，输出第四幕结构化思辨总结 JSON。");
  return lines.join("\n");
}

function parseJsonObject(raw) {
  if (typeof raw !== "string" || !raw.trim()) return null;
  const cleaned = raw.replace(/```(?:json)?/giu, "").replace(/```/gu, "").trim();
  try {
    const parsed = JSON.parse(cleaned);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/u);
    if (match) {
      try {
        const parsed = JSON.parse(match[0]);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
      } catch {
        return null;
      }
    }
  }
  return null;
}

function normalizeAct4(parsed, personas) {
  if (!parsed || typeof parsed !== "object") return null;
  const byId = new Map(personas.map((p) => [p.personaId, p]));
  const validIds = (arr) => (Array.isArray(arr) ? [...new Set(arr.map((id) => textOf(id)).filter((id) => byId.has(id)))] : []);
  const lead = textOf(parsed.lead).slice(0, 220);

  const consensus = (Array.isArray(parsed.consensus) ? parsed.consensus : [])
    .map((item) => {
      const text = textOf(typeof item === "string" ? item : item?.text).slice(0, 140);
      if (text.length < 4) return null;
      const from = validIds(item?.from);
      return {
        text,
        from: from.length ? from : personas.map((p) => p.personaId),
      };
    })
    .filter(Boolean)
    .slice(0, 3);

  const coreDisagreements = (Array.isArray(parsed.coreDisagreements) ? parsed.coreDisagreements : [])
    .map((item) => {
      const topic = textOf(item?.topic).slice(0, 60);
      const essence = textOf(item?.essence || item?.text).slice(0, 180);
      if (!topic && essence.length < 6) return null;
      const sideIds = validIds(item?.sides);
      const sides = sideIds.map((id) => {
        const p = byId.get(id);
        return {
          personaId: p.personaId,
          name: p.name,
          stance: textOf(p.headline || p.stanceLabel || p.belief),
          sourceTitle: textOf(p.source?.title),
          sourceUrl: textOf(p.source?.url),
        };
      });
      return { topic: topic || "核心分歧", essence: essence || topic, sides };
    })
    .filter(Boolean)
    .slice(0, 3);

  const decisionBoundaries = (Array.isArray(parsed.decisionBoundaries) ? parsed.decisionBoundaries : [])
    .map((item) => {
      const condition = textOf(item?.condition || item?.when).slice(0, 100);
      const recommendation = textOf(item?.recommendation || item?.then).slice(0, 160);
      if (condition.length < 3 || recommendation.length < 4) return null;
      const pid = textOf(item?.personaId);
      const persona = byId.get(pid) || null;
      return {
        condition,
        recommendation,
        personaId: persona ? persona.personaId : "",
        name: persona ? persona.name : "",
        sourceContentId: persona ? textOf(persona.source?.contentId) : "",
        sourceTitle: persona ? textOf(persona.source?.title) : "",
        sourceUrl: persona ? textOf(persona.source?.url) : "",
      };
    })
    .filter(Boolean)
    .slice(0, 4);

  const openQuestions = (Array.isArray(parsed.openQuestions) ? parsed.openQuestions : [])
    .map((item) => {
      const question = textOf(typeof item === "string" ? item : item?.question).slice(0, 120);
      if (question.length < 4) return null;
      return { question, why: textOf(item?.why).slice(0, 120) };
    })
    .filter(Boolean)
    .slice(0, 3);

  const hasSubstance = lead.length >= 10
    || coreDisagreements.length > 0
    || decisionBoundaries.length > 0
    || consensus.length > 0;
  if (!hasSubstance) return null;

  return { lead, consensus, coreDisagreements, decisionBoundaries, openQuestions };
}

function takeawaysFromAct4(act4) {
  const out = [];
  if (act4.lead) out.push(act4.lead);
  for (const item of act4.consensus.slice(0, 1)) {
    out.push(`共同底线：${item.text}`);
  }
  for (const item of act4.coreDisagreements.slice(0, 2)) {
    out.push(`核心分歧（${item.topic}）：${item.essence}`);
  }
  for (const item of act4.decisionBoundaries.slice(0, 3)) {
    const src = item.name ? `（参考 ${item.name} 原帖）` : "";
    out.push(`决策边界 · ${item.condition} → ${item.recommendation}${src}`);
  }
  for (const item of act4.openQuestions.slice(0, 1)) {
    out.push(`待核实盲区：${item.question}`);
  }
  return out;
}

function ruleAct4Fallback(base) {
  return {
    lead: base.lead,
    consensus: base.consensus,
    coreDisagreements: (base.openPoints || []).map((item) => ({
      topic: `${item.a.name} vs ${item.b.name}`,
      essence: item.reason,
      sides: [
        { personaId: item.a.personaId, name: item.a.name, stance: item.a.claim },
        { personaId: item.b.personaId, name: item.b.name, stance: item.b.claim },
      ],
    })),
    decisionBoundaries: (base.conditions || []).map((row) => ({
      condition: row.when,
      recommendation: row.then || "需结合该前提判断",
      personaId: row.personaId || "",
      name: row.name || "",
      sourceContentId: "",
      sourceTitle: "",
      sourceUrl: "",
    })),
    openQuestions: [],
  };
}

function raceTimeout(promise, ms) {
  let timer = null;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => resolve({ timedOut: true, value: null }), ms);
  });
  return Promise.race([
    Promise.resolve(promise).then((value) => ({ timedOut: false, value })),
    timeout,
  ]).finally(() => { if (timer) clearTimeout(timer); });
}

// 异步第四幕 AI 思辨总结：消耗 1 次模型调用；无模型或超时时平滑退回规则版并如实标注 generatedBy。
export async function buildOwnerAnswerAsync(debate, { llm = null, budgetMs = 12000 } = {}) {
  const base = buildOwnerAnswer(debate);
  const personas = (Array.isArray(debate?.personas) ? debate.personas : []).filter(Boolean);
  const rounds = (Array.isArray(debate?.rounds) ? debate.rounds : []).filter(Boolean);
  if (typeof llm !== "function") {
    return { ...base, generatedBy: "rule", fallbackReason: "llm_unavailable", act4: ruleAct4Fallback(base), aiTakeaways: [] };
  }
  if (rounds.length === 0) {
    return { ...base, generatedBy: "rule", fallbackReason: "no_rounds", act4: ruleAct4Fallback(base), aiTakeaways: [] };
  }
  const outcome = await raceTimeout(
    llm({
      system: ACT4_SYSTEM,
      user: buildAct4UserPrompt(debate),
      temperature: 0.4,
      maxTokens: 700,
    }),
    Math.max(1000, Number(budgetMs) || 12000),
  );
  if (outcome.timedOut) {
    return { ...base, generatedBy: "rule", fallbackReason: "timeout", act4: ruleAct4Fallback(base), aiTakeaways: [] };
  }
  const parsed = parseJsonObject(outcome.value);
  const act4 = normalizeAct4(parsed, personas);
  if (!act4) {
    return {
      ...base,
      generatedBy: "rule",
      fallbackReason: outcome.value ? "invalid_response" : "llm_unavailable",
      act4: ruleAct4Fallback(base),
      aiTakeaways: [],
    };
  }
  const aiConditions = act4.decisionBoundaries.map((row) => ({
    when: row.condition,
    then: row.recommendation,
    personaId: row.personaId,
    name: row.name,
    sourceTitle: row.sourceTitle,
    sourceUrl: row.sourceUrl,
  }));
  const aiTakeaways = takeawaysFromAct4(act4);
  return {
    ...base,
    generatedBy: "llm",
    fallbackReason: null,
    lead: act4.lead || base.lead,
    consensus: act4.consensus.length ? act4.consensus : base.consensus,
    conditions: aiConditions.length ? aiConditions : base.conditions,
    act4,
    aiTakeaways,
    stats: {
      ...base.stats,
      consensus: act4.consensus.length || base.stats.consensus,
      conditions: aiConditions.length || base.stats.conditions,
      disagreements: act4.coreDisagreements.length,
      openQuestions: act4.openQuestions.length,
    },
  };
}

// ===================== 收藏卡带：基于用户勾选内容的 AI 精华总结 =====================
const TAPE_SUMMARY_SYSTEM = [
  "你是知探的「收藏卡带」知识卡片提炼助手。用户从刚才的辩驳/讨论里自己勾选了几条想留下的内容，请你**只基于用户选中的这些内容**，提炼成一张高信息密度的知识小卡。",
  "",
  "硬原则：",
  "1. 严格只总结用户勾选的内容，绝不编造新事实、新数据或未勾选的观点。",
  "2. 去掉「第几轮」「甲方回复乙方」「共交锋几轮」等聊天流水账和系统统计，直接提炼可复用的观点、依据和决策条件。",
  "3. 语言精炼、像高质量读书笔记，每条 20–75 字，产出 2–5 条彼此不重复的精华要点。",
  "4. clash（冲突点）写的是**这件事本身的矛盾**，不是「谁跟谁吵」：说清核心取舍卡在哪、双方在哪一点上谈不拢、分歧的分界线是什么。",
  "   ★ 绝对不要写「与某派/某人观点冲突」「对方认为……」「另一派主张……」这类**指认对立面**的句子，也不要出现「甲方/乙方/答主/帖主」之类的人称。",
  "",
  "只输出一个 JSON 对象，不要 markdown 代码块：",
  '{"summary":["精华要点1","精华要点2","精华要点3"],"clash":"一句话点出主要矛盾：争的到底是什么、在哪一点上谈不拢（≤45字；只写矛盾本身，不指认冲突方；无明显矛盾可空）","note":"一句话给读者的决策提醒或下一步核实方向（≤50字）"}',
].join("\n");

function stripChatterPrefix(text) {
  return String(text || "")
    .replace(/^(?:第\s*\d+\s*轮\s*[·:：]?\s*)?(?:甲方|乙方|丙方|丁方|你|读者|AI\s*帖主|答主)(?:\s*[→>-]+\s*(?:甲方|乙方|丙方|丁方|你|读者))?(?:\s*[·:：]\s*(?:直击核心矛盾|拆解隐含假设|划清取舍边界|亮牌定调|处境压力测试|开篇立论|立场|原话|结论))?\s*[：:·]?\s*/u, "")
    .trim();
}

function ruleSummarizeSelection({ selected }) {
  const seen = new Set();
  const points = [];
  for (const item of selected) {
    const cleaned = stripChatterPrefix(item.text);
    if (cleaned.length < 8) continue;
    const key = cleaned.slice(0, 24);
    if (seen.has(key)) continue;
    seen.add(key);
    points.push(cleaned.length > 100 ? `${cleaned.slice(0, 99)}…` : cleaned);
    if (points.length >= 5) break;
  }
  return {
    summary: points.length ? points : selected.slice(0, 3).map((item) => String(item.text || "").slice(0, 100)),
    clash: "",
    note: `基于你自选的 ${selected.length} 条记录整理`,
  };
}

export async function summarizeSelectedEntries({
  topicQuery = "", selected = [], scenario = "", llm = null, budgetMs = 10000,
} = {}) {
  const list = (Array.isArray(selected) ? selected : [])
    .filter((item) => item && typeof item.text === "string" && item.text.trim())
    .slice(0, 24)
    .map((item) => ({
      label: textOf(item.label).slice(0, 40),
      text: textOf(item.text).slice(0, 300),
      url: textOf(item.url),
    }));
  if (list.length === 0) throw new TypeError("请至少勾选一条要总结的内容");

  const fallback = ruleSummarizeSelection({ selected: list });
  if (typeof llm !== "function") {
    return { ...fallback, generatedBy: "rule", fallbackReason: "llm_unavailable" };
  }

  const lines = [
    topicQuery ? `讨论主题：${textOf(topicQuery).slice(0, 100)}` : "",
    scenario ? `读者情景：${textOf(scenario).slice(0, 200)}` : "",
    "【用户勾选留下的内容】",
    ...list.map((item, i) => `${i + 1}. ${item.label ? `[${item.label}] ` : ""}${item.text}`),
    "",
    "请只基于以上勾选内容提炼收藏卡带 JSON。",
  ].filter(Boolean);

  const outcome = await raceTimeout(
    llm({ system: TAPE_SUMMARY_SYSTEM, user: lines.join("\n"), temperature: 0.3, maxTokens: 450 }),
    Math.max(1500, Number(budgetMs) || 10000),
  );
  if (outcome.timedOut) {
    return { ...fallback, generatedBy: "rule", fallbackReason: "timeout" };
  }
  const parsed = parseJsonObject(outcome.value);
  const summary = Array.isArray(parsed?.summary)
    ? parsed.summary.map((s) => textOf(s).slice(0, 140)).filter((s) => s.length >= 6).slice(0, 6)
    : [];
  if (!summary.length) {
    return { ...fallback, generatedBy: "rule", fallbackReason: outcome.value ? "invalid_response" : "llm_unavailable" };
  }
  return {
    summary,
    clash: textOf(parsed.clash).slice(0, 60),
    note: textOf(parsed.note).slice(0, 90),
    generatedBy: "llm",
    fallbackReason: null,
  };
}
