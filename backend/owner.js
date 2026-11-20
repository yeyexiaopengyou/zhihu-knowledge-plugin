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
