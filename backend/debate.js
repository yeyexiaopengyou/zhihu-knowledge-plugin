// AI 辩驳引擎（零依赖 · ESM · 运行时不联网）
//
// 它解决的问题：把「同一主题下 3–5 个立场不同的人，在信息残缺下互相攻击」确定性地跑通，
// 产出契约（docs/AI辩驳-契约.md）定义的 Debate / Round，且每个分身都绑定一篇真实来源帖。
// 本模块不读上游 contrasts（接官方接口后会消失），自己用 tags + 摘要 + 热度分组。
//
// 三条设计底线：
//   1. 碎片是对方原文的「子序列」——只许删字符（可跳删、不可新增/替换/换序），绝不改写措辞。
//   2. completeness（残缺度）≤ 0.6（第一批 0.4 → 0.6：只喂 2 片时模型没语料可接，见 D10）。
//   3. llm = null 时必须能跑出完整结果；模板只从 persona.quotes 取句，绝不编造事实。

// ===================== 常量区（集中管理，禁止散落在函数里） =====================
const PERSONA_NAMES = Object.freeze(["甲方", "乙方", "丙方", "丁方", "戊方"]); // 分身中文显示名
const NEVER_YIELD_SIGNALS = Object.freeze(["不要", "别", "必须", "只有"]); // 绝不退让信号词

// 第一批（发言质量）的几个总闸：碎片片数/占比、一句脸上限、完整句喂到第几轮
const FRAGMENT_MAX = 3;         // 第 4–16 轮只喂碎片：3 片（D10，原 2 片）
const FRAGMENT_LIMIT = 0.6;     // 碎片字数占比上限（D10，原 0.4）
const UTTERANCE_MAX = 50;       // 一句发言的硬上限（原 45；用户要「一句话顶回去」）
const FULL_SENTENCE_ROUNDS = 3; // 第 1–3 轮喂对方的完整上句，之后才切碎片（D10）
const SAY_MIN = 15;             // 一句发言的下限：短于这个数就是口令，读不懂在说哪件事

// 快速重试（第二批拍板）：429 是「2.5 秒内快速返回的空回」，不是 6 秒超时。
// 三个闸门同时满足才重打一次：
//   ① 本局已用调用 < 24（留 2 次给帖主总结 + 约束结算，严守一局 ≤ 26 次红线）；
//   ② 本局重试次数 < 3；
//   ③ 已用 ≥ 21 的紧张区只给埋雷轮（第 4/8/12 轮）重打——章比发言更值钱。
const RETRY_FAST_MS = 2500;
const RETRY_MAX_PER_GAME = 3;
const RETRY_CALL_GATE = 24;
const RETRY_TIGHT_GATE = 21;
const RETRY_MAX_BUDGET_MS = 3000;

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

// 立场句提取、对象/方向判定、卡面主张的挑句逻辑全部搬到 stance-plan.js 了（一套词表，不两处漂移）。
// 这里只保留 re-export，供既有调用方（clusterPersonas 打标签、buildPersona、测试）继续用。

// 谬误相关的全部内容（8 个名字、规则判定、八轮战术、辩手与裁判 prompt、输出解析）已拆到 fallacies.js。
// 这里只导入引擎要用的部分，并 re-export detectFallacies 以兼容既有测试与调用方。
import {
  FALLACY_NAMES,
  TACTIC_MODULES,
  tacticForRound,
  buildDebaterSystem,
  buildFallacyBatchSystem,
  parseFallacyBatchAnswer,
  FALLACY_JUDGE_SYSTEM,
  detectFallacies,
  parseFallacyAnswer,
  parseDebaterAnswer,
  stripVerdictTalk,
  stripListMarkers,
  gateStamp,
  evidenceScore,
  MINE_ROUNDS,
  stageForDeepRound,
  buildDeepDebaterSystem,
  parseDeepDebaterAnswer,
} from "./fallacies.js";

// 弹药库：规则切「这位答主原帖里的真话」，零模型调用（不占一局 26 次预算）。
// 弹药必须是原帖真子串，空池就退到「靶词 + 碎片」，绝不退回 campaign（D14）。
import {
  bigramJaccard,
  extractExclusiveNgrams,
  extractCampAmmoFromPosts,
  rankAmmo,
  isStanceAmmo,
  longestCommonRun,
} from "./ammo.js";

export { detectFallacies } from "./fallacies.js";
export { parseDebaterAnswer } from "./fallacies.js";

// 观点抽取：逐篇抽「主张 + 理由 + 条件」，再由代码归并成 2–4 派（原来在 refineCamps 里手搓 prompt）。
import {
  buildExtractPrompt,
  parseExtractAnswer,
  clusterStances,
  EXTRACT_SYSTEM,
  buildRebuttalPrompt,
  parseRebuttals,
  buildUserStancePrompt,
  parseUserStance,
  fallbackUserStance,
  checkClaim,
  sanitizeReason,
} from "./stance-extract.js";
import { verifyConstraints } from "./fit.js";
import { buildConstraintReportPrompt, parseConstraintReport } from "./constraint-report.js";

// 立场判定与「动态 N 派」都在 ./stance-plan.js：纯规则、零模型调用。
// 这里 import 它的判定函数，保证「营卡」和「分身卡」用的是同一套词表（曾出现两处各判一次、
// 结果同一篇帖在营里是支持、在分身卡上是反对的事故）。
import {
  planStance,
  claimOf,
  attitudeOf,
  objectOf,
  splitSentences,
  stanceClause,
  LEAD_JUNK,
  TAIL_JUNK,
} from "./stance-plan.js";
export { stanceClause } from "./stance-plan.js";

// LLM 客户端（含六层成本防线）在 ./llm.js：辩驳引擎只依赖「一个 async 函数」这个形状，
// 换模型 / 换供应商 / 接看山算力都只改那一个文件。
import { createLlmFromEnv, llmStats, getSharedLlm } from "./llm.js";
// 交接给「收藏卡带」的那份总结在 ./digest.js：它属于对方的输入，不属于辩驳引擎
import { buildDigest } from "./digest.js";
import { buildOwnerAnswer, buildOwnerAnswerAsync, summarizeSelectedEntries } from "./owner.js";
import { buildAuthorPersona, chatWithAuthor } from "./author.js";

const DEEP_ROUND_TOTAL = 8;
const DEEP_HISTORY_WINDOW = 8;
const DEEP_MAX_CONSECUTIVE_FALLBACKS = 3;

function isDeepMode(debate) {
  return Boolean(debate && (debate.playMode === "deep" || debate.richDiscussion === true));
}

// ===================== 通用工具 =====================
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

// 分身标签：整句立场，一句都不切（第三批 D12：营名零截断，放不下交给 CSS 折行）
function labelOf(post) {
  const clause = stanceClause(post?.summary);
  return clause || "";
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
  if (!gist) return label.replace(TAIL_JUNK, "");
  // 零截断（D12）：标签 + 立场原句完整给出，展示层负责折行
  return `${label}·${gist}`;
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
  // 卡面：短标题（态度+对象）+ 立场宣言（一句人话，直接说该不该怎么做）
  const stance = stanceOf(persona);
  persona.camp = stance.title;
  persona.headline = stance.claim;
  persona.attitude = stance.attitude;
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
// （只靠删字符得到，可跳删，绝不改写），且要能独立读出「误读方向」。completeness ≤ 0.6（D10）。
export function cutFragments(text, { maxFragments = FRAGMENT_MAX, limit = FRAGMENT_LIMIT } = {}) {
  const source = typeof text === "string" ? text : "";
  if (!source) return { fragments: [], completeness: 0 };
  let fragments = (cutByTurn(source) || cutByQualifier(source) || cutByCondition(source) || cutByShortest(source))
    .map((fragment) => stripFragmentEdge(fragment))
    .filter((fragment) => fragment.length >= 2 && isSubsequence(fragment, source)) // 子序列 + 长度 ≥ 2
    .slice(0, maxFragments);

  // completeness = 碎片字数和 ÷ 原文长度，上限 0.6（D10）；丢弃时保留第一条
  // （它承载「误读方向」）。这样既能切出「我反对创业」这种能成句的片段，又不至于把整句搬过来。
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
// 一句话里有没有「立场」的字眼：判词被剥掉之后，残句必须至少沾一个，否则等于没观点。
const STANCE_MARKER = /(应该|不该|别|不必|没必要|得先|必须|不能|没法|同意|不同意|反对|支持|坚持|不如|才是|根本不|就是)/u;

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
  // 下判词（「…这条撑不起来」）：剥掉之后如果只剩半截、也没有任何立场，就别拿它糊弄用户，
  // 交给上层改用「主张 + 理由」的句子（用户实测点名过这句读不通、也没有观点）。
  const verdict = stripVerdictTalk(result);
  if (verdict.hit) {
    removed.push("(verdict)");
    const rest = verdict.text.trim();
    // 残句要能独立成立：沾立场词，或者至少是「主张 + 理由」两个分句。
    // 只有「面对现实生活的重重压力」这种半句必须作废——它读得通，但没观点。
    const restOk = STANCE_MARKER.test(rest) || (/[，,]/u.test(rest) && rest.length >= 12);
    if (!restOk) return { text: "", removed, ok: false, reason: "meta_talk" };
    result = rest;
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
  result = clampUtterance(result, 60);
  return { text: result, removed, ok: true };
}

// 截断到 maxChars 以内，按标点切；并且绕开「虽然…但是」的立场反转陷阱
function clampUtterance(text, maxChars = 60) {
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

// ===================== 4.5 分身卡面（立场标签 + 主张句） =====================
// 这里只负责「卡面怎么显示」；「这篇帖到底站哪边、属于哪一派、主张是哪句」全在 stance-plan.js。
//
// 历史事故（必须记住）：老实现是
//     const prefix = attitude === "支持" ? "应该" : "不必";
//     const claim = `${prefix}${core}`;
// 它假设 core 是动词短语（「考研」「裸辞」），但真实语料里 core 常是完整主谓句，于是拼出
//     「不必我考研上岸了，现在在准备考公」/「不必看情况，如果家里条件一般，可以先工作两年」
// 这种病句。而且 attitude 旧判定是「整段里出现『别』就算反对」，连「别被工作几年更有经验骗了」
// 都被判成反对。现在两件事一起修：态度用 stance-plan 的分句就近判定，主张句只从原话里挑、绝不加前缀。
function stanceOf(persona) {
  const source = persona?.source || {};
  const raw = String(source.summary || persona?.belief || "").replace(/\r?\n+/gu, "。");
  const text = [raw, persona?.belief, persona?.stanceLabel].filter(Boolean).join(" ");
  const object = objectOf(text);
  const attitude = attitudeOf(raw, object);

  const title = attitude === "支持"
    ? (object === "这件事" ? "觉得该干" : `支持${object}`)
    : attitude === "反对"
      ? (object === "这件事" ? "觉得别干" : `反对${object}`)
      : (object === "这件事" ? "别急着站队" : `别急着${object}`);

  // 主张句：先按「方向和这一派一致」在原话里挑；挑不到就退回首句原话（同样不改写）
  const claim = claimOf(raw, { object, attitude })
    || String(persona?.belief || "").trim()
    || (Array.isArray(persona?.quotes) ? String(persona.quotes[0]?.text || "").trim() : "");

  return { title, claim, attitude, object };
}

export function createDebateEngine({ llm = null } = {}) {
  const mode = typeof llm === "function" ? "llm" : "template";

  // 生成一场 Debate（rounds 为空）。
  // 分身优先来自「派」：stance-plan 把真实回答分成 2–4 个营，一个营出一张卡（营里最高赞那位当发言人），
  // 这样「这局有几派」和「场上几张卡」永远一致——老的固定 4 张卡里经常有两张写同一个立场。
  // 数据不支持开打（一边倒/纯经历/话题不一致）时退化为老的分组，但把 fuse 一起带出去，
  // 前端据此走「散场卡」，绝不硬演两派互喷。
  function createDebate({ posts, sourceContentId, maxGroups = 5, scenario = null, playMode = "legacy", richDiscussion = false } = {}) {
    const list = Array.isArray(posts) ? posts : [];
    if (list.length === 0) throw new TypeError("createDebate 需要非空的 posts");
    const deep = playMode === "deep" || Boolean(richDiscussion);
    const stance = planStance({ posts: list, sourceContentId, maxCamps: maxGroups });
    const fromStance = stance.ok ? buildPersonasFromStance(list, stance) : [];
    const personas = fromStance.length >= 2
      ? fromStance
      : buildPersonas(list, clusterPersonas(list, { maxGroups }));
    if (personas.length < 2) throw new RangeError("至少需要 2 个立场不同的分身才能辩驳");
    // 混战排期只跨派，同派不互打；深度圆桌模式收敛到 8 轮高质量交锋（含第四幕总结总计 ≤9 次调用）
    const rawPlan = fromStance.length >= 2 ? buildRoundSchedule(personas) : [];
    const roundPlan = deep ? rawPlan.slice(0, DEEP_ROUND_TOTAL) : rawPlan;
    const topic = list.find((post) => post.contentId === sourceContentId) || list[0];
    // AI 帖主：就是「当前这篇」的那张分身卡，复用同一个 buildPersona，不新增任何调用。
    // 不放进 personas（那是辩驳的参战者），单独一个 owner 字段，语义更清楚。
    const owner = buildOwner(topic);
    // 观点抽取要读**每篇正文**（不是切出来的第一句），所以把可辩回答随 debate 一起带走。
    // 压到 420 字 / 最多 12 篇：够覆盖立论，又不会把每个请求撑爆。
    const corpus = list
      .filter((post) => post && post.contentId && post.contentId !== (sourceContentId || (topic && topic.contentId)))
      .filter((post) => String(post.summary || "").trim().length >= 20)
      .sort((a, b) => (Number(b.voteUpCount) || 0) - (Number(a.voteUpCount) || 0))
      .slice(0, 12)
      .map((post, i) => ({
        i: i + 1,
        contentId: String(post.contentId),
        authorName: String(post.authorName || "匿名"),
        url: String(post.url || ""),
        votes: Number(post.voteUpCount) || 0,
        text: cutAtSentence(String(post.summary || "").replace(/\s+/gu, " "), POST_CHARS),
      }));
    return {
      debateId: `d_${Date.now().toString(36)}`,
      topicQuery: topic.title || "",
      sourceContentId: sourceContentId || topic.contentId,
      personas, owner, rounds: [], state: "in_progress", createdAt: new Date().toISOString(),
      scenario: typeof scenario === "string" && scenario ? scenario : null,
      ...(deep ? { playMode: "deep", richDiscussion: true } : {}),
      // 立场方案：ok=false 时前端走散场卡；camps 就是「阵营联盟」，persona.campId 指到自己的联盟
      stance: publicStance(stance, fromStance.length >= 2 ? "camps" : "legacy"),
      roundPlan,
      // 永远给前端一个确定的轮次总数：以前降级路径这里是 null，
      // 前端只好退回兜底值（旧兜底是 8），界面上就出现「CROSS 08/08」这种旧版样子。
      roundTotal: roundPlan.length || (deep ? DEEP_ROUND_TOTAL : ROUND_TOTAL),
      // 血条初始值：每个阵营满血（前端直接拿这个画槽，不用自己猜）
      hp: Object.fromEntries((stance.camps || []).map((camp) => [camp.campId, CAMP_HP_MAX])),
      hpMax: CAMP_HP_MAX,
      // 本局每章的基础伤害（按营数分档）；尾盘 ×2 由 hit.multiplier 标出来
      stampDamage: stampDamageFor((stance.camps || []).length),
      // 抽取语料：前端原样带回来（/api/debate/refine 要用），界面不显示
      corpus,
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
    // 配对有两条路：
    //   1) 有混战排期（debate.roundPlan，按「阵营」跨派生成）：同派不互打，甲打乙后乙还手，
    //      乙的同派盟友丁会在自己那一对里接着上——这才是「四个人都会互相说话」的混战。
    //   2) 没有排期（数据不支持开打、退回老分组）：沿用原来的「两轮一个来复」环形配对。
    let attacker;
    let target;
    const plan = Array.isArray(debate.roundPlan) && debate.roundPlan.length ? debate.roundPlan : null;
    // 血条：阵营被打空就出局，出局的人不再出手（排期跳到下一个还活着的对局）
    const hpNow = { ...(debate.hp || {}) };
    const campHpOf = (personaId) => {
      const who = debate.personas.find((p) => p.personaId === personaId);
      const campId = who && who.campId;
      if (!campId) return CAMP_HP_MAX;
      return Number.isFinite(hpNow[campId]) ? hpNow[campId] : CAMP_HP_MAX;
    };
    const aliveSlot = (slot) => slot && campHpOf(slot.attacker) > 0 && campHpOf(slot.target) > 0;
    let over = false;
    if (plan) {
      let slot = plan[(index - 1) % plan.length];
      if (!aliveSlot(slot)) {
        // 顺着排期往后找一个双方都还在场的对局；找不到说明这局已经该收尾（只剩一派）
        let fallback = null;
        for (let step = 1; step < plan.length; step += 1) {
          const candidate = plan[(index - 1 + step) % plan.length];
          if (aliveSlot(candidate)) { slot = candidate; break; }
          if (!fallback && campHpOf(candidate.attacker) > 0) fallback = candidate;
        }
        if (!aliveSlot(slot)) {
          over = true;
          if (fallback) slot = fallback;
        }
      }
      attacker = debate.personas.find((p) => p.personaId === slot.attacker) || debate.personas[0];
      target = debate.personas.find((p) => p.personaId === slot.target) || debate.personas[1];
    } else {
      const pairIndex = Math.floor((index - 1) / 2);
      const firstInPair = debate.personas[pairIndex % count];
      const secondInPair = debate.personas[(pairIndex + 1) % count];
      attacker = index % 2 === 1 ? firstInPair : secondInPair;
      target = index % 2 === 1 ? secondInPair : firstInPair;
    }
    // 真人在最近说过话、且还没人正面回答他 → 这一轮必须回答用户，不许继续跟别的 AI 打口水。
    const history = debate.rounds || [];
    let lastUserAt = -1;
    for (let i = history.length - 1; i >= 0; i -= 1) {
      if (history[i] && history[i].byUser) { lastUserAt = i; break; }
    }
    const answeredSince = lastUserAt >= 0
      && history.slice(lastUserAt + 1).some((item) => item && item.replyToUser);
    const answerUser = lastUserAt >= 0 && !answeredSince;
    const userRoundItem = answerUser ? history[lastUserAt] : null;
    const userText = userRoundItem ? String(userRoundItem.utterance?.text || "") : "";
    // 返工 3：只接受 target 的「非模板」真实发言作为切碎片来源；取不到就退化成引用其 quote，
    // 并用 receivedFrom 标注来源类型（utterance=真实发言 / quote=引用原回答），供 UI 区分「引用 ≠ 发言」。
    const realText = answerUser ? userText : lastRealUtteranceText(debate, target.personaId);
    const receivedFrom = answerUser ? "user" : (realText ? "utterance" : "quote");
    const opponentSource = realText || firstQuote(target);
    const received = cutFragments(opponentSource);
    received.from = receivedFrom;
    // 记下「这几片是从哪句切的」：裁判判稻草人时要能核对 distortFrom 是否真的出自对方原话
    received.source = String(opponentSource || "").slice(0, 200);
    const pseudoUser = {
      personaId: "user", name: "你", stanceLabel: "用户",
      belief: userText, neverYield: userText, quotes: [{ text: userText, from: "user" }],
    };
    const speakerTarget = answerUser ? pseudoUser : target;
    const deep = isDeepMode(debate);
    // 预算分配：深度模式不叫大模型裁判和盟友插话，95% 预算全留给辩手思考；旧模式维持七三分
    const startedAt = Date.now();
    const total = Number.isFinite(budgetMs) && budgetMs > 0 ? budgetMs : (deep ? 12000 : ROUND_BUDGET_MS);
    const utterance = await makeUtterance({
      attacker, target: speakerTarget, received, index, llm, debate,
      // 碎片就是从这一句切的：同一句既用来喂料，也用来判「有没有复述对方」
      opponentText: realText || firstQuote(target),
      scenario: debate.scenario || null,
      budgetMs: deep ? Math.max(400, total - 200) : Math.max(200, Math.round(total * 0.7)),
      question: (debate.stance && debate.stance.proposition && debate.stance.proposition.question) || debate.topicQuery || "",
      replyToUser: answerUser,
    });
    const left = total - (Date.now() - startedAt);
    const judge = (fastStamps || deep) ? null : llm;
    const ruleOnly = fastStamps || deep || stampsModeFromEnv() === "rule";
    const round = {
      index,
      attacker: attacker.personaId,
      target: answerUser ? "user" : target.personaId,
      received, utterance,
      stamps: [], stampsBy: "none",
    };
    if (deep && utterance.act) round.act = utterance.act;
    // 降级账写回 round：下一轮要据此避开「用过的壳 / 用过的弹药」。
    // 后端无状态（每轮整个 debate 原样 POST 回来），所以只能从 rounds 反推，绝不挂 Set/Map。
    if (utterance.ammoUsed) round.ammoUsed = utterance.ammoUsed;
    if (utterance.fallbackKey) round.fallbackKey = utterance.fallbackKey;
    // 快速重试的账也写回 round：下一轮算「本局已用调用」时要用
    if (utterance.retried) round.retries = 1;
    if (answerUser) round.replyToUser = true;
    // 盖章分三种情况：
    //   deep / fastStamps / DEBATE_STAMPS=rule → 规则直接盖（裁判 0 次调用）
    //   第 4/8/12/16 轮 → 打包审最近这一批（含本轮），顺便把前 3 句的章补回去（retroStamps）
    //   其余轮次      → 先不盖，等下一批一起审（stampsBy="queued"，前端不要显示成「没谬误」）
    if (ruleOnly) {
      // strict：只认硬证据、不盖兜底句、不盖稻草人（没有 distortFrom 就双源核对不了）
      round.stamps = detectFallacies(utterance, { text: received.fragments.join("") }, { strict: true });
      round.stampsBy = "rule";
    } else if (typeof judge === "function") {
      const batchBudget = Math.max(0, Math.min(6000, total - (Date.now() - startedAt) - 200));
      if (index % STAMP_BATCH_EVERY !== 0) {
        round.stampsBy = "queued";
      } else if (batchBudget < 800) {
        round.stamps = detectFallacies(utterance, { text: received.fragments.join("") }, { strict: true });
        round.stampsBy = "rule";
        round.degraded = ["stamps_budget"];
      } else {
        const history = [...(debate.rounds || []), round]
          .slice(-STAMP_BATCH_EVERY)
          .filter((item) => item.index === index || !(Array.isArray(item.stamps) && item.stamps.length));
        const results = await stampBatch(
          history.map((item) => ({
            index: item.index,
            text: String(item.utterance?.text || ""),
            heard: (item.received?.fragments || []).join(""),
            oppText: String(item.received?.source || ""),
            synthetic: Boolean(item.utterance?.synthetic),
            // 本轮之前有没有人说过话：没有就不许判「稻草人/红鲱鱼」
            hasPrevious: (debate.rounds || []).some((prev) => prev && prev.index < item.index
              && prev.utterance && prev.utterance.text),
          })),
          judge, batchBudget,
          Array.isArray(debate.constraints) ? debate.constraints : [],
        );
        const retro = [];
        history.forEach((item, i) => {
          const found = Array.isArray(results[i]) ? results[i] : [];
          if (item.index === index) round.stamps = found;
          else if (found.length) retro.push({ index: item.index, attacker: item.attacker, stamps: found });
        });
        round.stampsBy = "model_batch";
        round.batchSize = history.length;
        if (retro.length) round.retroStamps = retro;
      }
    }
    // 盟友插话：深度圆桌模式默认关闭（省 4 次免费额度），旧模式保持不变
    const leftForAlly = total - (Date.now() - startedAt);
    const ally = deep ? null : await makeAllyReply({
      debate, attacker, target, utterance, index, llm,
      budgetMs: Math.max(0, Math.min(4000, leftForAlly - 200)),
    });
    if (ally) round.extras = [ally];
    // 主持人抛新弹药（第 5/9/13 轮，内容是观众席里没人接过的原话）
    const moderator = answerUser ? null : buildModeratorDrop(debate, index);
    if (moderator) round.moderator = moderator;

    // ===== 血条：抓到逻辑谬误 = 暴击扣血（按「说话人所属阵营」扣） =====
    const camps = (debate.stance && debate.stance.camps) || [];
    enforceStampCap(debate, { round });
    const hits = [];
    const collect = (roundIndex, personaId, stamps) => {
      const first = (stamps || [])[0];
      if (!first) return;
      const who = debate.personas.find((p) => p.personaId === personaId);
      if (!who || !who.campId) return;
      hits.push({
        campId: who.campId, personaId, index: roundIndex, fallacy: first.fallacy,
        evidenceText: String(first.evidenceText || ""),
      });
    };
    collect(round.index, round.attacker, round.stamps);
    (round.retroStamps || []).forEach((item) => collect(item.index, item.attacker, item.stamps));
    const hp = { ...hpNow };
    for (const camp of camps) {
      if (!Number.isFinite(hp[camp.campId])) hp[camp.campId] = CAMP_HP_MAX;
    }
    const baseDamage = stampDamageFor(camps.length);
    for (const hit of hits) {
      const before = Number.isFinite(hp[hit.campId]) ? hp[hit.campId] : CAMP_HP_MAX;
      const damage = hitDamage(baseDamage, hit.index);
      hp[hit.campId] = Math.max(0, before - damage);
      hit.base = baseDamage;
      hit.multiplier = damage / baseDamage;
      hit.delta = hp[hit.campId] - before;
    }
    round.hp = hp;
    if (hits.length > 0) round.hpDelta = hits;
    const out = camps
      .filter((camp) => Number.isFinite(hp[camp.campId]) && hp[camp.campId] <= 0)
      .map((camp) => camp.campId);
    if (out.length > 0) round.hpOut = out;
    const aliveCamps = camps.filter((camp) => !out.includes(camp.campId));
    if (aliveCamps.length <= 1 && camps.length >= 2) {
      round.hpWinner = aliveCamps[0] ? aliveCamps[0].campId : null;
    }
    const effectiveTotal = Number(debate.roundTotal) || (deep ? DEEP_ROUND_TOTAL : ROUND_TOTAL);
    if (!round.hpWinner && round.index >= effectiveTotal && camps.length >= 2) {
      const verdict = judgeByHp(hp, camps, debate);
      if (verdict) {
        round.hpLoser = verdict.loser;
        round.hpVerdict = verdict.reason;
      }
    }
    // 深度模式优雅收束：连续 3 轮模型失败降级时自动提前收束，不再机械刷屏
    if (deep && utterance.synthetic && utterance.degraded) {
      const recentRounds = [...history.slice(-(DEEP_MAX_CONSECUTIVE_FALLBACKS - 1)), round];
      if (recentRounds.length >= DEEP_MAX_CONSECUTIVE_FALLBACKS &&
        recentRounds.every((item) => item?.utterance?.synthetic && item?.utterance?.degraded)) {
        round.earlyConverged = true;
        round.hpOver = true;
      }
    }
    if (over || round.hpWinner || round.hpLoser || (deep && round.index >= effectiveTotal)) round.hpOver = true;

    // 只在真的降级时才带这个字段，正常轮次与改造前逐字段一致
    const degraded = Array.isArray(round.degraded) ? round.degraded : [];
    if (utterance.degraded) degraded.push(utterance.degraded);
    if (ally?.utterance?.degraded) degraded.push(`ally_${ally.utterance.degraded}`);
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
    const received = cutFragments(body);
    received.from = "user";
    const deep = isDeepMode(debate);
    const utterance = await makeUtterance({
      attacker: target, target: userPersona, received, index: index + 1, llm, debate,
      opponentText: body,
      scenario: debate.scenario || null,
      // 真人提问时无条件给完整原话（D10）：碎片状态下去回一句，用户一眼看出没在回答他
      replyToUser: true,
      budgetMs: deep ? Math.max(400, Math.round(total * 0.6)) : Math.max(200, Math.round(total * 0.7)),
    });
    const left = total - (Date.now() - startedAt);
    const judgeBudget = Math.max(0, Math.min(Math.round(total * 0.3), left));
    const judge = deep ? null : llm;
    const stamps = deep
      ? detectFallacies(utterance, { text: body }, { strict: true })
      : await stampFallacies(utterance, debate, "user", llm, received, judgeBudget);
    const aiRound = {
      index: index + 1, attacker: target.personaId, target: "user", received, utterance, stamps,
      stampsBy: (!deep && typeof llm === "function") ? "model" : "rule",
      // 这一句就是「回答用户」：标出来，后面的轮次就不用再抢着回答同一个问题
      replyToUser: true,
    };
    if (utterance.degraded) aiRound.degraded = [utterance.degraded];
    // 用户参战不只被打的那一方回话：其余还活着的立场各回一句（深度模式最多 1 位节省额度，旧模式最多 2 位）
    const extras = [];
    const others = debate.personas.filter((p) => p && p.personaId !== target.personaId);
    for (const speaker of others.slice(0, deep ? 1 : 2)) {
      const budgetLeft = total - (Date.now() - startedAt);
      if (budgetLeft < 1500) break;
      try {
        const extraReceived = cutFragments(body);
        extraReceived.from = "user";
        const extraUtter = await makeUtterance({
          attacker: speaker, target: userPersona, received: extraReceived, index: index + 1, llm, debate,
          opponentText: body,
          scenario: debate.scenario || null,
          replyToUser: true,
          budgetMs: Math.max(1200, Math.min(deep ? 6000 : 4000, budgetLeft - 400)),
        });
        const extraStamps = deep
          ? detectFallacies(extraUtter, { text: body }, { strict: true })
          : await stampFallacies(extraUtter, debate, "user", judge, extraReceived, 1200).catch(() => []);
        extras.push({
          index: index + 1,
          attacker: speaker.personaId,
          target: "user",
          received: extraReceived,
          utterance: extraUtter,
          stamps: Array.isArray(extraStamps) ? extraStamps : [],
          stampsBy: deep ? "rule" : "model",
        });
      } catch { /* 单个分身失败不影响整轮 */ }
    }
    if (extras.length) aiRound.extras = extras;

    return { userRound, aiRound, extras };
  }

  // ===================== 立场口号打磨（开局 1 次调用） =====================
  // 为什么要有它：纯规则只能从原帖里「切一句」当标签，真实数据上很容易切出
  // 「万看起来是一个很庞大的数字」「你已经斩获了不小的成绩」这种残缺/客套句。
  // 现在开局多花 1 次（便宜快模型即可）调用：把每派 2 句原话喂给模型，让它起一句
  // 人类一眼看懂的立场口号（「趁早辞职搏一把」这种）。失败就保留规则标签，不影响开局。
  // ===================== 观点抽取（开局 1 次调用） =====================
  // 旧做法：规则先分营 → 让模型给每派起一句 6–12 字口号。
  // 实测出来的三个问题（用户 / 队友结论）：
  //   ① 喂进去的「原话」常是铺垫（「2016 年夏天」「我曾经的女神」），模型只能吐口号；
  //   ② 口号没有理由、没有条件，看不出真人怎么想（「先小规模试水再定」）；
  //   ③ 口号覆盖整派，四张辩手卡长一个样，个体视角消失。
  // 新做法：让模型读**每篇正文**，逐篇抽「主张 + 理由 + 条件」，代码再按方向归并成 2–4 派；
  // 每个辩手保留他自己那句主张。抽不出来就原样返回（保留规则标签），界面不会空。
  async function refineCamps(debate, { budgetMs = 14000 } = {}) {
    if (!debate || typeof llm !== "function") return debate;
    const stance = debate.stance;
    if (!stance || !stance.ok) return debate;
    const question = (stance.proposition && stance.proposition.question) || debate.topicQuery || "";
    const rows = Array.isArray(debate.corpus) ? debate.corpus.filter((row) => row && row.text) : [];
    // 分身卡上的 summary 是「主张（理由）」的拼接（模型归纳出来的），不是原帖正文。
    // 弹药必须是原帖真子串（D14），所以把真实正文单独带一份到 source.postText 上。
    const postTextById = new Map(rows.map((row) => [String(row.contentId), String(row.text || "")]));
    if (rows.length < 2) return debate;
    const user = buildExtractPrompt(question, rows, { wantRebuttals: true });
    const outcome = await withDeadline(llm({ system: EXTRACT_SYSTEM, user, temperature: 0.1 }), budgetMs);
    if (outcome.timedOut || !outcome.value) {
      stance.refineError = outcome.timedOut ? "timeout" : "empty";
      return debate;
    }
    // 原始回包留在 stance 上：抽不出来时得能看出是格式崩了还是内容崩了
    stance.refineRaw = String(outcome.value).slice(0, 1200);
    const parsed = parseExtractAnswer(outcome.value);
    if (!parsed) {
      stance.refineError = "parse";
      return debate;
    }
    const result = clusterStances(question, rows.map((row) => ({ ...row })), parsed, { maxCamps: MAX_STAGE_PERSONAS });
    if (result.camps.length < 2) {
      stance.refineError = "camps<2";
      stance.extractStats = result.stats;
      return debate;
    }

    // 一营一人：卡片数 = 派数，和卡面阵营永远一致
    const personas = result.camps.map((camp, index) => {
      const member = (camp.members || [])[0] || {};
      const ownClaim = member.claim || camp.headline;
      return {
        personaId: `p${index + 1}`,
        name: member.authorName || `选手${index + 1}`,
        campId: camp.campId,
        camp: camp.label,
        stanceLabel: camp.label,
        // 每个人的卡面写**他自己**那条主张（同派也可能是两种说法）
        claim: ownClaim,
        why: member.why || camp.why || "",
        cond: member.cond || camp.cond || "",
        headline: ownClaim,
        belief: ownClaim,
        neverYield: ownClaim,
        quotes: [{ text: ownClaim, from: "model" }],
        source: {
          contentId: member.contentId || "",
          title: question,
          summary: member.text || ownClaim,
          url: member.url || "",
          postText: postTextById.get(String(member.contentId || "")) || "",
        },
      };
    });
    const rawRoundPlan = buildRoundSchedule(personas);
    const roundPlan = isDeepMode(debate) ? rawRoundPlan.slice(0, DEEP_ROUND_TOTAL) : rawRoundPlan;
    const rebuttals = (parsed.rebuttals || [])
      .map((item) => String(item || "").replace(/\s+/gu, " ").trim())
      .filter((item) => item.length >= 10 && item.length <= 40)
      .slice(0, 2);
    // 就地改：旧实现就是这么约定的，调用方（路由 / 测试）拿同一个对象继续用。
    debate.personas = personas;
    debate.stance = {
      ...stance,
      ok: true,
      mode: "camps",
      // 轴条只拼**两句主张**，第三批起不再截 40 字：轴条自己折行（D12）
      axis: result.camps.map((camp) => camp.label).slice(0, 2).join(" vs "),
      camps: result.camps,
      sidelines: result.sidelines,
      // 用户下场时给两条「贴题的反驳」当参考（不预填，点了才用）
      rebuttals,
      refined: true,
      refinedBy: "extract",
      refineError: "",
      extractStats: result.stats,
      fuse: null,
    };
    debate.roundPlan = roundPlan;
    debate.roundTotal = roundPlan.length || (isDeepMode(debate) ? DEEP_ROUND_TOTAL : ROUND_TOTAL);
    // 派别重排了，血条也跟着重开：这一局还没开打，重置是安全的
    debate.hp = Object.fromEntries(result.camps.map((camp) => [camp.campId, CAMP_HP_MAX]));
    debate.hpMax = CAMP_HP_MAX;
    debate.stampDamage = stampDamageFor(result.camps.length);
    return debate;
  }

﻿  // 短句截断：超过 max 个字就截并加省略号（和 stance-plan 的 clampText 同语义，那边没对外导出）
  const shortText = (value, max) => {
    const body = String(value || "").replace(/\s+/gu, " ").trim();
    return body.length <= max ? body : `${body.slice(0, max)}…`;
  };

  // ===================== 用「你自己的立场」下场 =====================
  // 队友的建议：用户不该凭空当「反方」，而应带着问卷里填过的情景 / 关注点 / 约束下场。
  // 注意（用户拍板）：这里必须**用大模型总结问卷**，不能把问卷选项原文直接当观点/关键词。
  // 总结不出来就老实说「信息不够」，让用户自己写一句 —— 绝不硬拼。
  // 用户下场前的「角度」整理：只输出他自己关注的角度 + 该角度下两个方向相反的候选立场。
  // 用户拍板：问卷问的是「关注什么」，推不出「站哪边」，所以立场必须由他点选或自己写，AI 不代拍。
  async function suggestUserStance(debate, profile = {}, { budgetMs = 12000 } = {}) {
    const question = (debate && debate.stance && debate.stance.proposition && debate.stance.proposition.question)
      || (debate && debate.topicQuery) || "";
    if (!question) return { ok: false, reason: "no_question" };
    const answers = Array.isArray(profile && profile.answers) ? profile.answers : [];
    const answerText = answers
      .map((item) => [item && item.question, ...((item && item.options) || [])].filter(Boolean).join("："))
      .join("；");
    const hasProfile = Boolean(
      answerText.trim()
      || String(profile && profile.summary || "").trim()
      || (profile && Array.isArray(profile.customAngles) && profile.customAngles.length)
      || (profile && Array.isArray(profile.facts) && profile.facts.length),
    );
    if (!hasProfile) return { ok: false, reason: "no_profile" };
    const meaningful = [
      answerText,
      String(profile.summary || ""),
      ...(Array.isArray(profile.customAngles) ? profile.customAngles : []),
      ...(Array.isArray(profile.facts) ? profile.facts : []),
    ].join("；").replace(/不确定|暂不提供|未提供|没有标准答案|暂无/gu, "").replace(/[；;：:，,\s]+/gu, "");
    if (meaningful.length < 6) return { ok: false, reason: "profile_thin" };
    if (typeof llm !== "function") return { ok: false, reason: "llm_off" };
    const outcome = await withDeadline(
      llm({ system: EXTRACT_SYSTEM, user: buildUserStancePrompt(question, profile), temperature: 0.3 }),
      budgetMs,
    );
    if (outcome.timedOut) return { ok: false, reason: "timeout" };
    if (!outcome.value) return { ok: false, reason: "empty" };
    const parsed = parseUserStance(outcome.value);
    if (!parsed) return { ok: false, reason: "parse", raw: String(outcome.value).slice(0, 200) };
    if (!parsed.options.length) {
      return { ok: false, reason: "not_readable", angle: parsed.angle, dropped: parsed.dropped || [], raw: String(outcome.value).slice(0, 300) };
    }
    // 角度必须能对上他勾的选项：抽一个选项里的二字片段核对，对不上就只留候选、不展示角度
    const pool = [answerText, String(profile.summary || ""), ...(profile.customAngles || [])].join("；").replace(/[\s：:，,、；;。]/gu, "");
    const angleBody = String(parsed.angle || "").replace(/[\s：:，,、；;。]/gu, "");
    let angle = parsed.angle;
    if (angleBody.length >= 4 && pool.length >= 4) {
      let shared = false;
      for (let i = 0; i + 1 < angleBody.length; i += 1) {
        if (pool.includes(angleBody.slice(i, i + 2))) { shared = true; break; }
      }
      if (!shared) angle = "";
    }
    // 约束必须能对上他勾的选项，否则这条不算（防止「关键词过多」把有意义的话判死）
    const constraintPool = [answerText, String(profile.summary || ""), ...(profile.customAngles || []), ...(profile.facts || [])].join("；");
    const constraints = verifyConstraints(parsed.constraints, constraintPool);
    return {
      ok: true,
      angle,
      options: parsed.options,
      constraints,
      dropped: parsed.dropped || [],
      from: "model",
      raw: String(outcome.value).slice(0, 400),
    };
  }
  function startChallenge(debate, input) {
    if (!debate || !Array.isArray(debate.personas)) throw new TypeError("startChallenge 需要一个 debate");
    const payload = typeof input === "string" ? { claim: input } : (input || {});
    const body = String(payload.claim || "").replace(/\s+/gu, " ").trim();
    if (body.length < 4) throw new RangeError("反驳至少写 4 个字，不然对方没法接");
    if (body.length > 120) throw new RangeError("一句话别超过 120 字");
    const mine = {
      claim: body,
      why: String(payload.why || "").replace(/\s+/gu, " ").trim().slice(0, 24),
      cond: String(payload.cond || "").replace(/\s+/gu, " ").trim().slice(0, 20),
    };

    const stance = debate.stance || {};
    let camps = Array.isArray(stance.camps) ? stance.camps.filter((camp) => camp && camp.campId) : [];

    // ① 其他 AI 保持各自阵营（以前统一改成 consensus，多派局会全被打乱）
    const others = debate.personas
      .filter((persona) => persona && persona.personaId && persona.personaId !== "challenger")
      .slice(0, 3)
      .map((persona) => ({ ...persona }));

    // ② 熔断局常没有 camps：用场上这些 AI 分身合成一个「共识派」，否则用户会变成光杆一人
    if (!camps.length) {
      const raw = String((stance.proposition && stance.proposition.object) || "");
      const label = raw && raw !== "这件事" ? raw : "共识派";
      camps = [{
        campId: "consensus",
        label,
        headline: raw && raw !== "这件事" ? raw : "评论区的主流看法",
        attitude: "支持",
        kind: "support",
        object: stance.object || "",
        size: others.length,
        solo: others.length === 1,
        weight: 0,
        speakerId: others[0] ? others[0].personaId : "",
        memberIds: others.map((persona) => persona.personaId),
        members: others.map((persona) => ({
          contentId: persona.personaId,
          authorName: persona.name || "匿名",
          text: String(persona.headline || persona.belief || "").slice(0, 40),
          url: (persona.source && persona.source.url) || "",
          votes: Number(persona.votes) || 0,
        })),
      }];
      others.forEach((persona) => {
        persona.campId = "consensus";
        persona.camp = camps[0].label;
      });
    }

    // ③ 不给用户划阵营（用户拍板）：他带着自己的立场单独一席，
    //    不强行并进哪一派——并错派比不并派更糟。
    const challenger = {
      personaId: "challenger",
      name: "你",
      campId: "you",
      camp: "你（自己的立场）",
      stanceLabel: "你（自己的立场）",
      claim: mine.claim,
      why: mine.why,
      cond: mine.cond,
      headline: mine.claim,
      belief: mine.claim,
      neverYield: mine.claim,
      quotes: [{ text: mine.claim, from: "user" }],
      source: (debate.owner && debate.owner.source) || (debate.personas[0] && debate.personas[0].source) || null,
    };

    // ④ 阵营 = 原有的几派 + 你自己的这一席
    const userCamp = {
        campId: "you",
        label: "你（自己的立场）",
        headline: mine.claim,
        why: mine.why,
        cond: mine.cond,
        attitude: "自定义",
        kind: "challenge",
        object: stance.object || "",
        size: 1,
        solo: true,
        weight: 0,
        speakerId: "challenger",
        memberIds: ["challenger"],
        members: [{
          contentId: "challenger", authorName: "你", text: mine.claim, claim: mine.claim,
          why: mine.why, cond: mine.cond, url: "", votes: 0,
        }],
    };
    const finalCamps = [...camps, userCamp];
    const userCampId = userCamp.campId;
    const rivals = finalCamps.filter((camp) => camp.campId !== userCampId);
    const opponents = others.filter((persona) => persona.campId !== userCampId);

    // ⑤ 排期：各派的 AI 轮番打你；用户自己出招走「插话」，不让模型替他说话。
    const roundPlan = [];
    for (let i = 0; i < ROUND_TOTAL; i += 1) {
      if (opponents.length) {
        const attacker = opponents[i % opponents.length];
        roundPlan.push({
          attacker: attacker.personaId, target: "challenger",
          pair: `${attacker.personaId}-challenger`, pass: Math.floor(i / opponents.length) + 1,
        });
      } else {
        roundPlan.push({ attacker: userCampId, target: "challenger", pair: "self", pass: 1 });
      }
    }

    const hp = {};
    finalCamps.forEach((camp) => {
      const before = Number((debate.hp || {})[camp.campId]);
      hp[camp.campId] = Number.isFinite(before) && before > 0 ? before : CAMP_HP_MAX;
    });
    const rivalLabel = rivals.length === 0 ? "没人"
      : (rivals.length === 1 ? rivals[0].label : `${rivals.length} 派`);

    return {
      ...debate,
      debateId: `d_${Date.now().toString(36)}`,
      state: "in_progress",
      personas: [...others, challenger],
      rounds: [],
      challengerClaim: mine.claim,
      challengerWhy: mine.why,
      challengerCond: mine.cond,
      challengerCampId: userCampId,
      stance: {
        ok: true,
        mode: "challenge",
        object: stance.object || "",
        axis: `${userCamp.label} vs ${rivalLabel}`,
        proposition: stance.proposition || { question: debate.topicQuery || "" },
        camps: finalCamps,
        sidelines: [],
        fuse: null,
        rebuttals: [],
        note: `你带着自己的立场上场，${rivals.length === 1 ? "对面这一派" : `对面 ${rivals.length} 派`}会轮番来打你。`,
        stats: stance.stats || null,
      },
      roundPlan,
      roundTotal: roundPlan.length,
      hp,
      hpMax: CAMP_HP_MAX,
      stampDamage: stampDamageFor(finalCamps.length),
    };
  }

  // 用户点「我来当反方」时按需生成两条参考反驳：贴题、能独立看懂、不预填。
  async function suggestRebuttals(debate, { budgetMs = 12000 } = {}) {
    if (typeof llm !== "function") return [];
    const stance = (debate && debate.stance) || {};
    const question = (stance.proposition && stance.proposition.question) || (debate && debate.topicQuery) || "";
    if (!question) return [];
    const camps = Array.isArray(stance.camps) ? stance.camps : [];
    const claim = (camps[0] && (camps[0].headline || camps[0].label)) || "";
    const sides = camps.slice(1, 3).map((camp) => camp.headline || camp.label).filter(Boolean);
    const outcome = await withDeadline(
      llm({ system: EXTRACT_SYSTEM, user: buildRebuttalPrompt(question, claim, sides), temperature: 0.4 }),
      budgetMs,
    );
    if (outcome.timedOut || !outcome.value) return [];
    return parseRebuttals(outcome.value);
  }

  // 结算时的「你的约束视角」：只在结尾说一次，对话中一律不打标（用户拍板）。
  async function constraintReport(debate, { budgetMs = 9000 } = {}) {
    const constraints = Array.isArray(debate && debate.constraints) ? debate.constraints : [];
    if (!constraints.length || typeof llm !== "function") return { ok: false, reason: "no_constraints" };
    const rounds = Array.isArray(debate && debate.rounds) ? debate.rounds : [];
    const utterances = rounds
      .map((round) => ({
        seq: Number(round.index),
        text: String((round.utterance && round.utterance.text) || "").trim(),
      }))
      .filter((item) => item.text);
    if (!utterances.length) return { ok: false, reason: "no_rounds" };
    const question =
      (debate.stance && debate.stance.proposition && debate.stance.proposition.question) ||
      debate.topicQuery ||
      "";
    const prompt = buildConstraintReportPrompt(question, constraints, utterances.slice(-8));
    // 上游常 429（实测一局里就有一次空回）。这里是结算附加块，失败就再问一次，
    // 两次加起来也不超过前端 20 秒的等待；超时就不重试，免得用户干等。
    let parsed = null;
    let reason = "empty";
    let tries = 0;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      tries = attempt + 1;
      const outcome = await withDeadline(
        llm({ system: EXTRACT_SYSTEM, user: prompt, temperature: 0.1 }),
        attempt === 0 ? budgetMs : 7000,
      );
      if (outcome.timedOut) { reason = "timeout"; break; }
      if (outcome.value) {
        parsed = parseConstraintReport(outcome.value);
        if (parsed) break;
        reason = "parse";
      } else {
        reason = "empty";
      }
      if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 900));
    }
    if (!parsed) return { ok: false, reason, tries };
    // 把 seq 还原成「谁说的」，界面才好读
    const who = (seq) => {
      const round = rounds.find((item) => Number(item.index) === Number(seq));
      const persona = round && (debate.personas || []).find((p) => p.personaId === round.attacker);
      return (persona && persona.name) || "辩手";
    };
    return {
      ok: true,
      constraints: constraints.slice(0, 2).map((item) => String(item.text || "")),
      covered: parsed.covered.map((item) => ({ seq: item.seq, why: item.why, who: who(item.seq) })),
      missed: parsed.missed.map((item) => ({ seq: item.seq, why: item.why, who: who(item.seq) })),
      note: parsed.note,
      tries,
      from: "model",
    };
  }

  return { createDebate, runRound, runUserTurn, startChallenge, refineCamps, suggestRebuttals, suggestUserStance, constraintReport, mode };
}

// 解析「主持人起的名字」：优先按「序号|口号|主张」的行格式；顺手兼容 JSON。
// 校验：口号 2–8 字、不含数字、不是提问；主张 ≥4 字、≤24 字。
function parseCampNames(answer, total) {
  if (typeof answer !== "string" || !answer.trim()) return null;
  const text = answer.replace(/```json/giu, "").replace(/```/gu, "").trim();

  // 1) 用户拍板的格式：纯 JSON 数组 ["支持立刻辞职创业","反对辞职保住主业"]
  //    先找 [...] 再解析；解析失败就用正则抓引号里的短句（模型常在外面包一层解释）。
  const arrayBlock = text.match(/\[[\s\S]*?\]/u);
  if (arrayBlock) {
    let list = null;
    try { list = JSON.parse(arrayBlock[0]); } catch { list = null; }
    if (!Array.isArray(list)) {
      list = (arrayBlock[0].match(/["「'']([^"「」'']{2,20})["」'']/gu) || [])
        .map((raw) => raw.replace(/^["「'']|["」'']$/gu, "").trim());
    }
    const fromArray = [];
    if (Array.isArray(list)) {
      list.slice(0, total).forEach((raw, index) => {
        const label = String(raw || "").replace(/[「」"']/gu, "").trim();
        if (!isUsableCampName(label, label)) return;
        fromArray.push({ i: index + 1, label, claim: label });
      });
    }
    if (fromArray.length >= 2) return { camps: fromArray, axis: "" };
  }

  // 2) 行格式：1|趁早辞职搏一把|现在不占就晚了
  const camps = [];
  let axis = "";
  for (const raw of text.split(/\r?\n/u)) {
    const line = raw.trim().replace(/^[-*]\s*/u, "");
    if (!line) continue;
    const parts = line.split(/[|｜]/u).map((part) => part.trim());
    if (parts.length < 2) continue;
    if (/^(轴|axis)$/iu.test(parts[0])) { axis = parts[1] || ""; continue; }
    const index = Number(parts[0]);
    if (!Number.isInteger(index) || index < 1 || index > total) continue;
    const label = String(parts[1] || "").replace(/[「」"']/gu, "").trim();
    const claim = String(parts[2] || "").trim();
    if (!isUsableCampName(label, claim || label)) continue;
    camps.push({ i: index, label, claim: claim || label });
  }
  if (camps.length >= 2) return { camps, axis: axis.length >= 4 ? axis : "" };

  // 3) JSON 对象兜底：{"camps":[{"i":1,"label":"…"}]}
  let data = null;
  try { data = JSON.parse(text); } catch {
    const braced = text.match(/\{[\s\S]*\}/u);
    if (braced) { try { data = JSON.parse(braced[0]); } catch { data = null; } }
  }
  if (!data || !Array.isArray(data.camps)) return null;
  const fromJson = [];
  for (const row of data.camps) {
    const i = Number(row && row.i);
    if (!Number.isInteger(i) || i < 1 || i > total) continue;
    const label = String(row.label || "").trim();
    const claim = String(row.claim || "").trim();
    if (!isUsableCampName(label, claim || label)) continue;
    fromJson.push({ i, label, claim: claim || label });
  }
  if (fromJson.length < 2) return null;
  const axisFromJson = String(data.axis || "").trim();
  return { camps: fromJson, axis: axisFromJson.length >= 4 ? axisFromJson : "" };
}

// 观点体检：必须是「直接回答主问题」的一句话，不能是客套话/名词短语/半句/提问
const PLEASANTRY = /^(首先|恭喜|感谢|谢邀|利益相关|先说结论)/u;
function isUsableCampName(label, claim) {
  if (!label || label.length < 3 || label.length > 12) return false;
  // 数字本身不是问题（主问题就是「30岁该不该考研」时，模型写「30岁考研不建议」是对的）。
  // 早先一刀切禁数字，把这一类全判废，refined 一直是 false。真正要拦的是：
  // 没有任何中文立场的纯数字短语（「50万」「3年」）。
  if (!/[\u4e00-\u9fa5]{3,}/u.test(label)) return false;
  if (/(算不算|是不是|该不该|有没有|多少|够不够|要不要|行不行|好不好|值不值)/u.test(label)) return false;
  if (/[，,。！？、；;]$/u.test(label)) return false;
  if (PLEASANTRY.test(label)) return false;
  if (!claim || claim.length < 3) return false;
  return true;
}

// 「AI 帖主」= 当前这篇帖的分身卡。完全复用 buildPersona，只改两处：
// personaId 标成 owner（不和 p1..p4 撞），名字用答主本人（它代表的就是这个人的回答）。
function buildOwner(post) {
  const persona = buildPersona(post, labelOf(post), 0);
  const author = String(post?.authorName || "").trim();
  return { ...persona, personaId: "owner", name: author || "原答主", isOwner: true };
}

// 把分组映射成分身：每组取第一篇可用帖子当代表（原有退化路径，数据凑不出两派时用）
function buildPersonas(posts, groups) {
  const byId = new Map(posts.map((post) => [post.contentId, post]));
  const personas = [];
  for (const group of groups) {
    const id = group.sourceIds.find((sourceId) => byId.has(sourceId));
    if (id) personas.push(buildPersona(byId.get(id), group.label, personas.length));
  }
  return personas;
}

// 从「派」里挑上场的人：**一张卡 = 一个真人 = 一篇真实帖**。
// 每派先出票最高的那位（保证每一派都有人在场），名额没满就按票数补同派第二/第三人。
// 所以「甲、丙同派」时他们是两张卡、各说各的原话——没有「弹药库」，谁都不可能替同派的人念稿，
// 更不可能说出对立派的话。
const MAX_STAGE_PERSONAS = 4; // 舞台最多 4 张人卡（血条/轮次都按这个上限设计）

function buildPersonasFromStance(posts, stance, limit = MAX_STAGE_PERSONAS) {
  const byId = new Map(posts.filter((post) => post && post.contentId).map((post) => [post.contentId, post]));
  const votes = (id) => Number(byId.get(id)?.voteUpCount) || 0;
  const taken = new Set();
  const chosen = [];
  for (const camp of stance.camps) {
    const list = camp.memberIds.filter((id) => byId.has(id)).sort((a, b) => votes(b) - votes(a));
    const speaker = list.find((id) => !taken.has(id));
    if (!speaker) continue;
    chosen.push({ camp, contentId: speaker });
    taken.add(speaker);
  }
  if (chosen.length < limit) {
    const rest = stance.camps
      .flatMap((camp) => camp.memberIds
        .filter((id) => byId.has(id) && !taken.has(id))
        .map((id) => ({ camp, contentId: id })))
      .sort((a, b) => votes(b.contentId) - votes(a.contentId));
    for (const item of rest) {
      if (chosen.length >= limit) break;
      if (taken.has(item.contentId)) continue;
      chosen.push(item);
      taken.add(item.contentId);
    }
  }
  // 交错上场：先各派第一位，再各派第二位 —— 第 1 轮就是跨派开火，不会同派自己人先撞上
  const byCamp = new Map();
  for (const item of chosen) {
    if (!byCamp.has(item.camp.campId)) byCamp.set(item.camp.campId, []);
    byCamp.get(item.camp.campId).push(item);
  }
  const lists = [...byCamp.values()];
  const ordered = [];
  for (let slot = 0; slot < limit; slot += 1) {
    for (const list of lists) if (list[slot]) ordered.push(list[slot]);
  }
  return ordered.map((item, index) => {
    const post = byId.get(item.contentId);
    const persona = buildPersona(post, item.camp.label, index);
    const raw = String(post.summary || "").replace(/\r?\n+/gu, "。");
    const claim = claimOf(raw, { object: item.camp.object, attitude: item.camp.attitude });
    return {
      ...persona,
      campId: item.camp.campId,
      camp: item.camp.label,
      attitude: item.camp.attitude,
      headline: claim || persona.headline, // 主张句还是这个人自己的原话
      campSize: item.camp.size,
    };
  });
}

// 混战排期：**同派不互打**，只排跨派的对局，每对两轮（先打、再还手）。
// 一局固定 16 轮（用户拍板：12 轮太短）：跨派对不够就循环加时，因为每轮战术由
// tacticForRound(index) 自动换，同一对第二次碰面不会再用同一招，「车轱辘话」不会连续出现。
// 喂给观点抽取的每篇正文字数上限（和 stance-extract.js 的 POST_CHARS 一致）
const POST_CHARS = 420;

// 按句子边界截断：硬 slice 会把句子切成「无法给…」，模型会照着半句编
function cutAtSentence(text, max) {
  const body = String(text || "");
  if (body.length <= max) return body;
  const head = body.slice(0, max);
  const lastStop = Math.max(head.lastIndexOf("。"), head.lastIndexOf("！"), head.lastIndexOf("？"), head.lastIndexOf("!"));
  return lastStop >= Math.floor(max * 0.5) ? head.slice(0, lastStop + 1) : head;
}

const ROUND_TOTAL = 16;
// 血条：每个阵营 100 点（刻度不动），被裁判确认一处逻辑谬误 = 暴击扣血。
// 为什么按阵营而不是按人：辩论里死的是「这一派的说法」，不是某个人；
// 一个阵营被打空，这派的人就不再出手，页面上也会标成「已出局」。
export const CAMP_HP_MAX = 100;

// 分档扣血（D1）：营越多，单章伤害越小。2 营 -42 / 3 营 -34 / 4 营 -26。
// 为什么随营数变：营多的时候每个人说话的轮次少，章自然少，用同一个数会让 4 营永远打不死人。
export const STAMP_DAMAGE_BY_CAMPS = Object.freeze({ 2: 42, 3: 34, 4: 26 });
export function stampDamageFor(campCount) {
  const n = Math.floor(Number(campCount) || 0);
  if (n <= 2) return STAMP_DAMAGE_BY_CAMPS[2];
  return STAMP_DAMAGE_BY_CAMPS[n] || STAMP_DAMAGE_BY_CAMPS[4]; // 5 派以上按 4 派算
}
// 老调用方 / 老数据只有 stampDamage 这一个数，兜底用 2 营的值
export const STAMP_DAMAGE = STAMP_DAMAGE_BY_CAMPS[2];

// 尾盘倍率（D2）：第 13–16 轮伤害 ×2，按**被判定那一轮**的下标算（不是印章到达的那一轮）
export const LATE_ROUND_FROM = 13;
export const LATE_MULTIPLIER = 2;
export function hitDamage(base, judgedIndex) {
  const index = Number(judgedIndex) || 0;
  return index >= LATE_ROUND_FROM ? base * LATE_MULTIPLIER : base;
}

// 单局盖章上限（D6）：超限先保埋雷轮，再按证据吸附力排
export const STAMP_CAP = 4;

// 第 16 轮打满、没人 ≤0 → 按血量最低判负（D3）；同血量按吃章数多者判负，再同就按 campId（确定性，不加时）
function judgeByHp(hp, camps, debate) {
  if (!Array.isArray(camps) || camps.length < 2) return null;
  const stampCount = {};
  const addStamps = (item) => {
    if (!item || !(item.stamps || []).length) return;
    const who = (debate.personas || []).find((p) => p.personaId === item.attacker);
    if (!who || !who.campId) return;
    stampCount[who.campId] = (stampCount[who.campId] || 0) + 1;
  };
  for (const round of (debate.rounds || [])) {
    addStamps(round);
    for (const extra of Array.isArray(round?.extras) ? round.extras : []) addStamps(extra);
  }
  const rows = camps.map((camp) => ({
    campId: camp.campId,
    hp: Number.isFinite(hp[camp.campId]) ? hp[camp.campId] : CAMP_HP_MAX,
    stamps: stampCount[camp.campId] || 0,
  }));
  rows.sort((a, b) => a.hp - b.hp || b.stamps - a.stamps || String(a.campId).localeCompare(String(b.campId)));
  const loser = rows[0];
  const reason = loser.hp < (rows[1]?.hp ?? CAMP_HP_MAX)
    ? "lowest_hp"
    : (loser.stamps > (rows[1]?.stamps ?? 0) ? "more_stamps" : "campid");
  return { loser: loser.campId, reason };
}

// 单局盖章上限（D6）：超限时先保埋雷轮（4/8/12），再按证据吸附力（evidenceScore）排，
// 被挤掉的章从本轮 / 迟到的 retroStamps 里删掉，并留一份账（前端与测试都看得见）。
function enforceStampCap(debate, { round } = {}) {
  const prior = Array.isArray(debate?.rounds) ? debate.rounds : [];
  // 已经盖出去的章：本轮的章 + 之前各轮迟到补回来的章（retroStamps）都要算，否则会一路超限
  let keptCount = 0;
  for (const item of prior) {
    if ((item?.stamps || []).length) keptCount += 1;
    for (const retro of item?.retroStamps || []) if ((retro?.stamps || []).length) keptCount += 1;
  }
  const textOf = (index) => {
    const found = [...prior, round].find((item) => item && item.index === index);
    return String(found?.utterance?.text || "");
  };
  const candidates = [];
  if ((round?.stamps || []).length) candidates.push({ index: round.index, stamps: round.stamps, retro: false });
  for (const item of round?.retroStamps || []) {
    if ((item?.stamps || []).length) candidates.push({ index: item.index, stamps: item.stamps, retro: true });
  }
  if (keptCount + candidates.length <= STAMP_CAP) return { kept: keptCount, dropped: [] };
  const score = (item) => (MINE_ROUNDS.includes(Number(item.index) || 0) ? 10 : 0)
    + evidenceScore(item.stamps[0], textOf(item.index));
  const ranked = [...candidates].sort((a, b) => score(b) - score(a));
  const room = Math.max(0, STAMP_CAP - keptCount);
  const keepThese = new Set(ranked.slice(0, room));
  const dropped = [];
  for (const item of candidates) {
    if (keepThese.has(item)) continue;
    dropped.push({ index: item.index, fallacy: item.stamps[0]?.fallacy || "", reason: "stamp_cap" });
    if (item.retro) {
      round.retroStamps = (round.retroStamps || []).filter((entry) => entry.index !== item.index);
    } else {
      round.stamps = [];
    }
  }
  if (round.retroStamps && round.retroStamps.length === 0) delete round.retroStamps;
  if (dropped.length) round.stampsDropped = dropped;
  return { kept: keptCount, dropped };
}

export function buildRoundSchedule(personas, { total = ROUND_TOTAL } = {}) {
  const list = Array.isArray(personas) ? personas : [];
  // 没有任何阵营信息（老数据 / 降级路径）→ 不生成排期，让 runRound 走原来的环形配对
  if (!list.some((persona) => persona.campId)) return [];
  const camps = new Map();
  list.forEach((persona, index) => {
    const key = persona.campId || `solo${index}`;
    if (!camps.has(key)) camps.set(key, []);
    camps.get(key).push(persona.personaId);
  });
  const groups = [...camps.values()];
  if (groups.length < 2) return [];
  const base = [];
  for (let i = 0; i < groups.length; i += 1) {
    for (let j = i + 1; j < groups.length; j += 1) {
      for (const a of groups[i]) {
        for (const b of groups[j]) {
          base.push({ attacker: a, target: b, pair: `${a}-${b}` });
          base.push({ attacker: b, target: a, pair: `${b}-${a}` });
        }
      }
    }
  }
  if (base.length === 0) return [];
  const schedule = [];
  for (let i = 0; i < total; i += 1) {
    schedule.push({ ...base[i % base.length], pass: Math.floor(i / base.length) + 1 });
  }
  return schedule;
}

// 出战前把立场方案瘦身成前端要用的样子：去掉正文全文（raw），只留能跳回原帖的字段。
// 观众席也要留，不然「为什么这派不算一派」用户查不到依据。
function publicStance(plan, mode) {
  const trim = (item) => ({
    contentId: item.contentId,
    attitude: item.attitude,
    plan: item.plan || "",
    reason: item.reason || "",
    text: item.quote || item.clause || "",
    title: item.title || "",
    url: item.url || "",
    authorName: item.authorName || "",
    votes: item.votes || 0,
  });
  return {
    ok: plan.ok,
    mode, // camps=按派开打 / legacy=数据不支持、退化为老分组（前端应走散场卡）
    object: plan.object,
    axis: plan.axis,
    proposition: plan.proposition,
    camps: plan.camps.map((camp) => ({
      campId: camp.campId,
      label: camp.label,
      headline: camp.headline,
      // 主张的「凭什么」与「什么条件下成立」：卡面副行用（抽取层给的，规则层留空）
      why: camp.why || "",
      cond: camp.cond || "",
      // 这一派发言人的整句原话：只当证据展示（卡面/抽屉/共识页用），不当观点
      quote: camp.quote || "",
      attitude: camp.attitude,
      kind: camp.kind,
      object: camp.object,
      size: camp.size,
      solo: camp.solo,
      weight: camp.weight,
      speakerId: camp.speakerId,
      memberIds: camp.memberIds,
      members: camp.members || [],
    })),
    sidelines: plan.sidelines.map(trim),
    fuse: plan.fuse,
    // 用户下场「强行开战」时给两条贴题的参考反驳（点了才用，不预填）
    rebuttals: Array.isArray(plan.rebuttals) ? plan.rebuttals : [],
    note: plan.note || "",
    stats: plan.stats,
  };
}

// 取某分身在已有轮次里最后一次发言文本（含模板句），用于红鲱鱼的「有没有回应对方」判定
function lastUtteranceText(debate, personaId) {
  for (let i = debate.rounds.length - 1; i >= 0; i -= 1) {
    const round = debate.rounds[i];
    if (round.attacker === personaId && round.utterance?.text) return round.utterance.text;
  }
  return "";
}

// 取某分身最后一次「能被切」的发言：
//   · 模型写的句子（synthetic=false）→ 整句都能切；
//   · 兜底句（synthetic=true）→ 只切它里面的**原帖弹药**（utterance.cuttable），
//     句壳前缀不切。这样连环 429 时对手仍能咬住真实论点反击，而不会去复读句壳。
// 老数据没有 cuttable，兜底句就照旧跳过。
function lastRealUtteranceText(debate, personaId) {
  for (let i = debate.rounds.length - 1; i >= 0; i -= 1) {
    const round = debate.rounds[i];
    if (round.attacker !== personaId) continue;
    const text = String(round.utterance?.text || "");
    if (!text) continue;
    if (!round.utterance.synthetic) return text;
    const cuttable = String(round.utterance.cuttable || "").trim();
    if (cuttable) return cuttable;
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

// ===================== 深度圆桌模式：多轮记忆构造 + 优雅摘录降级 =====================
export function buildDiscussionMessages({
  debate = null, attacker, target, targetFull = "", stage = null,
  replyToUser = false, scenario = null, question = "",
} = {}) {
  const activeStage = stage || stageForDeepRound(1, debate?.roundTotal || DEEP_ROUND_TOTAL);
  const personas = Array.isArray(debate?.personas) ? debate.personas : [];
  const contradictionAxis = String(debate?.stance?.axis || "").trim();
  const allStances = personas.map((p) => {
    const label = p.camp || p.stanceLabel || "";
    const claim = p.headline || p.claim || p.belief || "";
    return `${p.name}（${label || claim.slice(0, 18)}）`;
  });
  const system = buildDeepDebaterSystem({
    persona: attacker, question, scenario, stage: activeStage, contradictionAxis, allStances,
  });
  const messages = [{ role: "system", content: system }];
  const byId = new Map(personas.map((p) => [p.personaId, p]));
  const priorRounds = (Array.isArray(debate?.rounds) ? debate.rounds : [])
    .filter((item) => item && item.utterance && typeof item.utterance.text === "string" && item.utterance.text.trim())
    .slice(-DEEP_HISTORY_WINDOW);

  // 把最近 8 轮真实交锋组织成标准 assistant/user 交替对话，合并连续 user 避免模型角色报错
  const pushRole = (role, content) => {
    const prev = messages[messages.length - 1];
    if (prev && prev.role === role && role !== "system") {
      prev.content = `${prev.content}\n${content}`;
    } else {
      messages.push({ role, content });
    }
  };

  for (const round of priorRounds) {
    const text = round.utterance.text.trim();
    if (round.byUser) {
      pushRole("user", `[读者提问]: ${text}`);
      continue;
    }
    if (round.attacker === attacker?.personaId && !round.utterance.synthetic) {
      pushRole("assistant", text);
    } else {
      const who = byId.get(round.attacker);
      const label = who ? `${who.name}（${who.camp || who.stanceLabel || "另一派"}）` : round.attacker;
      pushRole("user", `[${label}]: ${text}`);
    }
  }

  const targetName = target?.name || "对方";
  const targetPoint = String(targetFull || "").trim().slice(0, 260);
  const axisHint = contradictionAxis ? `紧扣核心矛盾「${contradictionAxis}」，` : "";
  let turnPrompt;
  if (replyToUser) {
    turnPrompt = `读者刚刚直接向你追问：「${targetPoint}」。请${axisHint}站在你的独立视角正面回答他的核心顾虑，结合现实逻辑帮他把账算透，75–150 字自然口语，直接输出发言纯文本。`;
  } else if (activeStage.act === 1 && priorRounds.length === 0) {
    turnPrompt = `现在开始第一轮讨论。对手 ${targetName} 倾向的观点是：「${targetPoint}」。请你${axisHint}跳出原帖字面，直接点出这个问题最根本的矛盾在哪，用你自己的视角亮明核心判断和底层逻辑，并正面回应为什么你不认同对方的看法。75–150 字自然口语，直接输出发言纯文本。`;
  } else {
    turnPrompt = `现在轮到你回应 ${targetName}。对方刚刚的论点是：「${targetPoint}」。请${axisHint}按本轮阶段【${activeStage.name}】推进：${activeStage.goal} 要求：跳出原帖字面用你自己的视角深度推理，不要复述原帖或前面说过的话，75–150 字自然口语，直接输出发言纯文本。`;
  }
  pushRole("user", turnPrompt);
  return messages;
}

function buildDeepFallbackUtterance({ attacker, debate = null, stage = null, degraded = "llm_unavailable" }) {
  const activeStage = stage || stageForDeepRound(1, debate?.roundTotal || DEEP_ROUND_TOTAL);
  const rawSummary = String(attacker?.source?.summary || "").replace(/\r?\n+/gu, "。");
  const sentences = cleanSentences(splitSentences(rawSummary))
    .map((s) => s.trim())
    .filter((s) => s.length >= 16);
  const ledger = roundLedger(debate);
  // 尽量挑没展示过的完整原帖句子，并附带后一句上下文（总长控制在 140 字以内）
  let excerpt = "";
  for (let i = 0; i < sentences.length; i += 1) {
    const candidate = sentences[i];
    if ((ledger.ammo[candidate] || 0) > 0) continue;
    const next = sentences[i + 1] && (candidate.length + sentences[i + 1].length <= 135)
      ? `${candidate}。${sentences[i + 1]}` : candidate;
    excerpt = next.replace(/[。！？]+$/u, "") + "。";
    break;
  }
  if (!excerpt) {
    const fallbackBase = String(attacker?.neverYield || attacker?.belief || sentences[0] || "可点击原帖查看完整论述").trim();
    excerpt = `${fallbackBase.replace(/[。！？]+$/u, "")}。`;
  }
  return {
    tactic: activeStage.name,
    targetFallacy: "无",
    act: activeStage.act,
    text: excerpt,
    guessedClaim: "",
    restatement: `${String(attacker?.headline || attacker?.claim || attacker?.belief || "").replace(/[。！？]+$/u, "")}。`,
    synthetic: true,
    generatedBy: "excerpt",
    mode: "deep",
    degraded,
    ammoUsed: excerpt,
    cuttable: excerpt,
    sourceCitation: {
      contentId: String(attacker?.source?.contentId || ""),
      title: String(attacker?.source?.title || ""),
      url: String(attacker?.source?.url || ""),
      authorName: String(attacker?.authorInfo?.name || ""),
    },
  };
}

async function makeDeepUtterance({
  attacker, target, index, llm, debate = null, scenario = null,
  budgetMs = 10000, question = "", replyToUser = false, opponentText = "",
}) {
  const stage = stageForDeepRound(index, debate?.roundTotal || DEEP_ROUND_TOTAL);
  const targetFull = String(opponentText || "").trim()
    || lastRealUtteranceTextSafe(target)
    || target?.belief
    || (target?.quotes || []).map((quote) => quote.text).join(" ");
  if (typeof llm !== "function") {
    return buildDeepFallbackUtterance({ attacker, debate, stage, degraded: "llm_unavailable" });
  }
  const messages = buildDiscussionMessages({
    debate, attacker, target, targetFull, stage, replyToUser, scenario, question,
  });
  const askOnce = (budget) => withDeadline(llm({
    system: messages[0].content,
    user: messages[messages.length - 1].content,
    messages,
    temperature: 0.85,
    maxTokens: 450,
  }), budget);

  const startedAsk = Date.now();
  let outcome = await askOnce(budgetMs);
  let retried = false;
  if (shouldRetryUtterance({ outcome, elapsedMs: Date.now() - startedAsk, debate, index })) {
    const left = Math.max(1500, Math.min(6000, budgetMs - (Date.now() - startedAsk)));
    outcome = await askOnce(left);
    retried = true;
  }
  const retriedMark = retried ? { retried: true } : {};
  if (outcome.timedOut) {
    return { ...buildDeepFallbackUtterance({ attacker, debate, stage, degraded: "utterance_timeout" }), ...retriedMark };
  }
  const parsed = parseDeepDebaterAnswer(outcome.value, { maxChars: 220 });
  if (!parsed.ok) {
    return {
      ...buildDeepFallbackUtterance({ attacker, debate, stage, degraded: parsed.reason ? `deep_${parsed.reason}` : "llm_unavailable" }),
      ...retriedMark,
    };
  }
  return {
    tactic: stage.name,
    targetFallacy: "无",
    act: stage.act,
    ...retriedMark,
    text: parsed.say,
    guessedClaim: "",
    restatement: `${String(attacker?.headline || attacker?.claim || attacker?.belief || "").replace(/[。！？]+$/u, "")}。`,
    synthetic: false,
    generatedBy: "llm",
    mode: "deep",
    sourceCitation: {
      contentId: String(attacker?.source?.contentId || ""),
      title: String(attacker?.source?.title || ""),
      url: String(attacker?.source?.url || ""),
      authorName: String(attacker?.authorInfo?.name || ""),
    },
  };
}

// 八轮战术曲线：越吵越低级。每轮唯一指定一个"目标谬误"，只把它的**动作方向**热插进 prompt。
// 第一批改法（用户拍板）：不再整段喂「制造公式 + 可用句式 + 禁用词」——弱模型会照着念；
// 现在只给一句动作方向，其余禁令交给出口过滤（见 buildDebaterSystem）。
async function makeUtterance({ attacker, target, received, index, llm, debate = null, scenario = null, budgetMs = 6000, question = "", replyToUser = false, opponentText = "" }) {
  if (isDeepMode(debate)) {
    return makeDeepUtterance({
      attacker, target, index, llm, debate, scenario, budgetMs, question, replyToUser, opponentText,
    });
  }
  const tactic = tacticForRound(index);
  const logicRound = tactic.fallacy === "无";
  // 喂料分阶段（D10）：第 1–3 轮给完整上句；第 4–16 轮只给碎片，外加一个规则抽出来的靶词。
  // 碎片是残句，模型抓不住；给一个真词，它才知道该怼哪儿——这是「接住对方」的落点。
  const stage = index <= FULL_SENTENCE_ROUNDS ? "full" : "fragments";
  //「碎片到底是从哪一句切的」由调用方传进来（opponentText）：喂给模型的、以及待会儿要判
  //「有没有复述对方」的，必须是同一句，否则两边各说各的（老实现就是 belief 与碎片不同源）。
  const targetFull = String(opponentText || "").trim()
    || lastRealUtteranceTextSafe(target)
    || target?.belief
    || (target?.quotes || []).map((quote) => quote.text).join(" ");
  // 靶词要选「两边都用过的那个词」，所以先把这位答主的原文拼出来当参照
  const ownText = attackerTexts(attacker, debate).join(" ");
  // 靶词只从对方**真实那句**里抽（壳句是拼的，里面的词不是他的观点），
  // 但按轮次在「前 3 个不同的词」之间轮换，避免整局只怼一个词。
  const hook = extractOpponentHook(targetFull || (received.fragments || []).join(""), ownText);
  // 弹药 = 原帖里的真话（规则切、0 调用）。模型和兜底共用同一份挑选结果：
  // 谁真的用上了就记回 round.ammoUsed，两套账才不会打架（下一轮据此避重复）。
  const ammoList = pickAmmo(attacker, { targetText: targetFull, hook, debate });
  const fallback = buildFallbackUtterance({ attacker, received, hook, ammoList, debate });
  const meta = { tactic: tactic.name, targetFallacy: tactic.fallacy };
  if (typeof llm !== "function") return { ...fallback, ...meta };
  const offered = orderAmmoByUsage(ammoList, roundLedger(debate)).slice(0, 2).map((item) => item.text);
  const askOnce = (budget) => withDeadline(llm({
    system: buildDebaterSystem(tactic),
    user: buildLlmPrompt(attacker, received, scenario, {
      logic: logicRound, targetText: targetFull, question, replyToUser, stage, hook, ammo: offered,
    }),
  }), budget);
  const startedAsk = Date.now();
  let outcome = await askOnce(budgetMs);
  let retried = false;
  // 429 是「2.5 秒内快速空回」：这种情况值得立刻重打一次（等 1.5/3 秒退避的是 llm.js 内部的事）。
  // 超时、预算不够、重试次数用光都不重打——宁可降级，也不让用户干等。
  if (shouldRetryUtterance({ outcome, elapsedMs: Date.now() - startedAsk, debate, index })) {
    const left = Math.max(1200, Math.min(RETRY_MAX_BUDGET_MS, budgetMs - (Date.now() - startedAsk)));
    outcome = await askOnce(left);
    retried = true;
  }
  const retriedMark = retried ? { retried: true } : {};
  // 超预算：本轮用兜底句先交出去（界面不会卡住），并标记降级原因，供 UI 决定是否轻提示
  if (outcome.timedOut) return { ...fallback, ...meta, ...retriedMark, degraded: "utterance_timeout" };
  try {
    const parsed = parseDebaterAnswer(outcome.value);
    // 模型空返回/限流/格式崩了 → 用兜底句，但必须标记原因：这句是兜底腔，不是模型写的
    if (!parsed.ok) return { ...fallback, ...meta, ...retriedMark, degraded: "llm_unavailable" };
    const polished = polishUtterance(parsed.say);
    // 模型这句是在给对面打判词（「这条撑不起来」）或者只剩半截话 → 这句不能上墙
    if (polished.reason === "meta_talk") return { ...fallback, ...meta, ...retriedMark, degraded: "meta_talk" };
    // 统一长度闸：用户要的是「一句话顶回去」，不是分析报告（45 → 50 字）
    const text = clampUtterance(polished.ok ? polished.text : parsed.say, UTTERANCE_MAX);
    // 质检对模型句和兜底句是同一套（用户硬约束：降级出来的句子也要被审）
    const audit = auditSay(text);
    if (!audit.ok) return { ...fallback, ...meta, ...retriedMark, degraded: `quality_${audit.reason}` };
    // 不许复述对方原话（发言合同第 2 条）：与对方整句连续重合 > 8 字就作废、走兜底。
    // 模型很爱把「漏给你的半句」整段搬回来当自己的话——那正是「没有在接话」的样子。
    if (targetFull && longestCommonRun(text, targetFull).length > 8) {
      return { ...fallback, ...meta, degraded: "quality_echo" };
    }
    // 正常路径也要记 ammoUsed：它要是真引用了原帖哪句，下一轮的兜底就不该再拿这句凑数
    const usedAmmo = offered.find((item) => text.includes(item))
      || offered.find((item) => bigramJaccard(text, item) >= 0.34);
    // synthetic=false 很关键：模型这句是真的说出口的攻击，下一轮对手切碎片时就该切它。
    return {
      ...meta,
      ...retriedMark,
      text,
      // 模型给了「他听成」就用它（字段保留在数据里，只是不再上屏，见 D11）
      ...(parsed.heard ? { guessedClaim: `他听成：${parsed.heard}` } : {}),
      ...(usedAmmo ? { ammoUsed: usedAmmo } : {}),
      synthetic: false,
    };
  } catch {
    return { ...fallback, ...meta }; // 不吞异常：模型故障时明确降级到兜底句
  }
}

// ===================== 盟友插话（同一轮里的第二条声音） =====================
// 用户拍板：甲攻击乙的当口，乙的同派盟友丁也能立刻顶一句，不用等下一轮。
// 代价是每轮多一次模型调用，所以设了三条硬闸：
//   ① 被打的那一方本局必须有同派盟友在场（1:1:1:1 的四人四派没有，就不插）；
//   ② 一局最多 4 次（数在已返回的 rounds 里，不依赖服务端状态）；
//   ③ 本轮剩余预算不足 1200ms 就不插（宁可少一句，也不能把这一轮拖超时）。
// 频次：每 4 轮插一次（R1/R5/R9/R13）。每轮都插会把一局从 16 次调用变成 32 次，
// 官方接口每分钟只有 10 次额度，那样一局要跑三分钟——所以摊开用，观感上反而是「有人帮腔」的节奏。
const ALLY_REPLY_LIMIT = 4;
const ALLY_EVERY_ROUNDS = 4;
const ALLY_MIN_BUDGET_MS = 1200;

async function makeAllyReply({ debate, attacker, target, utterance, index, llm, budgetMs }) {
  if (!Number.isFinite(index) || index % ALLY_EVERY_ROUNDS !== 1) return null;
  if (!Array.isArray(debate?.personas) || !target?.campId) return null;
  const rounds = debate.rounds || [];
  const previous = rounds[rounds.length - 1];
  // 上一轮是真人插话时，这一轮的主角是「回答用户」，不要再插一句抢话筒
  if (previous && previous.byUser) return null;
  const allies = debate.personas.filter((persona) => persona
    && persona.personaId !== attacker?.personaId
    && persona.personaId !== target.personaId
    && persona.campId === target.campId
    // 同一个人不许连着说两句（上一轮刚说过的人这次让位）
    && persona.personaId !== previous?.attacker);
  if (allies.length === 0) return null;
  const used = (debate.rounds || [])
    .reduce((sum, round) => sum + (Array.isArray(round?.extras) ? round.extras.length : 0), 0);
  if (used >= ALLY_REPLY_LIMIT) return null;
  if (!Number.isFinite(budgetMs) || budgetMs < ALLY_MIN_BUDGET_MS) return null;
  const ally = allies[0];
  // 盟友回击的是「刚才那句攻击」——切它的碎片，跟 AI 互攻用完全一样的机制
  const received = cutFragments(String(utterance?.text || ""));
  received.from = "utterance";
  const reply = await makeUtterance({
    attacker: ally, target: attacker, received, index: index + 1, llm, debate,
    opponentText: String(utterance?.text || ""),
    scenario: debate.scenario || null, budgetMs,
  });
  return {
    index,
    attacker: ally.personaId,
    target: attacker.personaId,
    received,
    utterance: reply,
    stamps: [], // 盟友插话不盖章：省一次裁判调用，印章留给主回合
    stampsBy: "none",
    ally: true,
    // 盟友那句也可能用了弹药/兜底壳：同样记回账，否则主轮与插话两套账
    ...(reply.ammoUsed ? { ammoUsed: reply.ammoUsed } : {}),
    ...(reply.fallbackKey ? { fallbackKey: reply.fallbackKey } : {}),
  };
}

// ===================== 降级句：靶词 + 原帖弹药 + 短句壳 =====================
// 用户实测的「机械感」来源就是这里：429/超时/解析失败一律掉到三句静态模板
//     「主张，因为理由。」/「理由。所以我不改：主张。」/「主张。理由。」
// 同一人 16 轮里反复；更糟的是抽出来的 why 有时是「空字符串」这种脏数据，
// 于是屏幕上出现「先减工作量…，因为空字符串。」（web/real-before.json 第 16 轮原样）。
// 现在改成 10 个短句壳（6 攻击 + 4 事实，其中 2 个正向壳），装的是
//    靶词 X（对方这句话里最该接的那个词）+ 弹药 Y（这人自己原帖里的真话）。
// 每轮内容都不一样，而且 Y 是原帖真子串，读起来像人在讲自己的经历。
// 注意：壳只在降级时用，**绝不下发给模型当示范句**（弱模型会照抄，见 D7）。
// usesSpot = 这个壳要不要「靶词」（对方那句话里被抓住的那个词）
const ATTACK_SHELLS = Object.freeze([
  { id: "a1", usesSpot: true, build: (x, y) => `${x}这点你只说了一半，${y}` },
  { id: "a2", usesSpot: true, build: (x, y) => `${x}不是这么用的，${y}` },
  { id: "a3", usesSpot: true, build: (x, y) => `光拿${x}说事没用，${y}` },
  { id: "a4", usesSpot: true, build: (x, y) => `你把${x}说死了，${y}` },
  { id: "a5", usesSpot: true, build: (x, y) => `一口一个${x}，${y}` },
  { id: "a6", usesSpot: true, build: (x, y) => `盯着${x}不放，${y}` },
]);
const FACT_SHELLS = Object.freeze([
  { id: "f1", usesSpot: true, build: (x, y) => `聊${x}之前先看现实，${y}` },
  { id: "f2", usesSpot: true, build: (x, y) => `${x}先放一边，现实是${y}` },
  // 第二批加的两个口语变体：交集为 0 时只有事实壳可用，多两个起手式才不至于连撞同一句
  { id: "f5", build: (x, y) => `先看看实际吧，${y}` },
  { id: "f6", build: (x, y) => `光靠嘴说没用，${y}` },
  // 正向壳：整局降级句不许全是「没用 / 太虚 / 白搭」（用户点名要加）
  { id: "f3", needsStance: true, build: (x, y) => `这事得这么算：${y}` },
  { id: "f4", needsStance: true, build: (x, y) => `说白了，${y}` },
]);

// 没有弹药时的素材：只能拿对方那半句做文章。发言合同第 2 条要求「与对方原句连续重合 ≤ 8 字」，
// 所以碎片要再切一次，只取 ≤ 8 字的短句；空池也不许退回复述主张（D14）。
function fragmentMaterials(fragments) {
  const out = [];
  for (const fragment of fragments) {
    for (const slice of String(fragment).split(/[，,、；;：:]/u)) {
      const piece = slice.trim().slice(0, 8);
      if (piece.length >= 5 && !out.includes(piece)) out.push(piece);
    }
  }
  return out.slice(0, 3);
}

// 壳句统一收尾：句号只留一个
function composeShell(shell, spot, material) {
  return `${shell.build(spot, material).replace(/[。！？、]+$/u, "")}。`;
}

// 本局已用调用数的估算（只用于「还能不能重试」这一个判断）：
//   开局打磨 1 次 + 每轮主发言 1 次 + 盟友插话 + 批量裁判 + 已经花掉的重试。
// 全部从 debate.rounds 反推，不挂任何服务端状态。
function callBudgetUsed(debate) {
  const rounds = Array.isArray(debate?.rounds) ? debate.rounds : [];
  let used = 1;
  for (const round of rounds) {
    if (!round) continue;
    used += 1;
    used += Array.isArray(round.extras) ? round.extras.length : 0;
    if (round.stampsBy === "model_batch") used += 1;
    used += Number(round.retries) || 0;
  }
  return used;
}

// 第一次空回值不值得重打一次：快速空回（含 429）、不是超时、预算和次数都还够。
function shouldRetryUtterance({ outcome, elapsedMs, debate, index }) {
  if (!outcome || outcome.timedOut || outcome.value) return false;
  if (!Number.isFinite(elapsedMs) || elapsedMs >= RETRY_FAST_MS) return false;
  const used = callBudgetUsed(debate);
  if (used >= RETRY_CALL_GATE) return false;
  const retriesUsed = (Array.isArray(debate?.rounds) ? debate.rounds : [])
    .reduce((sum, round) => sum + (Number(round?.retries) || 0), 0);
  if (retriesUsed >= RETRY_MAX_PER_GAME) return false;
  if (used >= RETRY_TIGHT_GATE && !MINE_ROUNDS.includes(Number(index) || 0)) return false;
  return true;
}

// 后端无状态：所有「已用」都从 debate.rounds 反推（绝不往 debate 上挂 Set/Map——
// 序列化后变 {}，下一轮 has() 直接炸，这个坑已经踩过一次）。
function roundLedger(debate) {
  const ledger = { ammo: {}, fallbackKeys: [], speech: {}, lastShell: {}, lastAnyShell: "" };
  const rounds = Array.isArray(debate?.rounds) ? debate.rounds : [];
  const collect = (item) => {
    if (!item) return;
    if (item.ammoUsed) ledger.ammo[item.ammoUsed] = (ledger.ammo[item.ammoUsed] || 0) + 1;
    if (item.fallbackKey) {
      ledger.fallbackKeys.push(item.fallbackKey);
      // 这个人上一句用的是哪个壳：同一壳不许连用（否则「聊X之前先看现实」会连出四句）
      const shellId = String(item.fallbackKey).split("|")[0];
      if (item.attacker) ledger.lastShell[item.attacker] = shellId;
      // 上一轮（不管谁说）用的是哪个壳：隔一句就撞同一个壳，照样像复读
      ledger.lastAnyShell = shellId;
    }
    // 这个人已经说过几次：壳的轮换起点用它，不然隔一轮才说一句的人永远只用同两个壳
    if (item.attacker) ledger.speech[item.attacker] = (ledger.speech[item.attacker] || 0) + 1;
  };
  for (const round of rounds) {
    collect(round);
    for (const extra of Array.isArray(round?.extras) ? round.extras : []) collect(extra);
  }
  return ledger;
}

// 弹药轮换：这场还没用过的先上，用过一次的排后面（同一句全场最多 2 次）。
// 模型句和兜底句共用这一份顺序，所以两边不会各自挑同一条。
function orderAmmoByUsage(ammoList, ledger) {
  return [...ammoList].sort((a, b) => (ledger.ammo[a.text] || 0) - (ledger.ammo[b.text] || 0));
}

// 主发言的出口质检：模型句与兜底句走同一套（用户硬约束：降级出来的句子也要被审）。
// 三条判据就是发言合同的第 3 条：不命中禁用词、字数 [15, 50]、不以逗号/顿号/连接词结尾。
const BANNED_SAY = /(?:漏给你的半句|漏给我的那半句|漏给我的半句|我认(?![可识真为同])|我不认(?![同可识真为])|我接住了|接住了|我记着|这条撑不起来|这句站不住|别的不说|先说结论|这说明|恰恰证明|本质上|换言之|综上|说到底)/u;
const SAY_TAIL_JUNK = /(?:[，,、；;：:]|但是|但|因为|所以|而且|如果|虽然|尽管|不过|然后|就是|和|跟)$/u;

function auditSay(text) {
  const body = String(text || "").trim();
  if (body.length < SAY_MIN) return { ok: false, reason: "short" };
  if (body.length > UTTERANCE_MAX) return { ok: false, reason: "long" };
  if (BANNED_SAY.test(body)) return { ok: false, reason: "banned" };
  if (SAY_TAIL_JUNK.test(body)) return { ok: false, reason: "tail" };
  return { ok: true };
}

// 规则抽「对方这句话里最该接的那个词」（2–8 字的完整词/短句，零调用）。
// 为什么需要它：碎片是删出来的残句，模型抓不住；给一个真词，它才知道该怼哪儿。
const HOOK_STOPWORDS = Object.freeze([
  "这个", "那个", "我们", "你们", "他们", "什么", "怎么", "那么", "这样", "那样",
  "就是", "不是", "可以", "应该", "一个", "没有", "知道", "觉得", "其实", "因为",
  "所以", "但是", "如果", "还是", "已经", "自己", "现在", "时候", "地方", "东西",
  "事情", "问题", "一直", "真的", "反正", "难道", "只是", "还有", "然后", "这种",
  "那种", "有点", "比较", "非常", "特别", "可能", "需要", "当然",
]);
// 曾经的「带否定/情态的短窗口」兜底档已删除：它抽出来的都是半截词，宁可不指
const HOOK_SIGNAL = /[不没别莫]|必须|应该|千万/u;
// 以情态/否定/连接开头的分句是「谓语」，当靶词读起来别扭（「该裸辞先放一边」），降一档
const HOOK_MODAL_START = /^[该应别不就才也还只先最很更又再都可可能会要得如若而并且却正反而与跟和但]/u;
// 跨词片段常以虚词开头（「争到不加班」里的「到不加班」），这种当靶词读着别扭
const HOOK_FUNCTION_START = /^[到的了是把被给对从在跟由向于当与和但]/u;
// 结尾也是虚词的窗口同样是半截词（「职场不」「都是」），一起降档
const HOOK_FUNCTION_END = /[不没的了是把被给对从在跟由向于当与和但也都没就才又一个这那他她我你]$/u;

// 选靶词的四层优先级（每一层都能独立读懂，绝不用窗口硬凑）：
//   ① 两边都用过的共同短语（2–5 字）—— 这道题里的真词（裸辞 / 加班 / 工作量）；
//   ② ≤5 字的完整短分句（「实在受不了」）；
//   ③ 6–8 字的完整分句；
//   ④ 带否定/情态的 2–3 字窗口，兜底。
// sharedText 就是这位答主自己的原帖正文。
// 一个片段在某段文字里出现了几次（靶词打分用：真词会反复出现）
function countOccurrences(text, piece) {
  const body = String(text || "");
  const key = String(piece || "");
  if (!body || !key) return 0;
  let count = 0;
  let from = 0;
  while (true) {
    const at = body.indexOf(key, from);
    if (at < 0) break;
    count += 1;
    from = at + key.length;
    if (count >= 10) break;
  }
  return count;
}

function extractOpponentHook(text, sharedText = "") {
  const body = String(text || "").replace(/\s+/gu, "");
  if (!body) return "";
  const shared = String(sharedText || "").replace(/\s+/gu, "");
  const clauses = body.split(/[。！？；;，,、]/u).map((item) => item.trim()).filter((item) => item.length >= 2);
  const hasStopword = (value) => HOOK_STOPWORDS.some((word) => value.includes(word));
  const scored = [];
  for (const clause of clauses.slice(0, 4)) {
    // ① 两边都用过的共同短语：这是这道题里的真词（裸辞 / 加班 / 工作量），最像人话
    if (shared) {
      for (let size = 5; size >= 2; size -= 1) {
        for (let i = 0; i + size <= clause.length; i += 1) {
          const window = clause.slice(i, i + size);
          if (!/^[\u4e00-\u9fa5]+$/u.test(window)) continue;
          if (hasStopword(window)) continue;
          if (!shared.includes(window)) continue;
          // 一个词在两句里出现得越多，越可能是真词；跨词片段通常只出现一两次
          const repeat = countOccurrences(body, window) + countOccurrences(shared, window);
          const bonus = Math.min(12, repeat * 3);
          const penalty = HOOK_FUNCTION_START.test(window) || HOOK_MODAL_START.test(window)
            || HOOK_FUNCTION_END.test(window) ? 40 : 0;
          if (size >= 3) scored.push({ window, score: 100 + size * 2 + bonus - penalty });
          else scored.push({ window, score: 70 + bonus - penalty });
        }
      }
    }
    // ② 完整的短分句（≤5 字最好用，6–8 字次之；以情态/否定开头的降一档）
    if (clause.length <= 8 && !hasStopword(clause)) {
      const base = clause.length <= 5 ? 55 : 40;
      const penalty = HOOK_MODAL_START.test(clause) || HOOK_FUNCTION_START.test(clause) ? 25 : 0;
      scored.push({ window: clause, score: base - penalty });
    }
    // ③ 半截词不入选：这一档原来会把「职场不 / 都是 / 下一」这种窗口当前靶词，
    // 屏幕上就是「聊职场不之前先看现实」。宁可返回空（壳会改用不需要靶词的四个壳）。
  }
  // 及格线：扣完分的半截词（「都是」42 分）宁可不要 —— 空靶词时壳会改用不需要它的那四个
  const HOOK_MIN_SCORE = 50;
  if (scored.length === 0) return "";
  // 只取最好的一个，不轮换：为了换词去用「下一 / 在受不」这种碎片，屏幕上比复读还难看。
  // 句子的变化交给壳和弹药（这两个都在轮换），靶词只负责「说对那个词」。
  scored.sort((a, b) => b.score - a.score || b.window.length - a.window.length);
  return scored[0].score >= HOOK_MIN_SCORE ? scored[0].window : "";
}

// 弹药只来自这位答主自己的原帖正文（不是模型归纳出来的 claim，也不是别人的话）。
// 优先顺序：source.postText（refineCamps 带过来的真实正文）→ corpus 里同一篇 → 卡面 summary。
// 只有「没有语料」的老数据/手工拼的 debate 才会走到最后一步。
function attackerTexts(persona, debate = null) {
  const out = [];
  const postText = String(persona?.source?.postText || "").trim();
  if (postText) out.push(postText);
  const id = String(persona?.source?.contentId || "");
  const rows = Array.isArray(debate?.corpus) ? debate.corpus : [];
  const hit = id ? rows.find((row) => row && String(row.contentId) === id && row.text) : null;
  if (hit) out.push(String(hit.text));
  if (out.length === 0) {
    const summary = String(persona?.source?.summary || "").trim();
    if (summary) out.push(summary);
  }
  return out;
}

// 挑弹药：规则切 0 调用。
//   ① 必须是原帖真子串；② 不许和对方整句有 8 字以上的连续重合（发言合同第 2 条）；
//   ③ 优先这一派独有的说法（extractExclusiveNgrams），再按和靶词的重合度排（rankAmmo）。
// rankAmmo 给出的 overlap 是「要不要用攻击壳」的判据：交集 0 时只能用事实壳，否则跑题。
function pickAmmo(attacker, { targetText = "", hook = "", debate = null } = {}) {
  const own = attackerTexts(attacker, debate);
  if (own.length === 0) return [];
  const raw = extractCampAmmoFromPosts(own, { limit: 8 }).filter((item) => {
    if (!own.some((text) => text.includes(item.text))) return false;
    if (targetText && longestCommonRun(item.text, targetText).length > 8) return false;
    return true;
  });
  if (raw.length === 0) return [];
  const exclusive = extractExclusiveNgrams(own, [targetText], { limit: 6 });
  const ranked = rankAmmo(raw, [hook]);
  const exclusiveHits = exclusive.length
    ? ranked.filter((item) => exclusive.some((gram) => item.text.includes(gram)))
    : [];
  return exclusiveHits.length >= 2 ? exclusiveHits : ranked;
}

function buildFallbackUtterance({ attacker, received, hook = "", ammoList = [], debate = null }) {
  const clean = (value) => stripListMarkers(String(value || "").replace(/[：:，,、；;。！？\s]+$/u, "").trim());
  const fragments = (received.fragments || []).map((item) => clean(item)).filter(Boolean);
  // 靶词 X：优先规则抽出来的那个实词（2–5 字，保证和对方原话有连续重合），其次碎片里最长的一片
  const rawSpot = clean(hook)
    || [...fragments].sort((a, b) => b.length - a.length)[0]
    || clean(attacker.headline || attacker.claim || "").slice(0, 5)
    || "这点";
  const spot = rawSpot.length > 8 ? rawSpot.slice(0, 8) : rawSpot;
  // 素材 Y：弹药（原帖真子串，同一句全场最多用 2 次）；空池才退回对方碎片。
  // D14：绝不退回 campClaim——「复述自己的观点」正是用户骂的那个毛病。
  const ledger = roundLedger(debate);
  const usableAmmo = orderAmmoByUsage(ammoList, ledger)
    .map((item) => item.text)
    .filter((text) => (ledger.ammo[text] || 0) < 2);
  const materials = usableAmmo.length ? usableAmmo : fragmentMaterials(fragments);
  // 与靶词交集为 0 → 只能走事实壳（攻击壳配上无关弹药立刻跑题，见第一批细节 3）
  const overlap = ammoList.length ? ammoList[0].overlap : 0;
  const hasSpot = Boolean(clean(hook));
  let shells = overlap > 0 ? [...ATTACK_SHELLS, ...FACT_SHELLS] : [...FACT_SHELLS];
  // 指不出对方哪个词时（对方那句全是虚词），只用不需要靶词的壳：
  // 硬从碎片里截 8 个字当靶词，屏幕上就是「聊往往一拖就是大半之前先看现实」。
  if (!hasSpot) shells = shells.filter((shell) => !shell.usesSpot);
  if (shells.length === 0) shells = FACT_SHELLS.filter((shell) => !shell.usesSpot);
  // 起点 = 这个人已经说过几次（既能让壳轮流用，又不依赖服务端状态）；
  // 上一句用过的那个壳排到最后，免得连着两句一个腔调。
  const base = ledger.speech[attacker.personaId] || 0;
  const rotated = shells.map((_, offset) => shells[(offset + base) % shells.length]);
  const lastShell = ledger.lastShell[attacker.personaId];
  const order = rotated.filter((shell) => shell.id !== lastShell && shell.id !== ledger.lastAnyShell);
  if (order.length === 0) order.push(...rotated);
  let chosen = null;
  for (const shell of order) {
    for (const material of materials) {
      // 正向壳（得这么算 / 说白了）要的是「一句带态度的话」，配名词短语会读成病句
      if (shell.needsStance && hasSpot && !isStanceAmmo(material)) continue;
      const text = composeShell(shell, spot, material);
      if (!auditSay(text).ok) continue;
      const key = `${shell.id}|${material}`;
      if (ledger.fallbackKeys.includes(key)) continue; // 同一个壳 + 同一句弹药不连用
      chosen = { text, key, material };
      break;
    }
    if (chosen) break;
  }
  // 全都用过 / 全都不合格：宁可重复一句能读的，也不能没话说
  if (!chosen) {
    const material = materials[0] || "";
    const claim = clean(attacker.why) || clean(attacker.headline) || clean(attacker.claim) || "先按我说的算";
    chosen = {
      text: material ? composeShell(order[0], spot, material) : `${spot}这事我不改，${claim}。`,
      key: material ? `${order[0].id}|${material}` : "claim",
      material,
    };
  }
  return {
    text: chosen.text,
    // 兜底句的「他听成」沿用规则拼：字段保留在数据里，不上屏（D11）
    guessedClaim: `他听成：${extremize(fragments[0] || "")}`,
    restatement: `${clean(attacker.headline || attacker.claim || "")}。`,
    synthetic: true, // 壳生成的句子；下一轮不得据此切碎片（切了就是复读嵌套）
    fallbackKey: chosen.key,
    // 可切取的那半截：句壳前缀不许被对手切走（否则「聊X之前先看现实」会被当成对方的话），
    // 但**原帖弹药**要放出来——连环 429 时对手依然能咬住真实论点反击（第二批拍板）。
    ...(chosen.material && ammoList.some((item) => item.text === chosen.material)
      ? { ammoUsed: chosen.material, cuttable: chosen.material }
      : {}),
  };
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

// 取对方「完整的一句话」：优先它的 belief，其次第一句原话（讲理轮用它，不切碎）
function lastRealUtteranceTextSafe(target) {
  const persona = target && target.persona ? target.persona : target;
  const belief = typeof persona?.belief === "string" ? persona.belief.trim() : "";
  if (belief) return belief;
  const quote = (persona?.quotes || []).map((q) => q?.text).find(Boolean);
  return typeof quote === "string" ? quote : "";
}

// 小模型会跟着输入的语域走：喂整句书面原话，它就写书面整句。
// 所以这里只喂 12–18 字的短片段，并把字段名换成口语（避免它把标签念进正文）。
function shortenQuote(text, max = 18) {
  const s = String(text || "").replace(/[。！？\s]+$/u, "").trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const atPunct = cut.match(/^[^，,、；;]{6,}[，,、；;]/u);
  return (atPunct ? atPunct[0] : cut).replace(/[，,、；;]+$/u, "");
}

// 组织给模型的提示词。第一批的改动（都是为了治「复读」）：
//   ① 分阶段：第 1–3 轮给对方的完整上句，第 4–16 轮只给碎片 + 一个靶词（D10）；
//   ② 多给一样东西：这位答主原帖里的真事实（弹药）——没有新料，模型只能复述自己；
//   ③ 真人提问（replyToUser）时无条件下发对方的完整原话。
// 导出以便自检：保证「不传情景」时产出与改造前逐字节相同
export function buildLlmPrompt(attacker, received, scenario = null, { logic = false, targetText = "", question = "", replyToUser = false, stage = "full", hook = "", ammo = [] } = {}) {
  const mine = (attacker.quotes || []).map((quote) => shortenQuote(quote.text)).filter(Boolean).slice(0, 3).join(" / ");
  // 碎片筛选：优先 ≥6 字、能读懂的；实在没有再退回原碎片（避免「别借」这种残片让模型抓瞎）
  const rawFragments = (received.fragments || []).map((f) => String(f || "").trim()).filter(Boolean);
  const readable = rawFragments.filter((f) => f.length >= 6);
  const chosen = (readable.length ? readable : rawFragments).map((f) => shortenQuote(f, 14)).filter(Boolean);
  const fragments = chosen.join(" / ");
  const fullText = shortenQuote(targetText || fragments, replyToUser ? 80 : 60);
  const lines = [
    `你知道的事（别整句复述）：${mine}`,
  ];
  if (replyToUser) {
    // 真人提问时无条件给完整原话：锯成碎片去回一句，用户一眼看出没在回答他
    lines.push(`对方（真人读者）的完整原话：${fullText}`);
  } else if (logic || stage === "full") {
    lines.push(`对方的完整观点：${fullText}`);
  } else {
    lines.push(`对方刚才漏出来的词：${fragments}`);
    if (hook) lines.push(`他那句话里你抓到的那个词：${hook}`);
  }
  lines.push(`你死不让的一点：${attacker.neverYield}`);
  if (ammo.length) {
    // 只给事实，不给句式：句式一给，弱模型就照抄（D7）
    lines.push(`你手上的事实（原帖原话，能直接用，别改成书面语）：${ammo.join(" / ")}`);
  }
  // 主问题锚：用户实测过整场从「要不要辞职开店」滑成「铺面租金涨不涨」，四个 AI 聊成一锅粥。
  if (question) {
    lines.push(`主问题（只许围绕它吵，不许把话题缩成房租/中介这类细节）：${String(question).slice(0, 60)}`);
  }
  // 用户插过话：这一轮必须正面回答用户，不许无视
  if (replyToUser) {
    lines.push("注意：刚才提问的是真人读者，你要正面回答他的问题（比如直接给他算个数），不要转移回和其他辩手的口水。");
  }
  // 立场锚：实测（2026-11 一次真模型跑）出现过「支持考研的甲替对面说出『三年经验不比应届硕士差』」，
  // 卡片上写支持、开口却替反对派立论。模型只看到「你知道的事 + 对方的话」，缺一句「你站哪边」。
  // 把阵营/主张直接写进用户消息，比自己从引用反推立场要稳。
  if (attacker.headline) {
    lines.push(`你的立场（只能替这一边说话，绝不替对方立论）：${attacker.camp || attacker.attitude || "自己那派"}｜${attacker.headline}`);
    lines.push("提醒：只打对方的漏洞，不要替对面算成本、风险或劝退理由。");
  }
  // 情景问卷（可选）：只在有值时追加
  if (scenario) lines.push(`读者处境（只作背景，不许编造）：${scenario}`);
  lines.push(
    logic || stage === "full"
      ? "正面回他：说清你反对他哪句、你自己主张什么、凭什么。口语，25–50 字，只输出 JSON。"
      : "回一句嘴：口语、25–50 字，必须带上「对方刚才漏出来的词」里的原词；只输出 JSON。",
  );
  return lines.join("\n");
}


// ===================== 批量盖章（每 4 轮一次，一次审 4 句） =====================
// 为什么改成批量：官方接口自限 20 次/分钟，一局 16 轮若每轮都叫裁判，
// 发言 16 + 盟友插话 4 + 裁判 16 = 36 次，必然中途被拒 → 后 10 句全掉模板（机械感的真实来源）。
// 现在裁判每 4 轮打一次包：一局 4 次，总调用 24 次，每句仍然被单独判定，召回不受影响。
const STAMP_BATCH_EVERY = 4;

// 盖章模式开关（用户要求的「小保险」）：
//   DEBATE_STAMPS=batch（默认）每 4 轮打包审一次，一局 4 次裁判调用
//   DEBATE_STAMPS=rule         全部用确定性规则盖章，裁判 0 次调用
// 为什么要有它：官方 Key 的分钟额度到底多紧还得压测；万一很紧，把这一项改成 rule，
// 16 轮主发言就能 100% 走真模型，一个额度都不浪费在裁判上（印章仍在，只是召回降一档）。
export function stampsModeFromEnv(env = process.env) {
  const raw = String(env.DEBATE_STAMPS || "").trim().toLowerCase();
  return ["rule", "fast", "off", "none"].includes(raw) ? "rule" : "batch";
}

async function stampBatch(items, llm, budgetMs) {
  const texts = items.map((item) => String(item.text || ""));
  const lines = items.map((item, i) => {
    const signals = detectFallacies({ text: texts[i] }, { text: item.heard || "" }).map((c) => c.fallacy);
    // 对方还没开过口的那几句，明确告诉裁判「不能判稻草人」，免得它凭句式硬判
    const opening = item.hasPrevious ? "" : "（对方还没发言：不能判稻草人）";
    return [
      `【${i + 1}】发言：${texts[i]}${opening}`,
      item.oppText ? `　　对方刚才说的那句：${String(item.oppText).slice(0, 120)}` : "",
      `　　规则初筛线索：${signals.length ? signals.join("、") : "无"}`,
    ].filter(Boolean).join("\n");
  });
  const outcome = await withDeadline(
    llm({ system: buildFallacyBatchSystem(items.length), user: lines.join("\n") }),
    budgetMs,
  );
  const parsed = outcome.timedOut ? null : parseFallacyBatchAnswer(outcome.value, texts);
  // 裁判没答上来：退回确定性规则盖章（这些章没有 why，是「保底召回」，不进闸门）
  if (!parsed) {
    // 裁判没答上来：只盖「硬证据」章（strict）——兜底句、稻草人一律不盖
    return items.map((item) => {
      const stamps = detectFallacies(
        { text: item.text, synthetic: Boolean(item.synthetic) },
        { text: item.heard || "" },
        { strict: true },
      );
      return item && item.hasPrevious ? stamps : stamps.filter((stamp) => stamp.fallacy !== "稻草人");
    });
  }
  // 双源吸附 + 闸门（D9）：evidence 吸附回说话人原句、why ≥ 8 字且不复述谬误名、
  // 稻草人额外要求 distortFrom 吸附回对方原句。任何一条不成立，这个章就不盖。
  return parsed.map((stamps, i) => {
    const item = items[i] || {};
    const gated = (stamps || []).filter((stamp) => gateStamp(stamp, {
      text: item.text || "",
      oppText: String(item.oppText || item.heard || ""),
    }).ok);
    return item.hasPrevious ? gated : gated.filter((stamp) => stamp.fallacy !== "稻草人");
  });
}

// ===================== 主持人抛新弹药（防腻，零模型调用） =====================
// v1.1 拍板过的「防腻」有两半：战术逐轮换手（tacticForRound 已做）+ 主持人抛一条没用过的新论据。
// 这一半之前漏了。现在补上，但不新增「主持人」这个分身，也不动 24 次调用预算：
// 每 4 轮（第 5/9/13 轮）插一条系统消息，内容取**观众席里没上场的人的原话**——
// 他们本来就进不了对话，正好当新料，也不会变成「替某一派念稿」。
const MODERATOR_EVERY = 4;

function buildModeratorDrop(debate, index) {
  if (!Number.isFinite(index) || index < 5 || index % MODERATOR_EVERY !== 1) return null;
  const prop = (debate.stance && debate.stance.proposition) || {};
  // 用「主问题」当锚：对象词是抽象类别（创业/考研），标题里往往根本不出现
  const anchor = String(prop.question || debate.topicQuery || prop.object || "");
  const seats = ((debate.stance && debate.stance.sidelines) || [])
    .filter((seat) => seat && seat.text)
    // 观众席里混着「别的题」的原话（真实事故：聊躺平，抛出来一句瑞士建筑师工时最长）。
    // 先做对齐：标题或正文至少要能和主问题对上，别题的原话一律不抛。
    .filter((seat) => onTopicSeat(seat, anchor));
  if (seats.length === 0) return null;
  const used = (debate.rounds || []).filter((round) => round && round.moderator).length;
  const pick = seats[used % seats.length];
  const quote = takeReadableQuote(String(pick.text), 30);
  if (!quote) return null;
  // 注意：不许写成「这话谁认」——用户明确禁止「XX谁认 / XX我认」这类接话腔。
  // 要表态就说「同意 / 认可」，主持人只负责把没人接的料摆出来，不替别人表态。
  return {
    text: `还有一条没人接：${quote}。你们怎么看？`,
    contentId: pick.contentId || "",
    authorName: pick.authorName || "",
    url: pick.url || "",
    index,
  };
}

// 这句话和主问题是不是在说同一件事：对象词命中，或者至少有两个连续汉字重合。
// 宁可少抛一条弹药，也不要让「这哪来的」出现在用户脸上。
// 这条原话是不是这一场这道题里的。
// 老数据没有 title（截取时还没这个字段），所以两道关：标题对得上 或 正文对得上，任一成立就算。
// 真实事故被这两道关拦下的：聊「躺平」，抛出来一句「瑞士的建筑师工时最长」。
function onTopicSeat(seat, question) {
  if (!question) return true;
  const title = String((seat && seat.title) || "").trim();
  if (title && sharesTopic(title, question)) return true;
  return sharesTopic(String((seat && seat.text) || ""), question);
}

function sharesTopic(text, anchor) {
  const clean = (value) => String(value || "").replace(/[^\u4e00-\u9fa5]/gu, "");
  const body = clean(text);
  const key = clean(anchor);
  if (!body || !key) return true; // 没锚就不筛，别把功能关死
  if (key.length >= 2 && body.includes(key.slice(0, 2))) return true;
  for (let i = 0; i + 2 <= key.length; i += 1) {
    if (body.includes(key.slice(i, i + 2))) return true;
  }
  return false;
}

// 抛出去的必须是「读得完的一句」，不能是切到一半的残句。
function takeReadableQuote(text, max = 30) {
  const body = String(text || "").replace(/\s+/gu, " ").trim();
  if (!body) return "";
  const first = body.match(/^[^。！？!?]{6,}/u);
  const clause = first ? first[0] : body;
  if (clause.length <= max) return clause.replace(/[，,、；;：:\s]+$/u, "").trim();
  // 超长就退到最后一个标点，实在没有才硬切
  const cut = body.slice(0, max + 1).replace(/[，,、；;：:.][^，,、；;：:.]*$/u, "").replace(/[，,、；;：:\s]+$/u, "");
  if (cut.length >= 8) return cut;
  return body.slice(0, max).replace(/[，,、；;：:\s]+$/u, "");
}

// 盖章。
// 模板模式（无模型）：仍用「确定性规则判定」，命中即盖。
// 模型模式：改为「每轮一次调用，让裁判从 8 个名字里选一个或选无」。
//   原因见 docs/真实数据验证报告.md：真模型的表达太自由，几乎不用「要么…要么」这类固定句式，
//   规则前置筛的召回率实测为 0/8 轮。印章是本产品核心卖点，召回优先于省调用。
//   代价：每轮 +1 次调用（一场 8 轮约 +8 次，仍在成本防线内）。
async function stampFallacies(utterance, debate, targetId, llm, received = null, budgetMs = 0) {
  const heard = (received?.fragments || []).join("");
  // 红鲱鱼的对照基准必须是「它实际收到的碎片」——攻击方只看到碎片，
  // 用对方完整发言当基准会导致「回应了碎片也算偏题」的系统性误判。
  if (typeof llm !== "function") {
    return detectFallacies(utterance, { text: heard || lastUtteranceText(debate, targetId) }, { strict: true });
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
  if (!stamp) return [];
  // 和批量裁判同一套闸门：证据吸附回原句、why ≥ 8 字、稻草人要指得出对方被歪曲的词
  const oppText = heard || lastUtteranceText(debate, targetId);
  return gateStamp(stamp, { text, oppText }) .ok ? [stamp] : [];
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
export { buildOwnerAnswer, buildOwnerAnswerAsync, summarizeSelectedEntries };
export { buildAuthorPersona, chatWithAuthor };

export async function handleDebate(req, res, route) {
  try {
    const method = req.method || "GET";
    if (method === "GET" && route === "/api/debate/health") {
      // llm 是调用计数与最近状态：budget_exhausted / rate_limited / queued / http_401 / ok …
      // stamps：batch=每 4 轮打包审一次 / rule=全规则盖章（DEBATE_STAMPS=rule）
      return sendJson(res, 200, {
        status: "ok",
        mode: getEngine().mode,
        stamps: stampsModeFromEnv(),
        llm: { ...llmStats },
      });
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
    const {
      posts, sourceContentId, maxGroups = 5, scenario = null, scenarioText = "",
      playMode, richDiscussion,
    } = payload || {};
    const groups = Math.min(Math.max(Number(maxGroups) || 4, 2), 6);
    const engine = getEngine();
    // HTTP 入口默认开启「深度圆桌思考模式」（8 轮真思考 + 第四幕 AI 总结）；传 playMode: "fallacy_game" 可一键切回旧版找茬模式
    const resolvedPlayMode = (playMode === "fallacy_game" || playMode === "legacy" || richDiscussion === false)
      ? "legacy" : "deep";
    return engine.createDebate({
      posts, sourceContentId, maxGroups: groups,
      scenario: normalizeScenario(scenario, scenarioText),
      playMode: resolvedPlayMode,
      richDiscussion: resolvedPlayMode === "deep",
    });
  }
  if (route === "/api/debate/refine") {
    // 开局后异步打磨：让模型给每派起一句人类一眼看懂的口号（失败就保留规则标签）
    const { debate } = payload || {};
    if (!debate || !debate.stance || !debate.stance.ok) {
      throw new HttpError(400, "invalid_params", "缺少可打磨的 debate（需要 stance.ok = true）");
    }
    const engine = getEngine();
    if (typeof engine.refineCamps !== "function") return { refined: false, debate };
    // 抽取一局最多读 12 篇正文，10s 常常不够（实测 3–6s 正常，慢的时候顶到 9s+）
    const refined = await engine.refineCamps(debate, { budgetMs: 13000 });
    return {
      refined: Boolean(refined && refined.stance && refined.stance.refined),
      debate: refined,
    };
  }
  if (route === "/api/debate/user-stance") {
    // 用户下场前先问一句：按他填过的问卷，他自己的立场是什么
    const { debate, profile } = payload || {};
    const engine = getEngine();
    if (typeof engine.suggestUserStance !== "function") return { ok: false, reason: "unsupported" };
    return engine.suggestUserStance(debate, profile && typeof profile === "object" ? profile : {});
  }
  if (route === "/api/debate/constraint-report") {
    // 结算汇总：一局只问一次，对话中不打标
    const { debate } = payload || {};
    const engine = getEngine();
    if (typeof engine.constraintReport !== "function") return { ok: false, reason: "unsupported" };
    return engine.constraintReport(debate);
  }
  if (route === "/api/debate/rebuttals") {
    // 用户点「我来当反方」才生成参考反驳：按需 1 次调用，不点不花钱
    const { debate } = payload || {};
    const engine = getEngine();
    if (typeof engine.suggestRebuttals !== "function") return { rebuttals: [] };
    return { rebuttals: await engine.suggestRebuttals(debate) };
  }
  if (route === "/api/debate/challenge") {
    // 共识局的出口：用户当孤胆反方强行开战。
    // 这里一次把「建局面 + 第一轮」都做完，前端拿到就能直接上舞台，不用再点一下「下一轮」。
    const { debate, claim, why, cond, constraints, stance: userStance } = payload || {};
    if (!debate || !Array.isArray(debate.personas)) {
      throw new HttpError(400, "invalid_params", "缺少 debate，或 debate.personas 不是数组");
    }
    const engine = getEngine();
    if (typeof engine.startChallenge !== "function") {
      throw new HttpError(400, "unsupported", "这个引擎不支持强行开战");
    }
    let started = null;
    try {
      // 优先用「问卷推出来的立场」，没有就退回用户手写的那句
      const mine = userStance && userStance.claim
        ? { claim: userStance.claim, why: userStance.why || why || "", cond: userStance.cond || cond || "" }
        : { claim, why: why || "", cond: cond || "" };
      started = engine.startChallenge(debate, mine);
      // 约束挂在这一局上：批量裁判会顺手判「这条论据对你成立吗」，但**不影响血条**
      if (Array.isArray(constraints)) {
        started.constraints = constraints
          .filter((item) => item && item.text)
          .slice(0, 2)
          .map((item) => ({ text: String(item.text).slice(0, 30), from: String(item.from || "").slice(0, 20) }));
      }
    } catch (error) {
      if (error instanceof RangeError) throw new HttpError(400, "invalid_claim", error.message);
      throw error;
    }
    const round = await engine.runRound(started, 1, { fastStamps: false });
    const next = { ...started, rounds: [round] };
    if (round.hp) next.hp = round.hp;
    return { debate: next, round, challenger: started.challengerClaim };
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
    // 血条要跟着 debate 一起往下传，前端才能一直画同一条槽
    if (round.hp) next.hp = round.hp;
    if (round.hpOut) next.hpOut = round.hpOut;
    if (round.hpWinner) next.hpWinner = round.hpWinner;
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
    const { persona, question, history, userProfile } = payload || {};
    const result = await chatWithAuthor({
      persona, question, history: Array.isArray(history) ? history : [], llm: getSharedLlm(),
      // 这位读者填过的情景（问卷摘要）：让帖主针对他的条件回答，而不是泛泛而谈
      userProfile: typeof userProfile === "string" ? userProfile : "",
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
  }  if (route === "/api/debate/owner" || route === "/api/debate/conclude") {
    // 第四幕：AI 思辨总结（1 次模型调用通读全场，产出共识 / 核心分歧 / 分处境决策边界 / 待验证盲区）；
    // 无模型或 ruleOnly 时平滑退回规则版 buildOwnerAnswer。
    const { debate, ruleOnly = false } = payload || {};
    if (!debate || !Array.isArray(debate.personas)) {
      throw new HttpError(400, "invalid_params", "缺少 debate，或 debate.personas 不是数组");
    }
    return buildOwnerAnswerAsync(debate, {
      llm: ruleOnly ? null : getSharedLlm(),
      budgetMs: 12000,
    });
  }  if (route === "/api/debate/summarize-selection") {
    // 收藏卡带：先由用户自行勾选片段，再调用 AI 只基于选中内容提炼小卡精华
    const { topicQuery = "", selected = [], scenario = "", ruleOnly = false } = payload || {};
    if (!Array.isArray(selected) || selected.length === 0) {
      throw new HttpError(400, "invalid_params", "请至少勾选一条要总结的内容");
    }
    return summarizeSelectedEntries({
      topicQuery: String(topicQuery || ""),
      selected,
      scenario: String(scenario || ""),
      llm: ruleOnly ? null : getSharedLlm(),
      budgetMs: 10000,
    });
  }
  if (route === "/api/debate/digest") {
    const { debate, ownerSummary = null, useAi = false } = payload || {};
    if (!debate || !Array.isArray(debate.personas)) {
      throw new HttpError(400, "invalid_params", "缺少 debate，或 debate.personas 不是数组");
    }
    let summary = ownerSummary;
    if (!summary && useAi && Array.isArray(debate.rounds) && debate.rounds.length > 0) {
      summary = await buildOwnerAnswerAsync(debate, { llm: getSharedLlm(), budgetMs: 12000 });
    }
    return buildDigest(debate, { ownerSummary: summary }); // 交给「收藏卡带」勾选收藏的记录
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
