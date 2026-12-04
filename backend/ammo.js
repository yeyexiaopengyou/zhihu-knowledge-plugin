// ===================== 弹药库（纯规则 · 零模型调用） =====================
// 解决的问题：辩手每轮只拿到「自己的主张 + 对方半句」，手里没有任何新料，
// 于是不管走模型还是走兜底，都只能把主张再说一遍——这就是「复读」的根。
//
// 弹药 = 这位答主自己的原帖里本来就写着的一句事实，按规则从正文里切出来。
// 三条铁律（要改这个文件先看这三条）：
//   1. 弹药必须是原帖的真子串（postText.includes(ammo)）：不生成、不改写、不换词。
//   2. 零模型调用：全是字符串规则，多切几次也不占「一局 ≤ 26 次调用」的预算。
//   3. 空池就返回空数组，由调用方退到「靶词 + 对方碎片」，绝不退回 campClaim（D14）。
//
// 另外两个小工具是给「发言不许复述对方」这条合同当尺子的：
//   getBigrams / bigramJaccard → 去壳后的相似度（同一发言人两轮不许太像）；
//   longestCommonRun          → 与对方整句的最长连续重合（第 2–16 轮 ≤ 8 字）。

const CJK_GRAM = /^[\u4e00-\u9fa5]{2}$/u;
const CJK_ONLY = /^[\u4e00-\u9fa5]+$/u;

function toTexts(values) {
  const list = Array.isArray(values) ? values : [values];
  return list
    .map((item) => (typeof item === "string" ? item : String(item?.text || "")))
    .map((text) => text.replace(/\s+/gu, ""))
    .filter(Boolean);
}

// 连续两字组合。中日韩标点、数字、拉丁字母都不进集合：评判「像不像」只看汉字。
export function getBigrams(text) {
  const body = String(text || "").replace(/\s+/gu, "");
  const grams = new Set();
  for (let i = 0; i + 2 <= body.length; i += 1) {
    const gram = body.slice(i, i + 2);
    if (CJK_GRAM.test(gram)) grams.add(gram);
  }
  return grams;
}

// 两句话的相似度（0–1）。入参可以是字符串，也可以是已经算好的 bigram 集合。
export function bigramJaccard(left, right) {
  const a = left instanceof Set ? left : getBigrams(left);
  const b = right instanceof Set ? right : getBigrams(right);
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  for (const gram of a) if (b.has(gram)) shared += 1;
  const union = a.size + b.size - shared;
  return union > 0 ? shared / union : 0;
}

// 最长连续重合子串。发言合同用它的长度（≤ 8 字）卡「不许复述对方原话」。
export function longestCommonRun(left, right) {
  const a = String(left || "");
  const b = String(right || "");
  if (!a || !b) return "";
  let best = "";
  let bestLen = 0;
  const prev = new Array(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i += 1) {
    let diagonal = 0;
    for (let j = 1; j <= b.length; j += 1) {
      const keep = prev[j];
      if (a[i - 1] === b[j - 1]) {
        prev[j] = diagonal + 1;
        if (prev[j] > bestLen) {
          bestLen = prev[j];
          best = a.slice(i - bestLen, i);
        }
      } else {
        prev[j] = 0;
      }
      diagonal = keep;
    }
  }
  return best;
}

// 这一派「独有」的说法：在本方正文里有、在对方原话里没有的 3–6 字片段。
// 用途：挑弹药时优先挑真正属于这一派阵地的东西，别把对方也会说的话当自己的论据。
export function extractExclusiveNgrams(texts, others = [], { min = 3, max = 6, limit = 12 } = {}) {
  const mine = toTexts(texts).join("");
  const theirs = toTexts(others).join("");
  const out = [];
  const seen = new Set();
  for (let size = max; size >= min && out.length < limit; size -= 1) {
    for (let i = 0; i + size <= mine.length && out.length < limit; i += 1) {
      const gram = mine.slice(i, i + size);
      if (!CJK_ONLY.test(gram)) continue;
      if (theirs.includes(gram)) continue; // 对面也会这么说，不算这一派独有
      if (seen.has(gram)) continue;
      seen.add(gram);
      out.push(gram);
    }
  }
  return out;
}

// 立场词表。注意：**不许**把「才 / 得 / 要」放进来——它们会误中「刚才 / 道德 / 要紧」。
const STANCE_AMMO_WORDS = Object.freeze([
  "应该", "不该", "别", "不必", "没必要", "必须", "不能", "没法", "反对", "支持",
  "坚持", "不如", "只有", "根本", "千万别", "先别", "最好", "不值得", "宁可",
]);

// 这条弹药本身带不带态度：带态度的优先当弹药（不然整局降级句全是「没用/太虚/白搭」）。
export function isStanceAmmo(text) {
  const body = String(text || "");
  if (!body) return false;
  return STANCE_AMMO_WORDS.some((word) => body.includes(word));
}

// 正文切成「能当论据的一句话」：按标点切分句，掐掉铺垫开头与样板句，长度 8–30 字。
const AMMO_LEAD = /^(?:其实|然后|所以|但是|不过|而且|话说|先说|我说|在我看来|说实话|老实说|总之|另外|还有就是|顺便说|对了我|因为|毕竟|个人觉得|我觉得)/u;
const AMMO_BOILERPLATE = Object.freeze([
  "公众号", "编辑", "责编", "作者", "来源", "图源", "排版", "审核", "本文",
  "原标题", "题图", "视觉", "监制", "校对", "实习生", "著作权", "转载",
]);
const AMMO_MIN = 8;
const AMMO_MAX = 30;
// 结尾是虚词/量词/单字动词的，属于「话没说完就换了句号」的半截话（真实正文里很常见）。
// 这类句子当弹药会读成病句（「我也不能直接去问领导说」），宁可丢掉。
const AMMO_DANGLING_TAIL = /[说的把和跟在就也还而但却又再更都只不没要会能有个这那他她它我你与及以为对从把被给让向于当由]$/u;

function splitAmmoClauses(text) {
  const body = String(text || "").replace(/\r?\n+/gu, "。");
  const out = [];
  for (const raw of body.split(/[。！？；;，,]/u)) {
    // 先 trim 再削铺垫：真实正文里「。 所以…」常带空格，先削会漏掉（屏幕上就是「说白了，所以…」）
    const clause = raw
      .trim()
      .replace(AMMO_LEAD, "")
      .replace(/^[「『“"'（(\[【]+/u, "")
      .replace(/[」』”"'）)\]】]+$/u, "")
      .trim();
    if (clause.length < AMMO_MIN || clause.length > AMMO_MAX) continue;
    if (!CJK_ONLY.test(clause)) continue;
    if (AMMO_DANGLING_TAIL.test(clause)) continue;
    if (AMMO_BOILERPLATE.some((word) => clause.includes(word))) continue;
    out.push(clause);
  }
  return out;
}

// 从这一派（这个人）的原帖正文里切弹药。posts 只许放「他自己的正文」：
// 混进别人的话，就会出现「支持开店的人替对面算账」那种穿帮。
// 返回的每一项 text 都是某篇文章的真子串，postIndex 指回是第几篇（测试据此复核）。
export function extractCampAmmoFromPosts(posts, { limit = 6 } = {}) {
  const rows = (Array.isArray(posts) ? posts : [posts]).map((item, index) => {
    if (typeof item === "string") return { text: item, from: `post${index + 1}`, postIndex: index };
    return {
      text: String(item?.text || ""),
      from: String(item?.from || item?.authorName || `post${index + 1}`),
      postIndex: index,
    };
  }).filter((row) => row.text.trim());

  const seen = new Set();
  const out = [];
  for (const row of rows) {
    for (const clause of splitAmmoClauses(row.text)) {
      if (seen.has(clause)) continue;
      seen.add(clause);
      out.push({ text: clause, from: row.from, postIndex: row.postIndex });
    }
  }
  return out
    .sort((a, b) => Number(isStanceAmmo(b.text)) - Number(isStanceAmmo(a.text))
      || Math.abs(a.text.length - 18) - Math.abs(b.text.length - 18))
    .slice(0, Math.max(1, limit));
}

// 按「和靶词的重合度」排序弹药：重合 > 0 才敢用攻击壳，重合 0 只能走事实壳（否则跑题）。
// 返回值里每项都带 overlap，调用方据此决定壳的种类（这是 D14 那条「不许跑题」的落点）。
export function rankAmmo(ammoList, targetWords = []) {
  const wordGrams = new Set();
  for (const word of toTexts(targetWords)) {
    for (const gram of getBigrams(word)) wordGrams.add(gram);
  }
  return (Array.isArray(ammoList) ? ammoList : [])
    .map((item) => {
      const ammo = typeof item === "string" ? { text: item } : { ...item };
      const text = String(ammo.text || "");
      let overlap = 0;
      for (const gram of getBigrams(text)) if (wordGrams.has(gram)) overlap += 1;
      const stance = isStanceAmmo(text);
      const lengthFit = text.length >= 10 && text.length <= 24 ? 2 : text.length >= 8 ? 1 : 0;
      return { ...ammo, overlap, stance, score: overlap * 3 + (stance ? 2 : 0) + lengthFit };
    })
    .sort((a, b) => b.score - a.score || a.text.length - b.text.length);
}
