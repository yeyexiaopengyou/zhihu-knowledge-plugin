// 结算时的「你的约束视角」——只在一局结束时说一次，对话中一律不打标。
// 用户拍板：口径保持严格（不为了有产出就放宽），但既然严格口径下几乎不会逐句命中，
// 就干脆不做逐句标注，只在结尾给一份汇总：哪些论据正面回应了你的约束，哪些没覆盖。

export function buildConstraintReportPrompt(question, constraints, utterances) {
  const block = (Array.isArray(constraints) ? constraints : [])
    .slice(0, 2)
    .map((item, index) => `${index + 1}. ${String(item.text || "").slice(0, 30)}`)
    .join("\n");
  const lines = [
    `主问题：《${question}》`,
    "",
    "读者给自己的约束（他填问卷时选出来的，不是立场）：",
    block || "（无）",
    "",
    `下面是这场辩论里的 ${utterances.length} 条发言（按顺序）：`,
  ];
  utterances.forEach((item, index) => {
    lines.push(`  ${index + 1}. ${String(item.text || "").slice(0, 70)}`);
  });
  lines.push(
    "",
    "任务：只输出一份**简短的约束视角汇总**，不要评价谁对谁错：",
    "· covered：哪几条发言**正面回应了他的约束**（真的算账/给了判断依据），最多 2 条；",
    "· missed：哪几条发言**没覆盖他的约束**（只讲别的角度），最多 2 条；",
    "· note：一句话总括，≤40 字，例如「三条论据都在讲位置和流水，只有丙方谈到了回本周期」。",
    "每一条都写 seq（对应上面发言序号）+ why（≤24 字，必须提到具体的约束或角度）。",
    "",
    "硬性要求：",
    "· 判断方向别写反：why 里只要出现「未 / 没」这类字眼，就说明这条没覆盖，必须放进 missed，不许放进 covered；",
    "· 只依据上面的发言，不许编造没出现过的说法；",
    "· 不许写成「谁更有道理」，只说明「有没有落在他的约束上」；",
    "· 没有可说的就返回空数组。",
    "",
    "只输出这一行 JSON，不要解释：",
    '{"covered":[{"seq":1,"why":"…"}],"missed":[{"seq":2,"why":"…"}],"note":"…"}',
  );
  return lines.join("\n");
}

// 模型经常把「未算房贷学费账」这种否定句写进 covered（实测两轮都犯），
// 字段名信不过，就按 why 的字面意思纠一次：带「未/没 + 算/谈/提…」的一律算没覆盖。
const NEGATED = /(未|没|没有|不曾)[^，。；]{0,6}(算|谈到|谈|提到|提|涉及|触及|回应|回答|给出|考虑|顾|管|落到|落在|联系)/u;

export function looksNegated(why) {
  return NEGATED.test(String(why || ""));
}

export function parseConstraintReport(answer) {
  if (typeof answer !== "string" || !answer.trim()) return null;
  const text = answer.replace(/```json/giu, "").replace(/```/gu, "").trim();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    const braced = text.match(/\{[\s\S]*\}/u);
    if (braced) { try { data = JSON.parse(braced[0]); } catch { data = null; } }
  }
  if (!data || typeof data !== "object") return null;
  const pick = (list) => (Array.isArray(list) ? list : [])
    .map((item) => ({
      seq: Number(item && item.seq),
      why: String((item && item.why) || "").replace(/\s+/gu, " ").trim().slice(0, 30),
    }))
    .filter((item) => Number.isInteger(item.seq) && item.seq >= 1 && item.why);
  const rawCovered = pick(data.covered);
  const covered = rawCovered.filter((item) => !looksNegated(item.why));
  const missed = [...pick(data.missed)];
  // 被 model 写反的那些挪到 missed：同一条只留一次，最多 2 条
  rawCovered.filter((item) => looksNegated(item.why)).forEach((item) => {
    if (!missed.some((row) => row.seq === item.seq)) missed.push(item);
  });
  const uniq = [];
  missed.forEach((item) => {
    if (uniq.length < 2 && !uniq.some((row) => row.seq === item.seq)) uniq.push(item);
  });
  const note = String(data.note || "").replace(/\s+/gu, " ").trim().slice(0, 60);
  if (!covered.length && !uniq.length && !note) return null;
  return { covered: covered.slice(0, 2), missed: uniq, note };
}
