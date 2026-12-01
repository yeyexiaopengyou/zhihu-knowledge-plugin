// ===================== 约束适配（不扣血，只打标） =====================
// 用户拍板：约束**不进裁判**。血条只认「逻辑谬误」（违反论辩规则 = 说话人的失误），
// 而「一条论据在读者的约束下成不成立」不是失误——辩手不知道你的预算/时间，怪他是冤枉的。
//
// 所以这里挂在**已有的批量裁判**上（每 4 轮一次），同一次调用里多要两个字段：
//   fit：符合 / 不符合 / 没谈到   fitWhy：一句话说明（必须引用那条约束）
// 只有「不符合」才会在界面上打标；「没谈到」一律不显示，避免误伤有意义的话。
export const FIT_YES = "符合";
export const FIT_NO = "不符合";
export const FIT_NONE = "没谈到";
const FIT_VALUES = [FIT_YES, FIT_NO, FIT_NONE, "无"];

// 把约束拼成给裁判看的一行（最多 2 条，每条都带来源选项，便于核对）
export function constraintLines(constraints) {
  const list = Array.isArray(constraints) ? constraints.filter((item) => item && item.text).slice(0, 2) : [];
  if (!list.length) return "";
  return list
    .map((item, index) => `${index + 1}. ${String(item.text).slice(0, 30)}${item.from ? `（来自他勾的「${String(item.from).slice(0, 20)}」）` : ""}`)
    .join("\n");
}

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

// 从批量裁判的原始结果里取「约束适配」，解析不合格就当作没谈到
export function readFit(row) {
  const value = String((row && (row.fit || row.适用 || row.fits)) || "").trim();
  if (!FIT_VALUES.includes(value)) return { fit: FIT_NONE, fitWhy: "" };
  if (value === FIT_NO) {
    const why = String((row && (row.fitWhy || row.fitwhy || row.原因)) || "").replace(/\s+/gu, " ").trim().slice(0, 40);
    return { fit: FIT_NO, fitWhy: why };
  }
  return { fit: value === "无" ? FIT_NONE : value, fitWhy: "" };
}
