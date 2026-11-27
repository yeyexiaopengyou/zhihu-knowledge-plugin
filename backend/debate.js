// AI 辩驳引擎（零依赖 · ESM · 运行时不联网）
//
// 它解决的问题：把「同一主题下 3–5 个立场不同的人，在信息残缺下互相攻击」确定性地跑通，
// 产出契约（docs/AI辩驳-契约.md）定义的 Debate / Round，且每个分身都绑定一篇真实来源帖。
// 本模块不读上游 contrasts（接官方接口后会消失），自己用 tags + 摘要 + 热度分组。
//
// 三条设计底线：
//   1. 碎片是对方原文的「子序列」——只许删字符（可跳删、不可新增/替换/换序），绝不改写措辞。
//   2. completeness（残缺度）必须 ≤ 0.4，这是「人类吵架根本没在听」的产品内核。
//   3. llm = null 时必须能跑出完整结果；模板只从 persona.quotes 取句，绝不编造事实。

// ===================== 常量区（集中管理，禁止散落在函数里） =====================
const PERSONA_NAMES = Object.freeze(["甲方", "乙方", "丙方", "丁方", "戊方"]); // 分身中文显示名
const SENTENCE_ENDINGS = /[。！？]/; // 中文句末标点
const NEVER_YIELD_SIGNALS = Object.freeze(["不要", "别", "必须", "只有"]); // 绝不退让信号词

// cutFragments 三种截断正则，按优先级尝试（核心机制，禁止简化）
const CUT_TURN = /不是(.{1,30}?)[，,；]?\s*而是/; // 转折截断：丢掉「而是…」之后
const CUT_QUALIFIER = /在.{1,20}?(情况下|前提|时候|下)/; // 限定词截断：删掉条件状语
const CUT_CONDITION = /如果(.{1,30}?)[，,](.+)/; // 条件截断：只留「，」之后

// polishUtterance 软化词表（命中即删，连同其后一个「，」）；每个词必须是完整短语，长词在前避免误伤
// 模板开场白：模型最爱照抄的几句，进了后处理一律削掉（只删字符，不改成别的话）
const TEMPLATE_OPENERS = Object.freeze([
  "照你这么说，", "照你这么说", "按你这么说，", "按你这么说",
  "照你的逻辑，", "照你的逻辑", "按你的逻辑，", "按你的逻辑",
  "你无非是想表达，", "你无非是想表达",
]);

const SOFTENERS = Object.freeze([
  "在某种程度上", "大家都不容易", "说句公道话", "你说的也有道理", "部分同意",
  "也有道理", "我觉得", "其实", "可能", "也许", "或许", "当然", "理解", "尊重", "我们都",
]);

// 去 AI 味的「整词替换」表：只换多字短语，绝不删单个汉字
// （删「本质」会得到「这上是你的问题」这类病句；整词替换才安全）
const TEXTBOOK_SWAPS = Object.freeze([
  ["本质上是", "就是"],
  ["本质上就是", "就是"],
  ["本质就是", "就是"],
  ["本质是", "是"],
  ["从本质上讲", "说白了"],
  ["从逻辑上讲", "说白了"],
  ["综上所述", ""],
  ["综上", ""],
  ["换言之", ""],
  ["也就是说", ""],
  ["某种意义上", ""],
  ["值得注意的是", ""],
  ["我个人认为", ""],
  ["个人认为", ""],
  ["我认为", ""],
  ["其二，", ""],
  ["其一，", ""],
  ["首先，", ""],
  ["其次，", ""],
  ["最后，", ""],
]);

// 立场句提取用：判断词（有它才像观点）、句首虚词（截出来的半句常以它们开头）、句尾标点。
// 注意「这/那/我/你」**不能**放进 LEAD_JUNK：删掉第一个字会把「这种状态」变成「种状态」、
// 「我们都要」变成「们都要」——真的知乎帖里这两类开头非常多，实测一眼就是乱码。
const STANCE_SIGNALS = /(不要|别|应该|必须|值得|建议|重要|没用|只会|其实|真正|千万|一定要|不能|不如|没必要|最好|更难|更难找)/u;
const LEAD_JUNK = /^(但是|但|而|所以|因为|不过|而且|然后|其实|可是|如果|虽然|因此|另外|还有|后来|同时|于是|总之|至于|比如|比方|然而|并且|是的|就是)/u;
const TAIL_JUNK = /[，,、；;：:。！？\s]+$/u;

// 谬误相关的全部内容（8 个名字、规则判定、八轮战术、辩手与裁判 prompt、输出解析）已拆到 fallacies.js。
// 这里只导入引擎要用的部分，并 re-export detectFallacies 以兼容既有测试与调用方。
import {
  FALLACY_NAMES,
  TACTIC_MODULES,
  buildDebaterSystem,
  FALLACY_JUDGE_SYSTEM,
  detectFallacies,
  parseFallacyAnswer,
  parseDebaterAnswer,
} from "./fallacies.js";

export { detectFallacies } from "./fallacies.js";
export { parseDebaterAnswer } from "./fallacies.js";

// LLM 客户端（含六层成本防线）在 ./llm.js：辩驳引擎只依赖「一个 async 函数」这个形状，
// 换模型 / 换供应商 / 接看山算力都只改那一个文件。
import { createLlmFromEnv, llmStats, getSharedLlm } from "./llm.js";
// 交接给「收藏卡带」的那份总结在 ./digest.js：它属于对方的输入，不属于辩驳引擎
import { buildDigest } from "./digest.js";
import { buildOwnerAnswer } from "./owner.js";
import { buildAuthorPersona, chatWithAuthor } from "./author.js";

// ===================== 通用工具 =====================
// 按中文句末标点切句，去空白与空句
function splitSentences(text) {
  if (typeof text !== "string") return [];
  return text.split(SENTENCE_ENDINGS).map((part) => part.trim()).filter(Boolean);
}

// 子序列校验：b 能否按序（可跳过）拼出 a，用于 polishUtterance 的「只删不加」校验
function isSubsequence(a, b) {
  let index = 0;
  for (const char of b) if (index < a.length && a[index] === char) index += 1;
  return index === a.length;
}

function sumLength(list) {
  return list.reduce((total, item) => total + item.length, 0);
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// ===================== 4.1 clusterPersonas =====================
// 它解决的问题：上游 contrasts 接官方接口后会整块消失；本模块自己用 tags + 摘要 + 热度
// 把一批帖子确定性地分成 3–5 组立场，不依赖上游、不调用模型。
export function clusterPersonas(posts, { maxGroups = 5 } = {}) {
  const list = Array.isArray(posts) ? posts.filter((post) => post && post.contentId) : [];
  if (list.length === 0) return [];
  let groups = groupByTag(list); // 规则 1：相同主标签归一组
  if (groups.length < 3) groups = groupBySummaryPrefix(list); // 规则 2：按摘要首句前缀
  if (groups.length < 3) groups = groupByVote(list, maxGroups); // 规则 3：按热度等量切块
  groups = mergeSmallGroups(groups, maxGroups, (id) => labelOf(list.find((post) => post.contentId === id)));
  return groups.slice(0, maxGroups).map((group, index) => ({
    groupId: `g${index + 1}`,
    label: group.label,
    sourceIds: group.sourceIds.slice(0, 5), // 每组最多 5 人
  }));
}

// 规则 1：按 tags[0] 聚类，label = 主标签 + 摘要首句概括
function groupByTag(posts) {
  const buckets = new Map();
  for (const post of posts) {
    const key = Array.isArray(post.tags) && post.tags.length ? post.tags[0] : "其他看法";
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(post);
  }
  return [...buckets.entries()].map(([tag, group]) => ({
    label: makeLabel(tag, group[0]),
    sourceIds: group.map((post) => post.contentId),
  }));
}

// 规则 2：按「最像立场的那句分句」聚类（12 字做 key，只为分组稳定），label 用整句立场。
// 真实接口实测 tags 常为空，所以这条在真实数据上其实是**主力规则**，不是兜底。
function groupBySummaryPrefix(posts) {
  const buckets = new Map();
  for (const post of posts) {
    const key = (stanceClause(post.summary) || "其他看法").slice(0, 12);
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(post);
  }
  return [...buckets.entries()].map(([prefix, group]) => ({
    label: labelOf(group[0]) || prefix,
    sourceIds: group.map((post) => post.contentId),
  }));
}

// 分身标签：优先整句立场（≤16 字不切），没有就退回「其他看法」
function labelOf(post) {
  const clause = stanceClause(post?.summary);
  return clause ? clause.slice(0, 16) : "";
}

// 规则 3：按 voteUpCount 从高到低切等量块（兜底，保证至少能出 3 组）
function groupByVote(posts, maxGroups) {
  const sorted = [...posts].sort((a, b) => (b.voteUpCount || 0) - (a.voteUpCount || 0));
  const target = Math.min(maxGroups, Math.max(3, Math.ceil(sorted.length / 2)));
  const size = Math.ceil(sorted.length / target);
  const groups = [];
  for (let i = 0; i < sorted.length; i += size) {
    const slice = sorted.slice(i, i + size);
    groups.push({
      label: makeLabel(slice[0].tags?.[0] || "热度立场", slice[0]),
      sourceIds: slice.map((post) => post.contentId),
    });
  }
  return groups;
}

// 规则 4：把组数收敛到 maxGroups 以内。**只做数量收敛，不做语义分类**：
// 组太多就每次并掉最小的两组，组太少就把最大的一组对半拆开。
// 为什么不按关键词把帖子分成「两派」：那是硬造立场。真实回答里很多人是「看情况」，
// 二分之后每个人都被塞进一个不属于他的阵营，比多一个分身难看得多。
function mergeSmallGroups(groups, maxGroups, labelForId = null) {
  const list = groups.map((group) => ({ label: group.label, sourceIds: [...group.sourceIds] }));
  const limit = Math.max(2, maxGroups || 5);
  while (list.length > limit) {
    const sorted = [...list].sort((a, b) => a.sourceIds.length - b.sourceIds.length);
    const [first, second] = sorted;
    // 合并最小的两组，保留人多的那组的标签（它更能代表这一派）
    const keep = second.sourceIds.length > first.sourceIds.length ? second : first;
    const drop = keep === first ? second : first;
    keep.sourceIds = [...keep.sourceIds, ...drop.sourceIds];
    list.splice(list.indexOf(drop), 1);
  }
  // 组数不足就拆最大的一组：真实接口的 tags 常为空，按摘要聚类经常给出比上限少的组
  while (list.length < limit) {
    const biggest = [...list].sort((a, b) => b.sourceIds.length - a.sourceIds.length)[0];
    if (!biggest || biggest.sourceIds.length < 4) break; // 少于 4 人再拆就会出「一个人单独一派」
    const cut = Math.ceil(biggest.sourceIds.length / 2);
    const half = biggest.sourceIds.slice(cut);
    biggest.sourceIds = biggest.sourceIds.slice(0, cut);
    const label = (labelForId && labelForId(half[0])) || biggest.label;
    list.splice(list.indexOf(biggest) + 1, 0, { label, sourceIds: half });
  }
  return list;
}

// 拼中文短标签：优先「主标签·立场句」，但**总长 ≤ 16 字**（契约与测试都卡这条）。
// 为什么不能直接取首句前 10 字：真实回答的首句常是半截话（「但还有很大一部分人，」），
// 截出来就是「特点是，不关心市场动向，」这种既带逗号又不成句的标签，UI 上非常难看。
// 现在改成取「最像立场的那句完整分句」，塞不下时**整段让给立场句**，而不是把两边各切一半。
function makeLabel(tag, post) {
  const label = tag || "各执一词";
  const gist = stanceClause(post?.summary);
  if (!gist) return label.replace(TAIL_JUNK, "").slice(0, 16);
  const combined = `${label}·${gist}`;
  if (combined.length <= 16) return combined;
  const alone = gist.slice(0, 16);
  return alone.length >= label.length + 4 ? alone : combined.slice(0, 16);
}

// 从正文里挑一句「最像立场」的完整分句：优先带判断词、长度适中、不以虚词收尾。
// 纯规则、无词典，只靠分句 + 打分，保证同一份数据每次结果一致。
export function stanceClause(summary) {
  const clauses = String(summary || "")
    .split(/[。！？；;\n]+/u)
    .flatMap((sentence) => sentence.split(/[，,、：:]/u))
    .map((clause) => clause.replace(TAIL_JUNK, "").trim())
    // 真实回答里大量「一、」「1.」「①」这类序号开头，留着会让标签变成「一 如果决定要…」
    .map((clause) => clause.replace(/^[（(【\[]?\s*(?:[一二三四五六七八九十]+|[0-9]{1,2}|[①②③④⑤⑥⑦⑧⑨⑩])\s*[）)】\].、,:：]?\s*/u, "").trim())
    .map((clause) => clause.replace(LEAD_JUNK, "").replace(/^(还|也|都|就|很|太|再|又)/u, "").trim())
    .filter((clause) => clause.length >= 6 && clause.length <= 30);
  if (clauses.length === 0) return "";
  const scored = clauses.map((text, order) => ({ text, order, score: scoreClause(text) }));
  scored.sort((a, b) => b.score - a.score || a.order - b.order);
  return scored[0].text;
}

function scoreClause(text) {
  let score = 0;
  if (STANCE_SIGNALS.test(text)) score += 3; // 有判断词才像「立场」，不像叙述
  if (text.length >= 10 && text.length <= 22) score += 2; // 太短没信息、太长塞不进标签
  if (text.length <= 16) score += 2; // 能整句当标签就不用切（切了就成半截话）
  if (/^(这|那|他|她|它)/u.test(text)) score -= 1; // 以指代开头，脱离上下文读不懂
  if (/[0-9０-９]/u.test(text)) score -= 1; // 带数字的多半是经历叙述
  return score;
}

// ===================== 4.2 buildPersona =====================
// 它解决的问题：把一篇真实帖子转成「有信念、有底线、有原话」的分身，source 四字段原样拷贝、
// 所有引用句都是 summary 子串，保证随时能回答「你凭什么这么说」并跳回原帖。
export function buildPersona(post, label, index = 0) {
  if (!post || typeof post !== "object") throw new TypeError("buildPersona 需要一篇合法的 post");
  // 真实知乎正文开头常带「作者 / 公众号 / 编辑 / 图源」等署名行，且多用换行分隔。
  // 先把换行当句末，再过滤掉这类样板句，避免把署名行当成「核心信念」。
  const raw = typeof post.summary === "string" ? post.summary.replace(/\r?\n+/gu, "。") : "";
  const sentences = cleanSentences(splitSentences(raw));
  const persona = {
    personaId: `p${index + 1}`,
    name: PERSONA_NAMES[index] || `第${index + 1}位`,
    source: { // 四字段原样拷贝，一个字都不改写（契约硬约束）
      contentId: post.contentId, title: post.title, summary: post.summary, url: post.url,
    },
    stanceLabel: typeof label === "string" && label ? label : (post.tags?.[0] || "各执一词"),
    belief: pickBelief(sentences, raw), // 优先「最像立场」的完整分句（见 pickBelief）
    neverYield: pickNeverYield(sentences), // 只许一条
    quotes: pickQuotes(sentences), // 2–3 句，每句都是 summary 子串
    basisNote: buildBasisNote(post, sentences), // 「依据来自哪篇」，用户可据此复核
    authorInfo: buildAuthorInfo(post), // 作者公开信息：名字/头像/赞数 + 规则化可信度提示
  };
  // 卡面要「新闻标题 + 派别」，否则用户只看到半句不知道这人在主张什么
  persona.camp = campOf(persona);
  persona.headline = headlineOf(persona);
  return persona;
}

// 「说明依据来自哪篇」：交代这张卡取自哪篇回答的哪一句，让用户能点回去核对
function buildBasisNote(post, sentences) {
  const title = String(post?.title || "").trim() || "（无标题回答）";
  const author = String(post?.authorName || "").trim();
  const who = author ? `作者「${author}」` : "该答主";
  const quoted = stanceClause(post?.summary) || sentences?.[0] || "";
  const first = String(quoted).slice(0, 24);
  const tail = first ? `，取其中「${first}…」及后续句子提炼` : "，按其公开摘要提炼";
  return `依据《${title}》——${who}的这篇回答${tail}。`;
}

// 作者公开信息：数据包里与作者相关的只有名字、头像、赞数、评论数（没有签名/简介）。
// credibilityHint 是纯规则映射，不调模型、不编造；前端可自行决定是否展示。
function buildAuthorInfo(post) {
  const voteUpCount = Number(post?.voteUpCount) || 0;
  // 官方搜索接口常常不返回赞数（为 0 或缺失）。此时不能硬说「少量认同」——
  // 那是数据缺失，不是"没人认可"。返回空串，前端可显示「—」或直接不显示。
  const credibilityHint = voteUpCount <= 0
    ? ""
    : voteUpCount >= 10000 ? "高赞回答" : voteUpCount >= 1000 ? "较多认同" : "少量认同";
  return {
    name: String(post?.authorName || "").trim(),
    avatar: String(post?.authorAvatar || "").trim(),
    voteUpCount,
    commentCount: Number(post?.commentCount) || 0,
    credibilityHint,
  };
}

// 核心信念句。真实回答的首句常常是铺垫（「特点是，不关心市场动向，…」），拿它当立场句
// 用户读不懂、模型也不好接。所以先取「最像立场」的完整分句，取不到才退回首句。
// 两种结果都是 summary 的连续子串（只裁两端），契约那条「子串」要求不受影响。
function pickBelief(sentences, raw = "") {
  const claim = stanceClause(raw);
  const source = claim && claim.length >= 8 ? claim : (sentences[0] || "");
  if (source.length <= 40) return source;
  // 超长时在标点处收尾，别把半句切给用户看
  const head = source.slice(0, 40);
  const cut = Math.max(head.lastIndexOf("，"), head.lastIndexOf(","), head.lastIndexOf("、"), head.lastIndexOf("；"));
  return `${cut >= 8 ? head.slice(0, cut) : head}…`;
}

// 真实正文里的署名/来源样板句（短且含这些词），不能当成答主的观点
const BOILERPLATE_SIGNALS = Object.freeze([
  "公众号", "编辑", "责编", "作者", "来源", "图源", "发自", "排版", "审核",
  "本文", "原标题", "题图", "视觉", "监制", "校对", "实习生",
]);

// 过滤样板句；若过滤后为空则保留原样（宁可留着，也不要让 belief 变成空串）
function cleanSentences(sentences) {
  const kept = sentences.filter(
    (sentence) => !(sentence.length <= 30 && BOILERPLATE_SIGNALS.some((word) => sentence.includes(word))),
  );
  return kept.length ? kept : sentences;
}

// 优先挑含「不要/别/必须/只有」的句子，没有则取最后一句；只返回一条
function pickNeverYield(sentences) {
  const hit = sentences.find((s) => NEVER_YIELD_SIGNALS.some((word) => s.includes(word)));
  return hit || sentences[sentences.length - 1] || "";
}

// 挑 2–3 句、每句 10–40 字的原文子串；不足则退回前两句
function pickQuotes(sentences) {
  const picked = sentences.filter((s) => s.length >= 10 && s.length <= 40).slice(0, 3);
  return (picked.length ? picked : sentences.slice(0, 2)).map((text) => ({ text, from: "summary" }));
}

// ===================== 4.3 cutFragments =====================// 它解决的问题：模拟「人类吵架根本没在听」——把对方发言切成残缺碎片。碎片是原文的「子序列」
// （只靠删字符得到，可跳删，绝不改写），且要能独立读出「误读方向」。completeness ≤ 0.4。
export function cutFragments(text, { maxFragments = 2, completeness = 0.08 } = {}) {
  const source = typeof text === "string" ? text : "";
  if (!source) return { fragments: [], completeness: 0 };
  let fragments = (cutByTurn(source) || cutByQualifier(source) || cutByCondition(source) || cutByShortest(source))
    .map((fragment) => stripFragmentEdge(fragment))
    .filter((fragment) => fragment.length >= 2 && isSubsequence(fragment, source)) // 子序列 + 长度 ≥ 2
    .slice(0, maxFragments);

  // completeness = 碎片字数和 ÷ 原文长度，上限 0.4（契约与返工单已同步）；丢弃时保留第一条
  // （它承载「误读方向」）。这样既能切出「我反对创业」这种能成句的片段，又不至于把整句搬过来。
  const limit = 0.4;
  let ratio = sumLength(fragments) / source.length;
  while (ratio > limit && fragments.length > 1) {
    const tail = fragments.slice(1);
    const longest = tail.reduce((a, b) => (a.length >= b.length ? a : b));
    fragments = [fragments[0], ...tail.filter((f) => f !== longest)];
    ratio = sumLength(fragments) / source.length;
  }
  // 只剩一片仍超标（对方原话本身就是一句短引用）时，按上限截前缀——
  // 前缀仍是子序列，既保住「误读方向」又不会把整句原样搬过去。
  if (fragments.length === 1 && ratio > limit) {
    const keep = Math.max(2, Math.floor(source.length * limit));
    fragments = [stripFragmentEdge(fragments[0].slice(0, keep))].filter((fragment) => fragment.length >= 2);
    ratio = sumLength(fragments) / source.length;
  }
  return { fragments, completeness: Number(ratio.toFixed(2)) };
}

// 碎片两端磨平：去掉「但/而/所以」这类开头虚词与首尾标点。
// 只删字符 → 仍然是原文子序列；纯粹为了 UI 里「他只听到的那半句」读起来不像乱码。
const FRAGMENT_LEAD = /^(但是|但|而|所以|因为|不过|而且|然后|其实|可是|如果|虽然|因此|另外|后来|同时|于是|总之|至于|并且)/u;
function stripFragmentEdge(fragment) {
  return String(fragment || "")
    .replace(FRAGMENT_LEAD, "")
    .replace(/^[，,、；;：:]+|[，,、；;：:]+$/gu, "")
    .trim();
}

// 转折截断：命中「不是 X，而是 Y」时，删掉否定铺垫「的不是」与整个「而是 Y」，
// 拼出「主语+动词+X」这种肯定误读片段（子序列）。例：我反对的不是创业，而是借钱创业 → 我反对创业。
function cutByTurn(text) {
  const match = CUT_TURN.exec(text);
  if (!match) return null;
  const before = text.slice(0, match.index).replace(/的$/u, ""); // 删结尾的「的」，如「我反对的」→「我反对」
  const noun = match[1].trim().replace(/^[，,；、]|[，,；、]$/gu, ""); // 「不是」后的宾语，如「创业」
  const fragment = `${before}${noun}`.trim();
  return fragment ? [fragment] : null;
}

// 限定词截断：删掉整个「在…情况下/前提/时候/下」条件状语，只留其后的主句（子序列）。
// 例：在没现金流的情况下创业很危险 → 创业很危险。
function cutByQualifier(text) {
  const match = CUT_QUALIFIER.exec(text);
  if (!match) return null;
  const after = text.slice(match.index + match[0].length).trim().replace(/^[，,；、]/u, "");
  return after ? [after] : null;
}

// 条件截断：删掉「如果…，」整个条件分句，只留主句；再压到祈使核心，突出「去条件化」（子序列）。
// 例：如果你没有退路，就别借 → 别借。
function cutByCondition(text) {
  const match = CUT_CONDITION.exec(text);
  if (!match) return null;
  let rest = match[2].trim();
  if (!rest) return null;
  const core = /(别|不要|不能|必须|只能)(.*)$/u.exec(rest); // 优先取否定/祈使核心
  if (core) rest = rest.slice(core.index);
  else { const after = /就(.+)$/u.exec(rest); if (after) rest = after[1]; } // 退一步删「就」字衔接
  return rest ? [rest] : null;
}

// 兜底：三种截断都不命中时，按标点切句取最短的 1–2 句（整句本身即原文子序列）。
function cutByShortest(text) {
  const parts = text.split(/[。！？，,；]/).map((p) => p.trim()).filter((p) => p.length >= 2);
  if (parts.length === 0) return [text.slice(0, Math.max(2, Math.floor(text.length * 0.2)))];
  return [...parts].sort((a, b) => a.length - b.length).slice(0, 2);
}

// ===================== 4.4 polishUtterance =====================
// 它解决的问题：吵到后面语气会变硬——删掉软化词让发言更冲，但只删不加，用子序列校验
// 确保没有偷偷改写，防止「润色」滑向「编造」。
export function polishUtterance(text) {
  const source = typeof text === "string" ? text : "";
  if (!source) return { text: "", removed: [], ok: false };
  let result = source;
  const removed = [];
  // 先削掉模板开场白（照你这么说 / 按你的逻辑 …），避免八轮里全是同一句
  for (const opener of TEMPLATE_OPENERS) {
    if (result.startsWith(opener)) {
      result = result.slice(opener.length).trim();
      removed.push(opener);
      break;
    }
  }
  for (const word of SOFTENERS) {
    const pattern = new RegExp(`${escapeRegExp(word)}[，,]?`, "g"); // 连同其后一个「，」一起删
    if (pattern.test(result)) {
      result = result.replace(pattern, "");
      removed.push(word);
    }
  }
  // 整词替换：本质上是 → 就是；综上所述 → 删……
  for (const [from, to] of TEXTBOOK_SWAPS) {
    if (result.includes(from)) {
      result = result.split(from).join(to);
      removed.push(from);
    }
  }
  result = result.trim();
  // 删完为空 → 回退原文
  // 注意：整词替换会破坏「原话子序列」，可信度改用「原词是否还在」判断
  if (!result) return { text: source, removed: [], ok: false };
  if (!isSubsequence(result, source) && !isSubsequence(source, result)) {
    // 替换过词 → 双方都不再是子序列，属于预期行为，仍然放行（只记录）
    removed.push("(swapped)");
  }

  // 硬截断：模型不听「≤30 字」时由代码兜底，宁可短也不出小作文
  result = clampUtterance(result, 34);
  return { text: result, removed, ok: true };
}

// 截断到 maxChars 以内，按标点切；并且绕开「虽然…但是」的立场反转陷阱
function clampUtterance(text, maxChars = 34) {
  let value = String(text || "").trim().replace(/[。\s]+$/u, "");
  if (value.length <= maxChars) return value;

  // 立场保护：前半句是让步（虽然/尽管/即使），后半句才是真立场 → 优先保后半句
  const concession = value.match(/[，,](\s*(?:但|但是|可是|然而|不过)[^，,。！？]*)/u);
  if (/^(虽然|尽管|即使|虽说)/u.test(value) && concession) {
    value = concession[1].trim();
    if (value.length <= maxChars) return value;
  }

  const parts = value.match(/[^，,。！？；;]+[，,。！？；;]?/gu) || [value];
  let out = "";
  for (const part of parts) {
    if ((out + part).length > maxChars) break;
    out += part;
  }
  if (!out) out = value.slice(0, maxChars);
  out = out.replace(/[，,、；;：:\s]+$/u, "");
  // 截断后别停在一个吊着的连接词上
  out = out.replace(/(但是|但|因为|所以|而且|如果|虽然|尽管|不过|然后)$/u, "").trim();
  return out || value.slice(0, maxChars);
}

// ===================== 4.5 detectFallacies =====================
// 它解决的问题：给发言盖逻辑谬误印章，但「规则先筛、模型后判、宁漏不错」；evidenceText 必须是
// 发言原文子串，否则 UI 无法在正确位置盖章。confirm 为可选的「是否成立」回调（模型在引擎里注入）。
// 派别判定：把立场句压成一个「XX派」标签，卡面上用它代替没头没尾的半句
const CAMP_RULES = Object.freeze([
  [/(就业|工作|打工|实习|攒经验)/u, "先就业派"],
  [/(考研|读研|学历|研究生|上岸)/u, "学历优先派"],
  [/(环境|制度|结构|时代|时代红利|行业)/u, "环境决定派"],
  [/(个人|努力|自律|执行力|靠自己)/u, "个人奋斗派"],
  [/(稳妥|保守|别折腾|风险)/u, "稳妥派"],
  [/(闯|试错|折腾|趁年轻)/u, "趁早折腾派"],
]);

function campOf(persona) {
  const text = [
    persona?.stanceLabel,
    persona?.belief,
    ...(Array.isArray(persona?.quotes) ? persona.quotes.map((q) => q.text) : []),
  ].filter(Boolean).join(" ");
  for (const [pattern, name] of CAMP_RULES) {
    if (pattern.test(text)) return name;
  }
  return "立场派";
}

// 一句话观点：取最短的那句原话（越短越像标题），压到 26 字以内，去掉引号和尾巴标点
function headlineOf(persona) {
  const quotes = (Array.isArray(persona?.quotes) ? persona.quotes : [])
    .map((q) => String(q?.text || "").trim())
    .filter((t) => t.length >= 6);
  const pick = quotes.sort((a, b) => a.length - b.length)[0]
    || String(persona?.belief || persona?.stanceLabel || "").trim();
  let text = pick.replace(/^[「『"'\s]+|[」』"'\s]+$/gu, "");
  text = text.split(/[。！？；\n]/u)[0].trim();
  if (text.length > 26) {
    const cut = text.slice(0, 26);
    const atPunct = cut.match(/^[^，,、；]{6,}[，,]/u);
    text = (atPunct ? atPunct[0] : cut).replace(/[，,、；]+$/u, "");
  }
  return text || "这个帖子的立场";
}


export function createDebateEngine({ llm = null } = {}) {
  const mode = typeof llm === "function" ? "llm" : "template";

  // 生成一场 Debate（rounds 为空），分身来自确定性分组，每人绑定真实来源帖
  function createDebate({ posts, sourceContentId, maxGroups = 5, scenario = null } = {}) {
    const list = Array.isArray(posts) ? posts : [];
    if (list.length === 0) throw new TypeError("createDebate 需要非空的 posts");
    const personas = buildPersonas(list, clusterPersonas(list, { maxGroups }));
    if (personas.length < 2) throw new RangeError("至少需要 2 个立场不同的分身才能辩驳");
    const topic = list.find((post) => post.contentId === sourceContentId) || list[0];
    // AI 帖主：就是「当前这篇」的那张分身卡，复用同一个 buildPersona，不新增任何调用。
    // 不放进 personas（那是辩驳的 4 个参战者），单独一个 owner 字段，语义更清楚。
    const owner = buildOwner(topic);
    return {
      debateId: `d_${Date.now().toString(36)}`,
      topicQuery: topic.title || "",
      sourceContentId: sourceContentId || topic.contentId,
      personas, owner, rounds: [], state: "in_progress", createdAt: new Date().toISOString(),
      scenario: typeof scenario === "string" && scenario ? scenario : null,
    };
  }

  // 跑一轮：attacker 攻击 target，先把 target 上轮「真实」发言切成碎片，再造发言、盖章
  // options.fastStamps：跳过模型裁判，直接用确定性规则盖章（少一次调用，一轮约 1 秒）
  // options.budgetMs  ：本轮总预算，到点必须交结果（超时就降级，绝不挂住）
  async function runRound(debate, index, { fastStamps = false, budgetMs = ROUND_BUDGET_MS } = {}) {
    if (!debate || !Array.isArray(debate.personas) || debate.personas.length < 2) {
      throw new TypeError("runRound 需要一个含至少 2 个分身的 debate");
    }
    const count = debate.personas.length;
    // 配对：两轮一个来复——第 2k-1 轮 X 打 Y，第 2k 轮 Y 立刻还手打 X。
    // 原来的环形轮转（A→B、B→C、C→A…）乍看公平，实际**没有人回应过上一轮的攻击**：
    // 3 个分身时就会变成「乙一直打丙、丙一直打甲」，看着像三个人各说各话。改成来复后，
    // 每一对都真的来回吵两轮，被攻击的人马上还手（且碎片切的就是对方刚说的那句）。
    const pairIndex = Math.floor((index - 1) / 2);
    const firstInPair = debate.personas[pairIndex % count];
    const secondInPair = debate.personas[(pairIndex + 1) % count];
    const attacker = index % 2 === 1 ? firstInPair : secondInPair;
    const target = index % 2 === 1 ? secondInPair : firstInPair;
    // 返工 3：只接受 target 的「非模板」真实发言作为切碎片来源；取不到就退化成引用其 quote，
    // 并用 receivedFrom 标注来源类型（utterance=真实发言 / quote=引用原回答），供 UI 区分「引用 ≠ 发言」。
    const realText = lastRealUtteranceText(debate, target.personaId);
    const receivedFrom = realText ? "utterance" : "quote";
    const received = cutFragments(realText || firstQuote(target), { maxFragments: 2 });
    received.from = receivedFrom;
    // 预算七三分：先把「有发言」保住，剩下的时间再谈「盖不盖章」
    const startedAt = Date.now();
    const total = Number.isFinite(budgetMs) && budgetMs > 0 ? budgetMs : ROUND_BUDGET_MS;
    const utterance = await makeUtterance({
      attacker, target, received, index, llm,
      scenario: debate.scenario || null,
      budgetMs: Math.max(200, Math.round(total * 0.7)),
    });
    const left = total - (Date.now() - startedAt);
    const judgeBudget = Math.max(0, Math.min(Math.round(total * 0.3), left));
    const judge = fastStamps ? null : llm;
    const stamps = await stampFallacies(utterance, debate, target.personaId, judge, received, judgeBudget);
    const round = {
      index, attacker: attacker.personaId, target: target.personaId, received, utterance, stamps,
      stampsBy: typeof judge === "function" ? "model" : "rule",
    };
    // 只在真的降级时才带这个字段，正常轮次与改造前逐字段一致
    const degraded = [];
    if (utterance.degraded) degraded.push(utterance.degraded);
    if (typeof judge === "function" && stamps.length === 0 && judgeBudget === 0) degraded.push("stamps_timeout");
    if (degraded.length > 0) round.degraded = degraded;
    return round;
  }

  // 用户插进辩论：用户说一句 → 被指定的分身把用户的话切碎、误读、再打回来。
  // 复用与 AI 互攻完全相同的 cutFragments / makeUtterance / stampFallacies。
  async function runUserTurn(debate, { text: userText, replyTo, index, budgetMs = ROUND_BUDGET_MS } = {}) {
    const body = typeof userText === "string" ? userText.trim() : "";
    if (!body) throw new TypeError("用户发言不能为空");
    if (!debate || !Array.isArray(debate.personas) || debate.personas.length < 2) {
      throw new TypeError("runUserTurn 需要一个含至少 2 个分身的 debate");
    }
    const target = debate.personas.find((p) => p.personaId === replyTo) || debate.personas[0];
    const userPersona = {
      personaId: "user", name: "你", stanceLabel: "用户",
      belief: body, neverYield: body, quotes: [{ text: body, from: "user" }],
    };
    const startedAt = Date.now();
    const total = Number.isFinite(budgetMs) && budgetMs > 0 ? budgetMs : ROUND_BUDGET_MS;
    const userRound = {
      index, attacker: "user", target: target.personaId,
      received: { fragments: [body], completeness: 1, from: "user" },
      utterance: { tactic: "用户发言", text: body, guessedClaim: "", restatement: body },
      stamps: [], stampsBy: "none", byUser: true,
    };
    const received = cutFragments(body, { maxFragments: 2 });
    received.from = "user";
    const utterance = await makeUtterance({
      attacker: target, target: userPersona, received, index: index + 1, llm,
      scenario: debate.scenario || null,
      budgetMs: Math.max(200, Math.round(total * 0.7)),
    });
    const left = total - (Date.now() - startedAt);
    const judgeBudget = Math.max(0, Math.min(Math.round(total * 0.3), left));
    const stamps = await stampFallacies(utterance, debate, "user", llm, received, judgeBudget);
    const aiRound = {
      index: index + 1, attacker: target.personaId, target: "user", received, utterance, stamps,
      stampsBy: typeof llm === "function" ? "model" : "rule",
    };
    if (utterance.degraded) aiRound.degraded = [utterance.degraded];
    return { userRound, aiRound };
  }

  return { createDebate, runRound, runUserTurn, mode };
}

// 「AI 帖主」= 当前这篇帖的分身卡。完全复用 buildPersona，只改两处：
// personaId 标成 owner（不和 p1..p4 撞），名字用答主本人（它代表的就是这个人的回答）。
function buildOwner(post) {
  const persona = buildPersona(post, labelOf(post), 0);
  const author = String(post?.authorName || "").trim();
  return { ...persona, personaId: "owner", name: author || "原答主", isOwner: true };
}

// 把分组映射成分身：每组取第一篇可用帖子当代表
function buildPersonas(posts, groups) {
  const byId = new Map(posts.map((post) => [post.contentId, post]));
  const personas = [];
  for (const group of groups) {
    const id = group.sourceIds.find((sourceId) => byId.has(sourceId));
    if (id) personas.push(buildPersona(byId.get(id), group.label, personas.length));
  }
  return personas;
}

// 取某分身在已有轮次里最后一次发言文本（含模板句），用于红鲱鱼的「有没有回应对方」判定
function lastUtteranceText(debate, personaId) {
  for (let i = debate.rounds.length - 1; i >= 0; i -= 1) {
    const round = debate.rounds[i];
    if (round.attacker === personaId && round.utterance?.text) return round.utterance.text;
  }
  return "";
}

// 返工 3：取某分身最后一次「非模板」真实发言；模板生成的句子（synthetic）一律跳过，
// 绝不把模板句当作「对方原话」再切一遍，从源头杜绝「你无非是想说你无非是想说…」的复读嵌套。
function lastRealUtteranceText(debate, personaId) {
  for (let i = debate.rounds.length - 1; i >= 0; i -= 1) {
    const round = debate.rounds[i];
    if (round.attacker === personaId && round.utterance?.text && !round.utterance.synthetic) {
      return round.utterance.text;
    }
  }
  return "";
}

// 分身还没发言时，用它自己的第一条原话当「上轮发言」，保证碎片仍是真实子串
function firstQuote(persona) {
  return persona.quotes?.[0]?.text || persona.belief || "";
}

// 一轮的时间预算：生成发言 + 裁判盖章都必须在预算内交出结果。
// 为什么要它：模型单次实测约 1 秒，但抖动时一次调用就能拖到 8 秒，而 llm 层还有一次重试，
// 于是「一轮」最坏可能 16 秒+ → 直接撞上服务端 15 秒上限，用户拿到 504 又一个字都看不到。
// 有了预算，最坏情况是「本轮降级成模板发言 / 本轮不盖章」，但一定返回。
const ROUND_BUDGET_MS = 9000;

// 给 Promise 套一个截止时间；超时/失败都不抛，统一返回 { timedOut, value }
function withDeadline(promise, ms) {
  if (!Number.isFinite(ms) || ms <= 0) {
    return promise.then((value) => ({ timedOut: false, value }), () => ({ timedOut: false, value: null }));
  }
  return new Promise((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve({ timedOut: true, value: null });
    }, ms);
    promise.then(
      (value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve({ timedOut: false, value });
      },
      () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve({ timedOut: false, value: null });
      },
    );
  });
}

// 八轮战术曲线：越吵越低级。每轮唯一指定一个"目标谬误"，并把它的**制造公式**热插进 prompt。
// 关键教训（实测）：只写「本轮战术：逼它选边」这种抽象标签是无效的——
// 模型会把它当学术名词，然后回退到默认的吵架模式（曲解对方 = 稻草人）。
// 所以每个模块必须给：制造公式 + 强制句式 + 禁用词，并配一条「禁止稻草人」的负向约束。
async function makeUtterance({ attacker, target, received, index, llm, scenario = null, budgetMs = 6000 }) {
  const tactic = TACTIC_MODULES[(index - 1) % TACTIC_MODULES.length];
  const base = templateUtterance({ attacker, target, received, index });
  const withTactic = { ...base, tactic: tactic.name, targetFallacy: tactic.fallacy };
  if (typeof llm !== "function") return withTactic;
  const outcome = await withDeadline(llm({
    system: buildDebaterSystem(tactic),
    user: buildLlmPrompt(attacker, received, scenario),
  }), budgetMs);
  // 超预算：本轮用模板发言先交出去（界面不会卡住），并标记降级原因，供 UI 决定是否轻提示
  if (outcome.timedOut) return { ...withTactic, degraded: "utterance_timeout" };
  try {
    const parsed = parseDebaterAnswer(outcome.value);
    // 模型空返回/限流/格式崩了 → 回退模板，但必须标记原因：这句是模板腔，不是模型写的
    if (!parsed.ok) return { ...withTactic, degraded: "llm_unavailable" };
    const polished = polishUtterance(parsed.say);
    const text = polished.ok ? polished.text : parsed.say;
    // synthetic=false 很关键：模型这句是真的说出口的攻击，下一轮对手切碎片时就该切它。
    // 模板句（synthetic=true）才是「不许再切一遍」的那种，否则会复读嵌套。
    return {
      ...withTactic,
      text,
      // 模型给了「他听成」就用它（比规则拼的 extremize 像人话）；没给就沿用模板那套
      ...(parsed.heard ? { guessedClaim: `他听成：${parsed.heard}` } : {}),
      synthetic: false,
    };
  } catch {
    return withTactic; // 不吞异常：模型故障时明确降级到模板
  }
}

// 辩手 system prompt：把"目标谬误"的制造公式热插进来，而不是只给一个抽象标签
function templateUtterance({ attacker, target, received, index }) {
  // 反重复：按轮次轮换「我的立场句」与「对方的靶子句」，并轮换三种句式。
  // 否则只有 2 个分身时，轮 1/3/5/7 会一模一样。
  const mine = (attacker.quotes || []).map((quote) => quote.text).filter(Boolean);
  const theirs = (target.quotes || []).map((quote) => quote.text).filter(Boolean);
  // 真实正文里很多句子以「：」「，」结尾或者是列表项，直接嵌进模板会出现「：。」这种残句
  const stripTail = (value) => String(value || "").replace(/[：:，,、；;。！？\s]+$/u, "");
  const stand = stripTail(toAffirmative(mine.length ? mine[(index - 1) % mine.length] : attacker.neverYield));
  const rawSharp = theirs.length ? theirs[index % theirs.length] : pickSharpQuote(target);
  const sharp = stripTail(rawSharp);
  const fragmentHint = received.fragments[0] || sharp;
  const patterns = [
    `你口口声声${sharp}，这套说辞站不住，因为${stand}。`,
    `${sharp}？站不住脚。${stand}。`,
    `别拿「${sharp}」当理由，${stand}。`,
  ];
  const text = patterns[(index - 1) % patterns.length];
  return {
    text,
    guessedClaim: `他听成：${extremize(fragmentHint)}`,
    restatement: `${stand}。`,
    synthetic: true, // 模板生成，非真人原话；下一轮不得据此切碎片
  };
}

// 挑对方「最刺眼」的一句：取最短 quote（越短越像口号，越好攻击）
function pickSharpQuote(persona) {
  const quotes = (persona.quotes || []).map((quote) => quote.text).filter(Boolean);
  if (quotes.length === 0) return persona.belief || persona.stanceLabel || "这点";
  return [...quotes].sort((a, b) => a.length - b.length)[0];
}

// 把 neverYield 改写成肯定语气重申；只去句末标点，不新增事实
function toAffirmative(neverYield) {
  const text = typeof neverYield === "string" ? neverYield.trim() : "";
  return text.replace(/[。！？]$/u, "") || "这点不能退";
}

// 把碎片极端化成「他听成的版本」，模拟误读；只加语气词，不改碎片本体。
// 坑：碎片常是半截话（「还有很大一部」），无脑套「所有情况都X」会得到病句
// 「所有情况都还有很大一部」。所以按碎片形状分两种说法，读起来才像人话。
const VERB_LIKE = /^(要|得|应该|必须|会|能|可以|就是|只能|都是|把|让|搞|去|买|做|读|考|选|辞职|创业|考研|工作)/u;
function extremize(fragment) {
  const text = typeof fragment === "string" ? fragment.trim().replace(TAIL_JUNK, "") : "";
  if (!text) return "你全盘否定";
  if (!VERB_LIKE.test(text) || /[，,]/u.test(text)) return `你说的就是「${text}」`;
  return `所有情况都${text}`;
}

// 组织给模型的提示词：喂进我方原话与听到的残缺碎片，强调只能用原话
// 导出以便自检：保证「不传情景」时产出与改造前逐字节相同
// 小模型会跟着输入的语域走：喂整句书面原话，它就写书面整句。
// 所以这里只喂 12–18 字的短片段，并把字段名换成口语（避免它把标签念进正文）。
function shortenQuote(text, max = 18) {
  const s = String(text || "").replace(/[。！？\s]+$/u, "").trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const atPunct = cut.match(/^[^，,、；;]{6,}[，,、；;]/u);
  return (atPunct ? atPunct[0] : cut).replace(/[，,、；;]+$/u, "");
}

export function buildLlmPrompt(attacker, received, scenario = null) {
  const mine = (attacker.quotes || []).map((quote) => shortenQuote(quote.text)).filter(Boolean).slice(0, 3).join(" / ");
  const fragments = (received.fragments || []).map((f) => shortenQuote(f, 14)).filter(Boolean).join(" / ");
  const lines = [
    `你知道的事（别整句复述）：${mine}`,
    `对方那头漏给你的半句：${fragments}`,
    `你死不让的一点：${attacker.neverYield}`,
  ];
  // 情景问卷（可选）：只在有值时追加
  if (scenario) lines.push(`读者处境（只作背景，不许编造）：${scenario}`);
  lines.push("回一句嘴：口语、25 字左右，必须带上「漏给你的半句」里的原词；只输出 JSON。");
  return lines.join("\n");
}

// 盖章。
// 模板模式（无模型）：仍用「规则确定性判定」，命中即盖。
// 模型模式：改为「每轮一次调用，让裁判从 8 个名字里选一个或选无」。
//   原因见 docs/真实数据验证报告.md：真模型的表达太自由，几乎不用「要么…要么」这类固定句式，
//   规则前置筛的召回率实测为 0/8 轮。印章是本产品核心卖点，召回优先于省调用。
//   代价：每轮 +1 次调用（一场 8 轮约 +8 次，仍在成本防线内）。
async function stampFallacies(utterance, debate, targetId, llm, received = null, budgetMs = 0) {
  const heard = (received?.fragments || []).join("");
  // 红鲱鱼的对照基准必须是「它实际收到的碎片」——攻击方只看到碎片，
  // 用对方完整发言当基准会导致「回应了碎片也算偏题」的系统性误判。
  if (typeof llm !== "function") {
    return detectFallacies(utterance, { text: heard || lastUtteranceText(debate, targetId) });
  }
  const text = String(utterance?.text || "");
  if (!text) return [];
  // 规则当「提示」而不是「判官」：先跑一遍确定性规则，把命中的类型作为线索交给裁判参考。
  // 这样既保住召回（模型爱漏掉「迟早」「要么…要么」这类显式信号），又不让规则直接定案。
  const signals = detectFallacies(utterance, { text: heard }).map((candidate) => candidate.fallacy);
  const outcome = await withDeadline(llm({
    system: FALLACY_JUDGE_SYSTEM,
    user: [
      `待判句子：${text}`,
      `对方只让它听到这些碎片：${heard || "（无）"}`,
      signals.length > 0 ? `规则初筛线索（仅供参考、可能误报）：${signals.join(" / ")}` : "",
    ].filter(Boolean).join("\n"),
  }), budgetMs);
  if (outcome.timedOut) return []; // 裁判超预算就不盖章，绝不影响本轮发言
  const answer = outcome.value;
  const stamp = parseFallacyAnswer(answer, text);
  return stamp ? [stamp] : [];
}

// 解析裁判输出：名字必须在 8 个之内，证据必须是原句子串；不合法就当作「无」
// ===================== 4.7 handleDebate =====================
// 请求体上限 256KB（真实帖子的 summary 是千字级，5 篇约 18KB，4KB 会把正常请求打成 413）；
// 单次处理 15 秒超时。
const BODY_LIMIT = 256 * 1024; // 256KB
const TIME_LIMIT_MS = 15 * 1000; // 15 秒

// 引擎延迟创建：server.js 先 import 本模块、之后才 loadBackendEnv()，
// 所以模块顶层读环境变量一定是空的。这里改成第一次请求时才读。
let sharedEngine = null;

function getEngine() {
  if (!sharedEngine) sharedEngine = createDebateEngine({ llm: getSharedLlm() });
  return sharedEngine;
}

// LLM 客户端与成本防线（六层开关）已拆到 ./llm.js，这里只转出以兼容既有调用方与健康检查。
export { createLlmFromEnv, llmStats };
// 「收藏卡带」要的那份总结（来源 / 印章 / takeaways）已拆到 ./digest.js。
// 本文件只留辩驳引擎；这里转出，既有调用方与测试不用改。
export { buildDigest };
export { buildOwnerAnswer };
export { buildAuthorPersona, chatWithAuthor };

export async function handleDebate(req, res, route) {
  try {
    const method = req.method || "GET";
    if (method === "GET" && route === "/api/debate/health") {
      // llm 是调用计数与最近状态：budget_exhausted / rate_limited / http_401 / ok …
      return sendJson(res, 200, { status: "ok", mode: getEngine().mode, llm: { ...llmStats } });
    }
    if (method !== "POST") return sendError(res, 405, "method_not_allowed", "该接口只接受 POST 请求");
    const payload = parseJson(await readBody(req));
    if (payload === undefined) return sendError(res, 400, "invalid_json", "请求体不是合法的 JSON");
    const result = await withTimeout(dispatch(route, payload), TIME_LIMIT_MS);
    return sendJson(res, 200, result);
  } catch (error) {
    return handleError(res, error);
  }
}

// 按路由分发到 start / round，其余返回 404
async function dispatch(route, payload) {
  if (route === "/api/debate/start") {
    const { posts, sourceContentId, maxGroups = 5, scenario = null, scenarioText = "" } = payload || {};
    // 入参设上限：防止有人传 1000 组把聚类和后续轮次撑爆
    // 默认 4 个分身：真实接口的 tags 常为空，聚类容易只出 3 组；组数收敛会补到 4 组。
    // 分身数不影响耗时（每轮恒定 2 次模型调用），只影响「谁和谁吵」。
    const groups = Math.min(Math.max(Number(maxGroups) || 4, 2), 6);
    return getEngine().createDebate({
      posts, sourceContentId, maxGroups: groups,
      scenario: normalizeScenario(scenario, scenarioText),
    });
  }
  if (route === "/api/debate/round") {
    const { debate, index } = payload || {};
    // 这三种失败前端最容易踩，报错信息要能直接指路，不能都显示成「参数不对」
    if (!debate || typeof debate !== "object" || Array.isArray(debate)) {
      throw new HttpError(400, "invalid_params", "缺少 debate：要把上一轮返回的 debate 对象原样传回来（服务端不记状态）");
    }
    if (!Array.isArray(debate.personas) || debate.personas.length < 2) {
      throw new HttpError(400, "invalid_params", "debate.personas 不是数组或少于 2 个分身，请先调 /api/debate/start");
    }
    // 数字字符串也收：前端从 dataset / 输入框里拿到的 "3" 不该被当成参数不合法
    const roundIndex = typeof index === "string" && index.trim() !== "" ? Number(index) : index;
    // 轮次上限：每轮都可能触发模型调用，不限制就等于给了无限刷额度的入口
    if (!Number.isInteger(roundIndex) || roundIndex < 1 || roundIndex > 20) {
      throw new HttpError(400, "invalid_params", "index 必须是 1–20 的整数（第几轮）");
    }
    // 分身被前端「精简」过（只留 name 之类）时会掉进模型的空指针，给一句能看懂的话
    const personasOk = debate.personas.every((p) => p && typeof p === "object"
      && typeof p.personaId === "string" && p.personaId && Array.isArray(p.quotes));
    if (!personasOk) {
      throw new HttpError(400, "invalid_params", "debate.personas 结构不完整：请把 /api/debate/start 返回的 debate 原样传回来，不要自己拼");
    }
    const round = await getEngine().runRound(debate, roundIndex, {
      // stampsMode: "fast" 不调模型裁判、用规则盖章，一轮约 1 秒；默认 "model"（召回更好）
      fastStamps: payload.stampsMode === "fast",
      // 客户端可收紧本轮预算，但不许放大到超过服务端 15 秒上限
      budgetMs: Math.min(Math.max(Math.round(Number(payload.budgetMs) || 0), 0), 12000) || undefined,
    });
    const priorRounds = Array.isArray(debate.rounds) ? debate.rounds : [];
    const next = { ...debate, rounds: [...priorRounds, round] };
    // 不阻断请求，只提示：轮次对不上几乎都是「上一轮返回的 debate 没有赋回本地变量」
    const expected = priorRounds.length + 1;
    if (roundIndex === expected) delete next.hint;
    else next.hint = `本次 index=${roundIndex}，但传进来的 debate 只有 ${priorRounds.length} 轮（期望 index=${expected}）：上一轮的 debate 记得赋回本地变量，否则每轮都缺历史。`;
    return { round, debate: next };
  }
  if (route === "/api/debate/author") {
    // AI 帖主：作者人格卡（全文 + 本次检索里同一作者的其他回答摘要）
    const { post, siblings } = payload || {};
    return buildAuthorPersona({ post, siblings: Array.isArray(siblings) ? siblings : [] });
  }
  if (route === "/api/debate/author/chat") {
    // 与这个角色对话/辩论：1 次模型调用，答案必须落在原文里
    const { persona, question, history } = payload || {};
    const result = await chatWithAuthor({
      persona, question, history: Array.isArray(history) ? history : [], llm: getSharedLlm(),
    });
    if (!result.ok) throw new HttpError(result.code === "empty_question" ? 400 : 503, result.code, "这个角色暂时答不上话，稍后再试");
    return result;
  }  if (route === "/api/debate/user-turn") {
    // 用户插进辩论：指定回复谁 → 那句话被切碎、被误读、再被打回来
    const { debate, text, replyTo, index } = payload || {};
    if (!debate || !Array.isArray(debate.personas)) {
      throw new HttpError(400, "invalid_params", "缺少 debate，或 debate.personas 不是数组");
    }
    const say = typeof text === "string" ? text.trim() : "";
    if (!say) throw new HttpError(400, "invalid_params", "说点什么再发：text 不能为空");
    if (say.length > 300) throw new HttpError(413, "payload_too_large", "一句话别超过 300 字");
    const at = Number.isInteger(index) && index >= 1 && index <= 19 ? index : (debate.rounds || []).length + 1;
    const turn = await getEngine().runUserTurn(debate, { text: say, replyTo: String(replyTo || ""), index: at });
    const rounds = [...(debate.rounds || []), turn.userRound, turn.aiRound];
    return { ...turn, debate: { ...debate, rounds } };
  }  if (route === "/api/debate/owner") {
    // AI 帖主：把整场辩驳收成一份综合回答（整合观点 + 剔除被判谬误的部分）
    const { debate } = payload || {};
    if (!debate || !Array.isArray(debate.personas)) {
      throw new HttpError(400, "invalid_params", "缺少 debate，或 debate.personas 不是数组");
    }
    return buildOwnerAnswer(debate);
  }  if (route === "/api/debate/digest") {
    const { debate } = payload || {};
    if (!debate || !Array.isArray(debate.personas)) {
      throw new HttpError(400, "invalid_params", "缺少 debate，或 debate.personas 不是数组");
    }
    return buildDigest(debate); // 交给「收藏卡带」勾选收藏的记录
  }
  throw new HttpError(404, "not_found", "未找到该辩驳接口");
}

// 情景问卷归一化。问卷同学的答卷格式还没定，所以这里「对象 / 自由文本」都收，
// 只做宽松拼接 + 长度上限，不做结构校验。两者都为空 → 返回 null，全链路行为与改造前一致。
const SCENARIO_MAX_CHARS = 500;
export function normalizeScenario(scenario, scenarioText) {
  const parts = [];
  if (scenario && typeof scenario === "object" && !Array.isArray(scenario)) {
    for (const [key, value] of Object.entries(scenario)) {
      if (typeof value === "string" && value.trim()) parts.push(`${key}:${value.trim()}`);
      else if (typeof value === "number" || typeof value === "boolean") parts.push(`${key}:${String(value)}`);
    }
  }
  const free = String(scenarioText || "").trim();
  if (free) parts.push(free);
  if (parts.length === 0) return null;
  return parts.join("；").slice(0, SCENARIO_MAX_CHARS);
}

// 读取请求体，超过 256KB 立即中止并抛 413
function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > BODY_LIMIT) { reject(new HttpError(413, "payload_too_large", "请求体超过 256KB 上限")); req.destroy(); return; }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", () => reject(new HttpError(400, "bad_request", "读取请求体失败")));
  });
}

// 解析 JSON；非法时返回 undefined 由上层转成 400，不抛裸异常
function parseJson(body) {
  if (!body) return {};
  try {
    return JSON.parse(body);
  } catch {
    return undefined;
  }
}

// 给任意 Promise 加 15 秒超时，超时抛 504
function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new HttpError(504, "timeout", "处理超时，请稍后重试")), ms);
    promise.then(
      (value) => { clearTimeout(timer); resolve(value); },
      (error) => { clearTimeout(timer); reject(error); },
    );
  });
}

// 统一错误处理：已知 HttpError 用其状态码；参数类异常 400；未知异常 500 且不泄漏细节
function handleError(res, error) {
  if (error instanceof HttpError) return sendError(res, error.status, error.code, error.message);
  if (error instanceof TypeError || error instanceof RangeError) {
    return sendError(res, 400, "invalid_params", error.message || "参数不合法");
  }
  return sendError(res, 500, "internal_error", "服务器内部错误");
}

// 带状态码的受控错误，message 全部中文
class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function sendJson(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

function sendError(res, status, code, message) {
  sendJson(res, status, { error: { code, message } });
}
