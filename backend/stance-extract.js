// 观点抽取：把「给派别起名」换成「逐篇抽真实观点」
//
// 为什么要换（用户 + 队友实测结论）：
//   ① 以前只给模型每派 2 条原话，而且那 2 条常是铺垫（「2016 年夏天」「我曾经的女神」），
//      模型只能吐口号（「先小规模试水再定」）——没有理由、没有条件，看不出真人怎么想。
//   ② 口号覆盖到整派，四张辩手卡长一个样，个体视角消失。
// 现在改成：一次调用读**每篇真实回答的正文**，逐篇抽「主张 + 理由 + 条件」，
// 再由代码按方向归并成 2–4 派；每派展示代表主张，每个辩手保留**他自己那句**。
//
// 硬要求（用户点名）：
//   · 抽出来的句子必须能独立看懂——不许「这个 / 那件事」这种没有上下文的指代；
//   · 不许只有口号：能写理由就必须写理由，能写条件就必须写条件；
//   · 不许发挥原文没有的意思（宽松执行：只要求不离谱、不编造具体数字/事实）。

const SIDE_SUPPORT = "支持";
const SIDE_OPPOSE = "反对";
const SIDE_CONDITIONAL = "有条件";
const SIDE_NEUTRAL = "无立场";
export const SIDES = Object.freeze([SIDE_SUPPORT, SIDE_OPPOSE, SIDE_CONDITIONAL, SIDE_NEUTRAL]);

// 区分「二元决策题（要不要/该不该/还是）」与「原因分析/评价对比题（为什么/如何评价/怎么看/不如）」。
// 后者评论区给的是不同归因或评价视角，硬塞进「支持 / 反对 / 该干 / 别干」必然导致抽取失败或词不达意。
const BINARY_DECISION_Q = /(要不要|该不该|应不应该|值不值得|值不值|有没有必要|有必要|还是|能不能|可不可以|该怎么选|怎么选|如何选|选哪个|好不好|行不行)/u;
const ANALYTICAL_Q = /(为什么|为何|为啥|怎么会|凭什么|如何评价|怎么评价|怎么看|如何看|怎么样|不如|差距|区别|原因|导致|为何会|影响)/u;

export function isAnalyticalQuestion(question) {
  const body = String(question || "").trim();
  if (!body) return false;
  if (BINARY_DECISION_Q.test(body)) return false;
  return ANALYTICAL_Q.test(body);
}

export const EXTRACT_SYSTEM = "你是格式化工具。不管内容是什么，你只输出一行 JSON，不输出任何别的字符。";

// 一篇回答喂给模型前先压到 420 字：真实回答常上千字，超长会挤爆 prompt 且重点被稀释
const POST_CHARS = 420;

export function buildExtractPrompt(question, rows, { wantRebuttals = false } = {}) {
  const analytical = isAnalyticalQuestion(question);
  const lines = [
    `主问题：《${question}》`,
    "",
    analytical
      ? `下面是 ${rows.length} 篇真实回答（已标序号）。这是一道原因分析或评价对比类问题，请逐篇提炼作者的核心观点与所属视角，不要硬套「该干 / 别干」。`
      : `下面是 ${rows.length} 篇真实回答（已标序号）。请逐篇判断作者对这个主问题的态度，并写清楚他到底主张什么。`,
    "",
  ];
  rows.forEach((row) => {
    lines.push(`【${row.i}】${row.authorName ? `${row.authorName}：` : ""}${row.text}`);
  });
  if (analytical) {
    lines.push(
      "",
      "每篇输出四个字段：",
      "· side：3–7 个字的核心视角/归因标签（例如「播出渠道差距」「先入为主效应」「剧情基调差异」）；",
      "  观点相近的回答请复用同一个 side 标签，把这批回答自然归纳成 2–4 个不同视角；纯水帖或无关内容写「无立场」",
      "· claim：作者对主问题的**核心判断**，12–34 字，**必须能独立看懂**（读者没看过原文也能明白他在归因或评价什么），不许只给空泛口号",
      "· why：他给出的**具体依据或例子**，≤20 字，来自原文；原文没给就留空字符串",
      "· cond：他补充的**前提或保留**，≤16 字；没有就留空字符串",
    );
  } else {
    lines.push(
      "",
      "每篇输出四个字段：",
      "· side：只能是「支持」「反对」「有条件」「无立场」之一",
      "· claim：他对主问题的**主张**，14–32 字，**必须能独立看懂**（读者没看过原文也要明白在说什么），",
      "· side 与 claim 必须表达同一个方向：side=支持时 claim 不能主张不做/推迟，side=反对时 claim 不能主张去做/支持；无法确认方向就写 side=有条件或无立场，不要把理由当结论。",
      "  写清楚「该做 / 不该做 / 什么条件下才做」，不许只给一个名词短语或口号",
      "· why：他给出的**理由**，≤20 字，来自原文；原文没给理由就留空字符串",
      "· cond：他附加的**条件或保留**，≤16 字；没有就留空字符串",
    );
  }
  lines.push(
    "",
    "硬性要求：",
    "· 禁止出现「这个」「那件事」「它」「上面说的」这类没有上下文的指代；",
    "· 禁止编造原文没有的数字、机构、事件；禁止写你的评论或建议；",
    "· 每篇都要有一条，序号必须和上面一致；判断不了的写 side=\"无立场\"、claim 写他实际在说什么。",
  );
  if (wantRebuttals) {
    lines.push(
      "",
      "另外给我们两条「用户可能提出的反驳」，每句 12–26 字、必须紧扣主问题、能独立看懂：",
      "· 两条要站在**不同角度**（例如一条挑战成本、一条挑战前提条件），不要互相重复；",
      "· 不要用「你说的不对」这种空句，要把反驳的具体理由说出来。",
      "rebuttals 放在同一个 JSON 的第二个字段里。",
    );
  }
  const sampleSide = analytical ? "核心视角名" : "支持";
  lines.push(
    "",
    "只输出这一行 JSON。禁止 markdown、禁止加粗、禁止写成 1. 2. 的列表、禁止在 JSON 前后加任何文字：",

    wantRebuttals
      ? `{"stances":[${rows.map((row) => `{"i":${row.i},"side":"${sampleSide}","claim":"…","why":"…","cond":""}`).join(",")}],"rebuttals":["…","…"]}`
      : `{"stances":[${rows.map((row) => `{"i":${row.i},"side":"${sampleSide}","claim":"…","why":"…","cond":""}`).join(",")}]}`,
  );
  return lines.join("\n");
}

// ---------- 校验：抽出来的句子必须「能独立看懂」 ----------
// 用户两条硬要求：不要没有上下文的指代、不要只有口号。
// 注意：「该」在「该考研 / 该不该」里是判断词，不是指代，不能算悬空（实测被误杀过）
const DANGLING_LEAD = /^(这件事|这个事情|这种事|这种东西|这样|那这样|它|此|上述|以上|刚才|前面说的|后面说的|其中|这时候|那个时候)/u;
const DANGLING_ANY = /(这件事|这个事情|这种事|这种东西|上面说的|刚才说的|前面说的|那件事|这个说法)/u;
const CLAIM_VERB = /(要|该|不该|应该|别|不要|不必|没必要|值得|不值得|能|不能|会|不会|可以|不可以|必须|得先|先|再|建议|主张|认为|赞成|反对|支持|劝|建议)/u;
// 原因分析/评价类问题的主张常是因果或比较判断（「迪迦先入为主且引进渠道更广」），不含「该/别/应该」但依然是完整观点
const ANALYTICAL_PREDICATE = /(因为|由于|导致|造成|使得|在于|源于|决定|影响|不如|远不如|超过|强于|弱于|胜过|更|太|缺乏|缺少|没有|少了|多了|偏|过于|先入为主|差距|吸引|流失|受众|口碑|风格|塑造|剧情|定位|渠道|宣发|引进|属于|体现|反映|说明|显得|堪称|算是|确实|明显|根本|主要|核心|关键|占|让|被|比|有|是)/u;
const ANALYSIS_TONE = /(本质|层面|维度|综上|换言之|某种意义上|逻辑|论证|范畴)/u;

export function tidyClaim(text) {
  return String(text || "")
    .replace(/\s+/gu, " ")
    .replace(/^[「『“"]+|[」』”"]+$/gu, "")
    .replace(/[，,、；;：:]+$/u, "")
    .trim();
}

// 返回 {ok, reason}
export function checkClaim(claim, question = "", corpusText = "", { analytical = false } = {}) {
  const body = tidyClaim(claim);
  if (body.length < 6) return { ok: false, reason: "太短" };
  // 上限放到 40：真实主张常带「AI / 程序员」这类两字以上专名，26 字会把合格句子砍掉
  if (body.length > 40) return { ok: false, reason: "太长" };
  if (/[？?]$/u.test(body)) return { ok: false, reason: "提问不是主张" };
  if (DANGLING_LEAD.test(body)) return { ok: false, reason: "悬空指代" };
  if (DANGLING_ANY.test(body)) return { ok: false, reason: "悬空指代" };
  if (ANALYSIS_TONE.test(body)) return { ok: false, reason: "分析腔" };
  const allowAnalytical = analytical || isAnalyticalQuestion(question);
  const hasPredicate = CLAIM_VERB.test(body) || (allowAnalytical && ANALYTICAL_PREDICATE.test(body));
  if (!hasPredicate) return { ok: false, reason: "只有名词没有主张" };
  // 跑题：和主问题**或**这批回答的正文，至少共享一个二字片段。
  // 只看主问题会把「先摆摊测客流再决定」这种合法改写误判成跑题；
  // 加入正文交集后，跨领域的幻觉（开店题里冒出「该考研」）才会被抓出来。
  const shared = (text) => {
    const grams = new Set();
    for (let i = 0; i + 1 < text.length; i += 1) grams.add(text.slice(i, i + 2));
    for (let i = 0; i + 1 < body.length; i += 1) {
      if (grams.has(body.slice(i, i + 2))) return true;
    }
    return false;
  };
  const q = tidyClaim(question).replace(/[？?！!。，,、；;：:]/gu, "");
  const corpus = tidyClaim(corpusText).slice(0, 6000);
  if (q.length >= 6 || corpus.length >= 20) {
    const offTopic = (!q || q.length < 6 ? true : !shared(q)) && (!corpus || !shared(corpus));
    if (offTopic) return { ok: false, reason: "跑题" };
  }
  return { ok: true, reason: "" };
}

function normalizeSide(value) {
  const body = String(value || "").trim();
  if (/^(支持|赞成|同意|挺)/u.test(body)) return SIDE_SUPPORT;
  if (/^(反对|不该|不支持|不同意|别)/u.test(body)) return SIDE_OPPOSE;
  if (/(有条件|前提|看情况|视情况|取决于)/u.test(body)) return SIDE_CONDITIONAL;
  return SIDE_NEUTRAL;
}

function explicitClaimSide(claim) {
  const body = tidyClaim(claim);
  if (/^(不支持|不赞成|反对|不应该|不应|不该|不建议|不值得|不能|不可以|别|不要|先别|先不|没必要|暂缓|推迟|等到)/u.test(body)) return SIDE_OPPOSE;
  if (/^(支持|赞成|应该|应当|建议|可以|值得|趁早|最好)/u.test(body)) return SIDE_SUPPORT;
  return SIDE_NEUTRAL;
}

// 解析模型回包：只认「一行 JSON」；解析不了就用正则捞 stances 数组里的对象
export function parseExtractAnswer(answer) {
  if (typeof answer !== "string" || !answer.trim()) return null;
  const text = answer.replace(/```json/giu, "").replace(/```/gu, "").trim();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    const braced = text.match(/\{[\s\S]*\}/u);
    if (braced) {
      try { data = JSON.parse(braced[0]); } catch { data = null; }
    }
  }
  if (data && Array.isArray(data.stances)) {
    return {
      stances: data.stances,
      rebuttals: Array.isArray(data.rebuttals) ? data.rebuttals : [],
    };
  }
  // 退一步：模型可能只吐了数组
  try {
    const arr = JSON.parse(text);
    if (Array.isArray(arr)) return { stances: arr, rebuttals: [] };
  } catch { /* 继续走正则 */ }
  const fromLines = parseLineFormat(text);
  if (fromLines.length) return { stances: fromLines, rebuttals: [] };
  const rows = [...text.matchAll(/\{[^{}]*"claim"[^{}]*\}/gu)].map((m) => {
    try { return JSON.parse(m[0]); } catch { return null; }
  }).filter(Boolean);
  if (rows.length) return { stances: rows, rebuttals: [] };
  return null;
}

// 行格式兜底：模型不吐 JSON 时，直接从文本里按「字段名」切。
// 实测 zhida 会写成这样（分隔符每次都不一样，所以不能按行 / 按固定符号切）：
//   逐篇判断如下：【1】许小喵 · side：有条件 · claim：不建议辞职… · why：… · cond：…
//   或  **2. 蓝色星空** - side：反对 - claim：…
function parseLineFormat(text) {
  const body = String(text || "");
  const markers = [...body.matchAll(/(side|claim|why|cond)\s*[:：]/giu)];
  if (!markers.length) return [];
  // 记录头（【1】/ 1. / **1.**）也是硬边界：最后一个字段不能把它吞进值里
  const headerAt = new Set([...body.matchAll(/【\s*\d{1,2}\s*】/gu)].map((m) => m.index));
  const records = [];
  let current = null;
  markers.forEach((marker, index) => {
    const key = marker[1].toLowerCase();
    const valueStart = marker.index + marker[0].length;
    const nextField = index + 1 < markers.length ? markers[index + 1].index : body.length;
    const nextHeader = [...headerAt].filter((at) => at > valueStart).sort((a, b) => a - b)[0];
    const valueEnd = nextHeader && nextHeader < nextField ? nextHeader : nextField;
    const clean = body
      .slice(valueStart, valueEnd)
      .replace(/^[\s·|｜,，;；\-—–*]+/u, "")
      .replace(/[\s·|｜,，;；\-—–*]+$/u, "")
      .replace(/^[“"「『]+|[”"」』]+$/gu, "")
      .trim();
    // 遇到 side 就开一条新记录；没有 side 但有 claim 也算新记录
    if (key === "side" || !current) {
      const before = body.slice(Math.max(0, marker.index - 60), marker.index);
      const num = before.match(/【(\d{1,2})】|(\d{1,2})\s*[.、)]/u);
      current = {
        i: num ? Number(num[1] || num[2]) : records.length + 1,
        side: "",
        claim: "",
        why: "",
        cond: "",
      };
      records.push(current);
    }
    if (key === "side") current.side = clean;
    else if (key === "claim") current.claim = clean;
    else if (key === "why") current.why = clean;
    else if (key === "cond") current.cond = clean;
  });
  return records
    .filter((record) => record.claim)
    .map((record) => ({ ...record, side: record.side || "无立场" }))
    .slice(0, 20);
}

// 二字片段集合：用来比较「两条主张是不是一个意思」
function bigrams(text) {
  const body = tidyClaim(text).replace(/[^\u4e00-\u9fa5a-zA-Z0-9]/gu, "");
  const set = new Set();
  for (let i = 0; i + 1 < body.length; i += 1) set.add(body.slice(i, i + 2));
  return set;
}

function overlap(a, b) {
  if (!a.size || !b.size) return 0;
  let hits = 0;
  a.forEach((gram) => { if (b.has(gram)) hits += 1; });
  return hits / Math.min(a.size, b.size);
}

function normalizeAnalyticalSide(value) {
  const clean = tidyClaim(value)
    .replace(/[「」『』“”"'【】\[\]（）()]/gu, "")
    .replace(/[，,。！？!?;；：:\s]+/gu, "")
    .trim();
  if (!clean || /^(无立场|没表态|无关|中立|不清楚|未知|觉得该干|觉得别干)$/u.test(clean)) return SIDE_NEUTRAL;
  if (clean.length >= 2 && clean.length <= 10) return clean;
  return clean.slice(0, 8);
}

function shortClauseForLabel(claim) {
  const first = tidyClaim(claim).split(/[，,。！？；;]/u)[0] || "";
  if (first.length >= 3 && first.length <= 10) return first;
  return tidyClaim(claim).slice(0, 10);
}

// ---------- 归并：代码把「逐篇观点」合成 2–4 派 ----------
// 输入 rows: [{contentId, authorName, url, votes, text}]
// 输出 { camps, sidelines, valid, invalid } —— camps 结构与 stance-plan 的营一致
export function clusterStances(question, rows, extracted, { maxCamps = 4 } = {}) {
  const analytical = isAnalyticalQuestion(question);
  const corpusText = rows.map((row) => String(row.text || "")).join(" ");
  const byIndex = new Map(rows.map((row) => [row.i, row]));
  const valid = [];
  const invalid = [];
  (extracted.stances || []).forEach((raw) => {
    const row = byIndex.get(Number(raw && raw.i));
    if (!row) return;
    const claim = tidyClaim(raw.claim);
    const check = checkClaim(claim, question, corpusText, { analytical });
    const side = analytical ? normalizeAnalyticalSide(raw.side) : normalizeSide(raw.side);
    const claimSide = analytical ? SIDE_NEUTRAL : explicitClaimSide(claim);
    const sideConflict = (side === SIDE_SUPPORT && claimSide === SIDE_OPPOSE)
      || (side === SIDE_OPPOSE && claimSide === SIDE_SUPPORT);
    if (!check.ok || sideConflict) {
      invalid.push({ ...row, claim, side, reason: check.ok ? "side与主张方向冲突" : check.reason });
      return;
    }
    // 无立场的进观众席，不做主张校验（它们本来就不参赛）
    if (side === SIDE_NEUTRAL) {
      invalid.push({ ...row, claim, side, reason: "没表态" });
      return;
    }
    valid.push({
      contentId: row.contentId,
      authorName: row.authorName || "匿名",
      url: row.url || "",
      votes: Number(row.votes) || 0,
      side,
      claim,
      why: tidyClaim(raw.why).slice(0, 24),
      cond: tidyClaim(raw.cond).slice(0, 20),
      reason: "",
    });
  });

  // 决策题：一个方向一个营（支持 / 反对 / 有条件）。
  // 分析/评价题：按模型归纳出的具体视角归并（相似视角自动合并，避免同义词拆碎）。
  const buckets = [];
  valid.forEach((item) => {
    const home = buckets.find((bucket) => (
      bucket.side === item.side
      || (analytical && !SIDES.includes(bucket.side) && !SIDES.includes(item.side) && sameStance(bucket.side, item.side))
    ));
    if (home) home.items.push(item);
    else buckets.push({ side: item.side, items: [item] });
  });

  // 兜底：分析题里若模型给所有人写了同一个泛化 side（比如全写了「支持」），但各自主张其实不同，
  // 按主张差异拆成 2–4 个独立视角营，避免分析题整场被 camps<2 退回规则标签。
  if (analytical && buckets.length < 2 && valid.length >= 2) {
    const splitBuckets = [];
    valid.forEach((item) => {
      const home = splitBuckets.find((bucket) => bucket.items.some((other) => sameStance(other.claim, item.claim)));
      if (home) home.items.push(item);
      else splitBuckets.push({ side: shortClauseForLabel(item.claim), items: [item] });
    });
    if (splitBuckets.length >= 2) {
      buckets.splice(0, buckets.length, ...splitBuckets);
    }
  }

  // 排序：人数多的优先；同人数看总赞；「无立场」的营不参赛（进观众席）
  const ranked = buckets
    .filter((bucket) => bucket.side !== SIDE_NEUTRAL)
    .sort((a, b) => {
      if (b.items.length !== a.items.length) return b.items.length - a.items.length;
      const votes = (list) => list.reduce((sum, item) => sum + item.votes, 0);
      return votes(b.items) - votes(a.items);
    });

  const picked = ranked.slice(0, maxCamps);
  const overflow = ranked.slice(maxCamps).flatMap((bucket) => bucket.items);
  const neutral = buckets.filter((bucket) => bucket.side === SIDE_NEUTRAL).flatMap((bucket) => bucket.items);

  const camps = picked.map((bucket, index) => {
    const items = bucket.items.slice().sort((a, b) => b.votes - a.votes);
    // 代表主张：同组里出现最多的说法（长度相同时取票多的那条）
    const counter = new Map();
    items.forEach((item) => {
      const hit = counter.get(item.claim);
      if (hit) hit.count += 1;
      else counter.set(item.claim, { claim: item.claim, count: 1, item });
    });
    const top = [...counter.values()].sort((a, b) => b.count - a.count || b.item.votes - a.item.votes)[0];
    const speaker = top.item;
    const isCustomPerspective = analytical && !SIDES.includes(bucket.side);
    return {
      campId: `c${index + 1}`,
      // 决策题：营名 = 完整主张（D12 零截断）；
      // 分析/评价题：优先用模型提炼的 3–7 字视角名作简短标签（顶部轴条和人物芯片更清晰），headline 保留完整核心判断。
      label: isCustomPerspective ? bucket.side : top.claim,
      headline: top.claim,
      why: speaker.why || "",
      cond: speaker.cond || "",
      side: bucket.side,
      attitude: bucket.side,
      kind: isCustomPerspective
        ? (index === 0 ? "support" : index === 1 ? "oppose" : "plan")
        : (bucket.side === SIDE_CONDITIONAL ? "plan" : (bucket.side === SIDE_SUPPORT ? "support" : "oppose")),
      object: "",
      size: items.length,
      solo: items.length === 1,
      weight: 0,
      speakerId: speaker.contentId,
      memberIds: items.map((item) => item.contentId),
      members: items.map((item) => ({
        contentId: item.contentId,
        authorName: item.authorName,
        text: item.why ? `${item.claim}（${item.why}）` : item.claim,
        claim: item.claim,
        why: item.why,
        cond: item.cond,
        url: item.url,
        votes: item.votes,
        side: item.side,
      })),
    };
  });

  return {
    camps,
    // 观众席：没立场 + 被裁掉的营 + 抽失败的
    sidelines: [...neutral, ...overflow, ...invalid].map((item) => ({
      contentId: item.contentId,
      authorName: item.authorName,
      text: item.claim || "",
      title: "",
      url: item.url,
      votes: item.votes,
      reason: item.reason || (item.side === SIDE_NEUTRAL ? "没表态" : "营数已满"),
    })),
    stats: { valid: valid.length, invalid: invalid.length, total: rows.length },
  };
}

// 说明：原来这里有个 shortLabel()，会把营名截到 18 字加省略号。
// 第三批按 D12 改成零截断（营名就是完整主张），它已经没有调用方，这里删掉。
// 主张是不是「一个意思」——给测试和 UI 去重复用
export function sameStance(a, b) {
  return overlap(bigrams(a), bigrams(b)) >= 0.5;
}


// ---------- 用户下场时的「参考反驳」 ----------
// 用户点「我来当反方」才生成（按需 1 次调用，不点不花钱），给两条贴题的、能独立看懂的反驳。
export function buildRebuttalPrompt(question, consensusClaim, sides = []) {
  const lines = [
    `主问题：《${question}》`,
    consensusClaim ? `评论区主流看法：「${consensusClaim}」` : "",
    sides.length ? `其他说法：${sides.join("；")}` : "",
    "",
    "请给读者（一个想下场反驳的普通人）写两条**反驳**，要求：",
    "· 每条 12–30 字，必须紧扣主问题，能独立看懂，说清「反对哪一点 + 为什么」；",
    "· 两条要站在不同角度（例如一条质疑成本/风险，一条质疑前提条件），不许互相重复；",
    "· 不许写「你说的不对」「我觉得不行」这种空话，必须给出具体理由；",
    "· 不许编造数字和事实。",
    "",
    "只输出这一行 JSON，不要解释：",
    '{"rebuttals":["…","…"]}',
  ];
  return lines.filter((line) => line !== "").join("\n");
}

export function parseRebuttals(answer) {
  if (typeof answer !== "string" || !answer.trim()) return [];
  const text = answer.replace(/```json/giu, "").replace(/```/gu, "").trim();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    const braced = text.match(/\{[\s\S]*\}/u);
    if (braced) { try { data = JSON.parse(braced[0]); } catch { data = null; } }
  }
  const list = Array.isArray(data && data.rebuttals) ? data.rebuttals : [];
  return list
    .map((item) => String(item || "").replace(/\s+/gu, " ").trim())
    .filter((item) => item.length >= 10 && item.length <= 40)
    .filter((item) => !DANGLING_LEAD.test(item) && !DANGLING_ANY.test(item))
    .slice(0, 2);
}

// 用户立场的「好不好读」体检：模型很容易写出「不认可以等AI取代程序员」这种谁也看不懂的句子。
// 这里只做机械可判的事：长度、分句数、绕口的双重否定、把家庭/钱包细节塞进主张。
const PERSONAL_DETAIL = /(家里|老婆|老公|孩子|小孩|娃|父母|房贷|车贷|存款|手头|月薪|工资条)/u;
const GARBLED = /(不认可以|不认为可以|不能说|并不能说|不一定是|不一定该|在于能否|取决于能否|视情况而定|看情况而定)/u;
const CONCRETE_VERB = /(应该|该|别|不要|不必|没必要|先|再|值得|支持|反对|可以|不能|必须|需要|建议|劝|保住|辞职|考|选|做|试|攒|留|换|会|将|正在|已经|越来越|减少|增加|消失|取代|涨|跌|仍|还)/u;

export function scoreClaimReadability(claim) {
  const body = String(claim || "").replace(/\s+/gu, " ").replace(/[。！？]+$/u, "").trim();
  let score = 0;
  const problems = [];
  if (body.length < 10) { problems.push("太短"); } else if (body.length > 32) { problems.push("太长"); } else score += 2;
  const commas = (body.match(/[，,；;]/gu) || []).length;
  if (commas > 1) { problems.push("分句太多"); } else score += 2;
  if (PERSONAL_DETAIL.test(body)) { problems.push("把家庭/钱包细节写进了主张"); } else score += 2;
  if (GARBLED.test(body)) { problems.push("绕口的双重否定"); } else score += 2;
  if (CONCRETE_VERB.test(body)) score += 2; else problems.push("看不出主张");
  // 同一个词在很近的位置重复（「整体不会整体消失」）读起来就是病句
  if (/([\u4e00-\u9fa5]{2,4})[^，。；]{0,6}\1/u.test(body)) problems.push("重复啰嗦");
  if (/^(我|你|他|她)/u.test(body)) score += 0.5; // 口语一点更好读，不算扣分项
  return { score, problems, readable: problems.length === 0 };
}

// 模型会在 why 里编造处境（「家里开销得靠工资」），但他问卷里根本没勾过这类信息。
// 只要「问卷原文里没有」这些词，就把编出来的 wh y 清掉，宁可只显示角度。
export function sanitizeReason(reason, profileText) {
  const body = String(reason || "").trim();
  if (!body) return "";
  // 「你选了「X」，所以…」这种没说完的残句不要（实测出过）
  if (/…/u.test(body)) return "";
  if (/\.\.{2,}/u.test(body)) return "";
  if (/(所以|因为|因此|也就是说|所以说是)$/u.test(body)) return "";
  const source = String(profileText || "");
  const hits = body.match(PERSONAL_DETAIL);
  if (!hits) return body;
  const invented = [...new Set(hits.filter((word) => !source.includes(word)))];
  return invented.length ? "" : body;
}

// 从几个候选里挑最好读的那句；都不可读就返回 null
export function pickReadableClaim(claims) {
  const list = (Array.isArray(claims) ? claims : [])
    .map((item) => String(item || "").replace(/\s+/gu, " ").trim())
    .filter(Boolean);
  let best = null;
  list.forEach((claim) => {
    const result = scoreClaimReadability(claim);
    if (!result.readable) return;
    if (!best || result.score > best.score) best = { claim, ...result };
  });
  return best ? best.claim : null;
}

// ---------- 用户立场：从问卷答案推出「他自己的主张」 ----------
// 队友的建议：用户下场时不该凭空当「反方」，而应该带着问卷里已经填过的情景/关注点/约束下场。
// 这里给一次调用：主问题 + 用户问卷摘要 → 一句能独立看懂的主张 + 理由 + 条件。
//
// profile 结构（前端从 questionnaireFlow.saved 里挑）：
//   { summary: '情景：…；关注点：…', attributes: [{name,value}], customAngles: ['…'], facts: ['…'] }
// 用户「关注角度 → 下场」的 prompt。
//
// 用户指出的关键问题（必须记住）：
//   队友那份问卷问的是**关注什么**（关注重点 / 核心议题 / 信源视角），
//   不是**你站哪一边**。所以「他关注岗位数量变化」推不出「他认为初级岗会消失」——
//   中间那个「所以」是没有逻辑的。之前就是这么硬推的，属于替用户拍板。
//
// 现在的分工：
//   · 模型只做两件有依据的事：① 提炼他的**关注角度**（必须能对上他勾的选项）；
//     ② 在这个角度下给出**两个方向相反**的候选立场（正/反各一），让用户自己选；
//   · 立场由用户点选或自己写，AI 不替他决定。
export function buildUserStancePrompt(question, profile = {}) {
  const answers = Array.isArray(profile.answers) ? profile.answers : [];
  const summary = String(profile.summary || "").trim().slice(0, 400);
  const angles = (profile.customAngles || []).map((item) => String(item).trim()).filter(Boolean).slice(0, 6);
  const facts = (profile.facts || []).map((item) => String(item).trim()).filter(Boolean).slice(0, 6);
  const topic = String(profile.topic || "").trim().slice(0, 40);

  const lines = [
    `主问题：《${question}》`,
    "",
    "这位读者刚填完一份情景问卷。**注意：问卷问的是他关注什么、依据什么看，不是他站哪一边。**",
    "他勾的题和选项如下：",
  ];
  if (answers.length) {
    answers.forEach((item, index) => {
      lines.push(`  ${index + 1}. 问：${item.question}`);
      lines.push(`     他选：${(item.options || []).join("、")}`);
    });
  } else {
    lines.push("  （没有勾选，只有下面的补充）");
  }
  if (topic) lines.push(`问卷主题：${topic}`);
  if (facts.length) lines.push(`问题里已明确的条件：${facts.join("；")}`);
  if (angles.length) lines.push(`他自己补充的角度：${angles.join("；")}`);
  if (summary) lines.push(`（系统摘要，可参考：${summary}）`);

  lines.push(
    "",
    "任务：只做两件事，都不许替读者决定立场。",
    "",
    "① angle：他从这些选项里显现的**关注角度**，8–14 字，必须能对上他勾的选项",
    "   （例：选了「职业岗位数量变化」→「关注岗位数量的实际变化」；选了「时间与机会成本」→「先算时间与机会成本」）；",
    "② options：在**这个角度下**给出两个**方向相反**的候选立场，各一句，12–28 字、一个逗号以内、能直接回答主问题；",
    "   · 一句偏「该做/看好」，一句偏「不该做/看衰」，两句都必须用他关注的角度说话；",
    "   · side 写「一边」或「另一边」，不要写成「支持/反对」以外的自我评价。",
    "",
    "硬性要求：",
    "· 不许从「他关注什么」直接跳到「他认为什么」——角度归角度，立场必须留给读者自己选；",
    "· 不许编造他没勾过的处境（收入、房贷、孩子）；",
    "· 不许绕口：禁止「不认可以…」「取决于能否…」「视情况而定」；",
    "· 选项太泛（全是不确定）→ 输出 {\"angle\":\"\",\"options\":[]}。",
    "",
    "",
    "③ constraints：他勾的选项里能落成**可判定条件**的，最多 2 条（这是给他自己的约束，不是立场）：",
    "   · text：一句可判定的条件，≤18 字，例如「6 个月内要回本」「不能断收入」「每周只有几小时」；",
    "   · from：这条来自他勾的哪个选项，**逐字抄那个选项的原文**；",
    "   · 拼不出条件就不要写（宁可空），不要把「关注什么」抄成约束。",
    "",
    "只输出这一行 JSON，不要解释：",
    '{"angle":"…","options":[{"side":"一边","claim":"…"},{"side":"另一边","claim":"…"}],"constraints":[{"text":"…","from":"…"}]}',
  );
  return lines.join("\n");
}

export function parseUserStance(answer) {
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
  const cutAtPunct = (value, max) => {
    const body = tidyClaim(value);
    if (body.length <= max) return body;
    const head = body.slice(0, max);
    const lastPunct = Math.max(head.lastIndexOf("，"), head.lastIndexOf("；"), head.lastIndexOf("、"), head.lastIndexOf("："));
    return lastPunct >= Math.floor(max * 0.5) ? head.slice(0, lastPunct) : head;
  };
  const angle = cutAtPunct(data.angle, 16);
  const rawOptions = Array.isArray(data.options) ? data.options : [];
  const options = rawOptions.map((item, index) => {
    const claim = tidyClaim(item && item.claim);
    const side = tidyClaim(item && item.side) || (index === 0 ? "一边" : "另一边");
    const read = scoreClaimReadability(claim);
    return { side: side.slice(0, 6), claim, readable: read.readable, problems: read.problems };
  }).filter((item) => item.claim);
  const usable = options.filter((item) => item.readable);
  const constraints = (Array.isArray(data.constraints) ? data.constraints : []).map((item) => ({
    text: tidyClaim(item && item.text).slice(0, 30),
    from: tidyClaim(item && item.from).slice(0, 20),
  })).filter((item) => item.text);
  if (!angle && !usable.length) return null;
  return { angle, options: usable, dropped: options.filter((item) => !item.readable), constraints };
}

// 问卷为空时的确定性兜底：用他选的「最不希望妥协」+ 主问题拼一句，至少比空白强。
export function fallbackUserStance(question, profile = {}) {
  const body = String(question || "").replace(/[？?！!。]+$/u, "");
  const angle = (profile.customAngles || [])[0] || "";
  const summary = String(profile.summary || "");
  const constraint = summary.split("；").map((item) => item.trim())
    .find((item) => /不希望妥协|承受范围|时间精力|用途|调整余地|预算|约束/u.test(item));
  const tail = String(constraint || angle || "").replace(/^[^：:]*[：:]/u, "").trim();
  if (!tail) return null;
  const claim = `${body}这件事，我先看能不能满足「${tail}」`;
  return { claim, why: tail.slice(0, 20), cond: "" };
}
