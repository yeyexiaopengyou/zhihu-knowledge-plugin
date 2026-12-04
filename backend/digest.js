// 辩驳 → 收藏卡带 的交接物（Digest）
//
// 从 debate.js 拆出来的原因：这是**另一个模块的输入**，跟辩驳引擎的逻辑无关；
// 混在引擎里时，改卡片要去读发动机。
//
// 它解决的问题：一场辩驳结束后，必须交出一份「可被用户勾选收藏」的记录。三块内容：
//   ① sources  —— 最贴近原答主、**没有经过碎片化**的材料（persona.quotes / belief），
//                 即「这个立场原本是怎么说的」，可点回原帖核对；
//   ② stamps   —— 这场里被判定的逻辑谬误（谁、第几轮、原句）；
//   ③ takeaways—— 讨论这么多观点之后**得到的新东西**（规则提炼，不编造）。
// 纯函数、无状态：digest 不存任何东西，调用方把完整 debate 传进来就行。

import { describeFallacy } from "./fallacies.js";

export function buildDigest(debate, { ownerSummary = null } = {}) {
  const personas = Array.isArray(debate?.personas) ? debate.personas : [];
  const rounds = Array.isArray(debate?.rounds) ? debate.rounds : [];

  const sources = personas.map((persona) => ({
    personaId: persona.personaId,
    name: persona.name,
    stanceLabel: persona.stanceLabel,
    contentId: persona.source?.contentId || "",
    title: persona.source?.title || "",
    url: persona.source?.url || "",
    basisNote: persona.basisNote || "",
    // 未经碎片化的原文子串 —— 全场失真最低的材料
    keptQuotes: (persona.quotes || []).map((quote) => quote.text),
    belief: persona.belief || "",
    neverYield: persona.neverYield || "",
  }));

  const stamps = [];
  const standpoints = [];
  for (const round of rounds) {
    for (const stamp of round.stamps || []) {
      stamps.push({
        round: round.index,
        personaId: round.attacker,
        fallacy: stamp.fallacy,
        evidenceText: stamp.evidenceText,
      });
    }
    const utterance = round.utterance || {};
    if (utterance.restatement) {
      standpoints.push({
        round: round.index,
        personaId: round.attacker,
        tactic: utterance.tactic || "",
        restatement: utterance.restatement,
      });
    }
  }

  const fallacyCount = {};
  for (const stamp of stamps) fallacyCount[stamp.fallacy] = (fallacyCount[stamp.fallacy] || 0) + 1;
  const topFallacy = Object.entries(fallacyCount).sort((a, b) => b[1] - a[1])[0];

  const takeaways = [];
  const short = (text, max) => {
    const value = String(text || "").trim();
    return value.length > max ? `${value.slice(0, max)}…` : value;
  };
  if (personas.length > 0) {
    takeaways.push(`这场辩驳涉及 ${personas.length} 个立场：${personas.map((p) => short(p.stanceLabel, 12)).join(" / ")}`);
  }
  if (rounds.length > 0) {
    takeaways.push(`共交锋 ${rounds.length} 轮，其中 ${stamps.length} 处被判为逻辑谬误`);
  }
  if (topFallacy) {
    // 8 轮各中一种（也就是「越吵越低级」的完整曲线）时不要说「最常见」，那会读成只抓到一种
    const distinct = Object.keys(fallacyCount).length;
    const firstType = stamps[0]?.fallacy || topFallacy[0];
    const lastType = stamps[stamps.length - 1]?.fallacy || topFallacy[0];
    if (topFallacy[1] === 1 && distinct >= 4) {
      takeaways.push(`8 轮里判出 ${distinct} 种不同的谬误、每种各一次——从${describeFallacy(firstType)}一路滑到${describeFallacy(lastType)}，这就是「越吵越低级」的完整曲线`);
    } else {
      takeaways.push(`最常见的谬误是「${topFallacy[0]}」（${topFallacy[1]} 次）——说明这一边主要靠${describeFallacy(topFallacy[0])}来占上风`);
    }
  }
  if (sources.length > 1) {
    takeaways.push(`几方真正没谈拢的是：${sources.map((s) => `「${short(s.neverYield || s.belief, 20)}」`).join(" vs ")}`);
  }
  takeaways.push("以上只是把话说清楚后的原样并列，谁对谁错仍需你自己判断");

  // 终局比分：血条这一层的结果也要进收藏记录，否则卡带上只剩「谁说了什么」，没有「这场谁赢了」
  const stance = debate?.stance || null;
  const score = {
    hpMax: Number(debate?.hpMax) > 0 ? Number(debate.hpMax) : null,
    hp: debate?.hp || null,
    out: Array.isArray(debate?.hpOut) ? debate.hpOut : [],
    winner: debate?.hpWinner || null,
    camps: ((stance && stance.camps) || []).map((camp) => ({
      campId: camp.campId,
      label: camp.label,
      size: camp.size || (camp.memberIds || []).length || 0,
    })),
  };

  const aiSummary = ownerSummary?.generatedBy === "llm" ? ownerSummary
    : (debate?.act4Summary?.generatedBy === "llm" ? debate.act4Summary : null);
  const finalTakeaways = aiSummary && Array.isArray(aiSummary.aiTakeaways) && aiSummary.aiTakeaways.length > 0
    ? aiSummary.aiTakeaways
    : takeaways;

  return {
    debateId: debate?.debateId || "",
    topicQuery: debate?.topicQuery || "",
    sourceContentId: debate?.sourceContentId || "",
    state: debate?.state || "in_progress",
    rounds: rounds.length,
    scenario: debate?.scenario || null,
    sources,
    stamps,
    standpoints,
    score,
    takeaways: finalTakeaways,
    ...(aiSummary ? { takeawaysBy: "llm", act4: aiSummary.act4 } : {}),
  };
}
