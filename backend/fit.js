// ===================== 约束：只看「用户自己给的条件」够不够真 =====================
// 用户拍板的两条口径，别再改回去：
// 1) 约束**不进裁判**。血条只认「逻辑谬误」（违反论辩规则 = 说话人的失误）；
//    「一条论据在读者的约束下成不成立」不是失误——辩手不知道你的预算/时间，怪他是冤枉的。
// 2) 也**不逐句打标**。严格口径下（只有论据与该约束直接冲突才算不符合）几乎不会命中，
//    与其在每句话下面挂一句「不足以支撑」，不如一局只在结算时汇总一次（constraint-report.js）。
//
// 这个文件只剩一件事：校验抽出来的约束能不能对上用户问卷里的原词，最多留 2 条。
// 理由：关键词一多，任何有意义的话都会被判死；两条以内才看得懂、才核对得动。

// 校验：约束必须能对上他勾的选项（引用原词），否则这条不算
export function verifyConstraints(list, profileText) {
  const pool = String(profileText || "").replace(/[\s：:，,、；;。]/gu, "");
  const out = [];
  (Array.isArray(list) ? list : []).forEach((item) => {
    const text = String((item && item.text) || "").replace(/\s+/gu, " ").trim().slice(0, 30);
    const from = String((item && item.from) || "").replace(/\s+/gu, " ").trim().slice(0, 20);
    if (!text) return;
    // 来源词必须逐字出现在问卷里；没有来源就要求约束本身能对上问卷的二字片段
    const key = (from || text).replace(/[\s：:，,、；;。]/gu, "");
    if (key.length < 2) return;
    let shared = pool.includes(key);
    if (!shared) {
      for (let i = 0; i + 1 < key.length; i += 1) {
        if (pool.includes(key.slice(i, i + 2))) { shared = true; break; }
      }
    }
    if (!shared) return;
    if (out.some((item2) => item2.text === text)) return;
    out.push({ text, from });
  });
  return out.slice(0, 2);
}
