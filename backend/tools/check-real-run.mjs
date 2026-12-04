// 真实一局的体检器：把一个 snap-real 产物（web/real-*.json）按三批合同的验收口径逐条核对。
//
// 用法：
//   node backend/tools/check-real-run.mjs web/real-batch2.json
//   node backend/tools/check-real-run.mjs web/*.json          （一次看多份）
//
// 它只读文件、不联网、不调模型，所以**额度用光的时候也能跑**。
// 任何一条不过就以退出码 1 结束（可以直接拿来卡提交）。
//
// 注意：第一批留下的历史数据（web/real-before.json / real-after.json）是 8 谬误 / −12 血时代的东西，
// 按现在的口径必然过不了。脚本会自动识别并把它们按「第一批口径」体检（只核发言质量那几条），
// 输出里会标明是历史数据——别去「修」那些文件。
import { readFileSync } from "node:fs";
import { bigramJaccard, longestCommonRun } from "../ammo.js";

const FALLACY_NAMES = ["稻草人", "以偏概全", "虚假两难", "滑坡", "人身攻击"];
// 第二批起「漏给你的半句」也进了禁用词；第一批数据里还会有，所以分两张表
const BANNED_NOW = /(?:漏给你的半句|漏给我的那半句|我认(?![可识真为同])|我不认(?![同可识真为])|我接住了|接住了|我记着|这条撑不起来|这句站不住|别的不说|先说结论|这说明|恰恰证明|本质上|换言之|综上|说到底)/u;
const BANNED_LEGACY = /(?:我认(?![可识真为同])|我不认(?![同可识真为])|我接住了|接住了|我记着|这条撑不起来|这句站不住|别的不说|先说结论|这说明|恰恰证明|本质上|换言之|综上|说到底)/u;
const TAIL = /(?:[，,、；;：:]|但是|但|因为|所以|而且|如果|虽然|尽管|不过|然后|就是|和|跟)$/u;
const LATE_FROM = 13;
const STAMP_CAP = 4;

function load(file) {
  const payload = JSON.parse(readFileSync(file, "utf8"));
  const debate = payload.debate || payload;
  return { payload, debate, rounds: Array.isArray(debate.rounds) ? debate.rounds : [] };
}

function postTexts(debate) {
  const texts = (debate.corpus || []).map((row) => String(row.text || ""));
  for (const persona of debate.personas || []) {
    texts.push(String(persona?.source?.postText || ""));
    texts.push(String(persona?.source?.summary || ""));
    for (const quote of persona?.quotes || []) texts.push(String(quote?.text || ""));
  }
  return texts.filter(Boolean);
}

// 某一轮「对方那句原话」：优先用引擎记下的 received.source（碎片就是从这里切的）
function opponentSourceOf(debate, round) {
  const source = String(round?.received?.source || "").trim();
  if (source) return source;
  let text = "";
  for (const prev of debate.rounds || []) {
    if (prev.index < round.index && prev.attacker === round.target && prev.utterance && !prev.utterance.synthetic) {
      text = String(prev.utterance.text || "");
    }
  }
  return text;
}

function audit(file) {
  const { payload, debate, rounds } = load(file);
  const problems = [];
  const notes = [];
  const camps = (debate.stance && debate.stance.camps) || [];
  const base = Number(debate.stampDamage) || 0;
  const texts = postTexts(debate);

  // ---------- 印章汇总（本轮的 + 迟到补回来的） ----------
  const stampRows = [];
  for (const round of rounds) {
    const collect = (stamps, at) => {
      for (const stamp of stamps || []) {
        const judged = rounds.find((item) => item.index === at) || {};
        stampRows.push({ ...stamp, at, rule: !stamp.why, say: String(judged.utterance?.text || ""), opp: String(judged.received?.source || "") });
      }
    };
    collect(round.stamps, round.index);
    for (const item of round.retroStamps || []) collect(item.stamps, item.index);
  }
  const legacy = base === 12 || stampRows.some((stamp) => !FALLACY_NAMES.includes(stamp.fallacy));
  const banned = legacy ? BANNED_LEGACY : BANNED_NOW;

  // ---------- 概况 ----------
  const fallback = rounds.filter((round) => round.utterance && round.utterance.synthetic).length;
  notes.push(`口径：${legacy ? "第一批历史数据（8 谬误 / −12 血时代的存档，只核发言质量）" : "当前口径（5 谬误 / 分档扣血 / 判负）"}`);
  notes.push(`轮数 ${rounds.length}｜模型句 ${rounds.length - fallback}｜兜底句 ${fallback}｜营数 ${camps.length}｜每章基础伤害 ${base || "(未写)"}`);
  const retries = rounds.reduce((sum, round) => sum + (Number(round.retries) || 0), 0);
  const degraded = rounds.filter((round) => round.degraded).length;
  if (retries || degraded) notes.push(`快速重试 ${retries} 次｜降级 ${degraded} 轮`);

  // ---------- 印章：白名单 / 双源 / why / 单局上限（第二批口径） ----------
  if (!legacy) {
    if (stampRows.length > STAMP_CAP) problems.push(`印章总数超过单局上限 ${STAMP_CAP}：实际 ${stampRows.length}`);
    for (const stamp of stampRows) {
      const label = `第 ${stamp.at} 轮「${stamp.fallacy}」`;
      if (!FALLACY_NAMES.includes(stamp.fallacy)) problems.push(`${label} 的名字不在 5 个标准谬误内`);
      if (!stamp.evidenceText || !stamp.say.includes(stamp.evidenceText)) problems.push(`${label} 的证据没吸附回说话人原句：${stamp.evidenceText || "(空)"}`);
      if (!stamp.rule) {
        if (String(stamp.why || "").trim().length < 8) problems.push(`${label} 的 why 不到 8 字：${stamp.why || "(空)"}`);
        if (String(stamp.why || "").includes(stamp.fallacy)) problems.push(`${label} 的 why 复述了谬误名：${stamp.why}`);
      }
      if (stamp.fallacy === "稻草人") {
        if (!stamp.distortFrom) problems.push(`${label} 是稻草人但没有 distortFrom（拿不出对方被歪曲的词）`);
        else if (stamp.opp && !stamp.opp.includes(stamp.distortFrom)) problems.push(`${label} 的 distortFrom 不在对方原句里：${stamp.distortFrom}`);
      }
    }
  }

  // ---------- 扣血：分档 / 尾盘倍率 / 判负（第二批口径） ----------
  if (!legacy && base) {
    for (const round of rounds) {
      for (const hit of round.hpDelta || []) {
        const label = `第 ${round.index} 轮扣血（被判定第 ${hit.index} 轮）`;
        const expectMultiplier = Number(hit.index) >= LATE_FROM ? 2 : 1;
        const expectDamage = base * expectMultiplier;
        if (hit.base !== base) problems.push(`${label} 没用本局基础伤害 ${base}：实际 ${hit.base}`);
        if (hit.multiplier !== expectMultiplier) problems.push(`${label} 的倍率不对：应 ×${expectMultiplier}，实际 ×${hit.multiplier}`);
        if (!(hit.delta <= 0 && hit.delta >= -expectDamage)) problems.push(`${label} 的 delta 越界：${hit.delta}（应在 −${expectDamage}..0）`);
        const hpAfter = Number((round.hp || {})[hit.campId]);
        if (Number.isFinite(hpAfter) && hpAfter > 0 && hit.delta !== -expectDamage) {
          problems.push(`${label} 没被打空却不是足额扣血：delta ${hit.delta}，应 −${expectDamage}`);
        }
      }
    }
    const last = rounds[rounds.length - 1];
    if (last && rounds.length >= 16) {
      if (last.hpOver !== true) problems.push("第 16 轮没收尾（缺 hpOver）");
      const decided = Boolean(last.hpOut && last.hpOut.length) || Boolean(last.hpWinner) || Boolean(last.hpLoser);
      if (!decided) problems.push("第 16 轮没分出结果（hpOut / hpWinner / hpLoser 都为空）");
      if (last.hpLoser && last.hpWinner) problems.push("判负和「赢」同时出现（hpLoser 与 hpWinner 应该互斥）");
      if (last.hpLoser && !["lowest_hp", "more_stamps", "campid"].includes(last.hpVerdict)) {
        problems.push(`判负理由不认识：${last.hpVerdict}`);
      }
    }
  }

  // ---------- 发言质量（三批都适用） ----------
  for (const round of rounds) {
    const say = String(round.utterance?.text || "");
    if (!say) continue;
    if (say.length < 15 || say.length > 50) problems.push(`第 ${round.index} 轮字数越界（${say.length}）：${say}`);
    if (banned.test(say)) problems.push(`第 ${round.index} 轮命中禁用词：${say}`);
    if (TAIL.test(say)) problems.push(`第 ${round.index} 轮以逗号/连接词收尾：${say}`);
  }
  const ammoCount = {};
  for (const round of rounds) if (round.ammoUsed) ammoCount[round.ammoUsed] = (ammoCount[round.ammoUsed] || 0) + 1;
  for (const [ammo, count] of Object.entries(ammoCount)) {
    if (count > 2) problems.push(`同一句弹药用了 ${count} 次：${ammo}`);
  }
  let worst = 0;
  for (const persona of debate.personas || []) {
    const mine = rounds.filter((round) => round.attacker === persona.personaId && round.ammoUsed);
    for (let a = 0; a < mine.length; a += 1) {
      for (let b = a + 1; b < mine.length; b += 1) {
        if (ammoCount[mine[a].ammoUsed] > 1 || ammoCount[mine[b].ammoUsed] > 1) continue;
        const score = bigramJaccard(mine[a].utterance.text, mine[b].utterance.text);
        worst = Math.max(worst, score);
        if (score >= 0.52) problems.push(`第 ${mine[a].index} 与第 ${mine[b].index} 轮太像（${score.toFixed(2)}）：${mine[a].utterance.text} / ${mine[b].utterance.text}`);
      }
    }
  }
  if (worst) notes.push(`同一人两轮最高相似度 ${worst.toFixed(2)}`);

  // ---------- 弹药必须是原帖真子串 + 与对方原话连续重合 ≤ 8 字 ----------
  let ammoUsed = 0;
  for (const round of rounds) {
    if (!round.ammoUsed) continue;
    ammoUsed += 1;
    if (!texts.some((text) => text.includes(round.ammoUsed))) problems.push(`第 ${round.index} 轮的弹药不是原帖真子串：${round.ammoUsed}`);
  }
  notes.push(`用到的弹药 ${ammoUsed} 条`);
  for (const round of rounds) {
    if (round.index < 2) continue;
    const opp = opponentSourceOf(debate, round);
    if (!opp) continue;
    const run = longestCommonRun(String(round.utterance.text || ""), opp).length;
    if (run > 8) problems.push(`第 ${round.index} 轮与对方原话连续重合 ${run} 字：${round.utterance.text}`);
  }

  // ---------- 营名 / 主张零截断（第三批口径） ----------
  for (const camp of camps) {
    if (String(camp.label || "").includes("…")) problems.push(`营名带省略号（应零截断）：${camp.label}`);
  }
  for (const persona of debate.personas || []) {
    const claim = String(persona.headline || persona.claim || "");
    if (claim.includes("…")) problems.push(`主张带省略号（应零截断）：${claim}`);
  }

  return { title: payload.query || file, legacy, notes, problems, stampRows };
}

const files = process.argv.slice(2);
if (files.length === 0) {
  console.error("用法：node backend/tools/check-real-run.mjs web/real-batch2.json [更多文件…]");
  process.exit(2);
}
let failed = 0;
for (const file of files) {
  const report = audit(file);
  console.log(`\n===== ${file}｜${report.title} =====`);
  for (const note of report.notes) console.log(`  · ${note}`);
  console.log(`  印章 ${report.stampRows.length} 个${report.stampRows.length ? `：${report.stampRows.map((stamp) => `第${stamp.at}轮 ${stamp.fallacy}`).join(" / ")}` : ""}`);
  if (report.problems.length === 0) {
    console.log("  ✅ 全部通过");
  } else {
    failed += 1;
    console.log(`  ${report.legacy ? "ℹ️" : "❌"} ${report.problems.length} 项不通过：`);
    for (const problem of report.problems) console.log(`     - ${problem}`);
  }
}
process.exit(failed === 0 ? 0 : 1);
