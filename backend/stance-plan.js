// 动态立场（N=2~4 派）—— 纯规则、零模型调用、结果确定。
//
// 它解决的问题：现在每张分身卡各自算一句立场（debate.js 的 stanceOf），四张卡可能全写
// 「支持考研」，用户看不出这场到底是几派在吵；而血条有几条、轮次怎么排、舞台摆几个框
// 全都依赖「派」这个层级——所以先把「派」算出来，后面三件事才不会返工。
//
// 四条硬约束（方案 v1.1 第 2 节）：
//   1. 一派必须说得出「该做什么」；只有「因人而异／看情况」的不算营，进观众席。
//   2. 拆不出 4 派就 2 派、3 派，绝不为了画面整齐补齐（旧代码 mergeSmallGroups 的病根）。
//   3. 熔断优先：数据不支持吵，就直说「吵不起来」并列理由，不硬演。
//   4. 本模块不碰 UI、不碰轮次，只输出数据结构。
//
// 本阶段（阶段 1）不接线：debate.js / server.js 都不 import 它，纯函数 + 自测。

// ===================== 判定用的词表 =====================
// 「在聊哪件事」：顺序即优先级（先命中先用）。第一条命中的对象就是这场的主对象。
// 「辞职去开店」要判成创业而不是工作，所以创业排在就业前面——真实标题里这类叠词很常见。
const OBJECT_RULES = Object.freeze([
  [/(考研|读研|研究生|上岸)/u, "考研"],
  // 真实语料很少写「创业」，多写「开小店 / 铺面 / 摊位 / 签铺子」，这些都得算同一个对象，
  // 否则整批帖会被判成「没提到对象」→ 没表态 → 全进观众席（实测踩过）
  [/(创业|开店|开小店|开个店|做生意|摆摊|开公司|自己干|门店|铺面|铺子|店面)/u, "创业"],
  [/(就业|找工作|上班|打工|实习|裸辞|辞职)/u, "工作"],
  [/(买房|房价|租房)/u, "买房"],
  [/(结婚|彩礼|相亲)/u, "结婚"],
  [/(生孩子|生育|二胎|丁克)/u, "生娃"],
  [/(考公|编制|公务员|体制)/u, "考公"],
  [/(留学|出国|移民)/u, "出国"],
  [/(学历|名校|985|211)/u, "学历"],
]);

// 判断词：带这些词的分句才像「主张」，否则是叙述经历。
// 「别」后面紧跟「人/的/处/提」时不是「劝阻」（别人、别的、特别、别处），必须排除，
// 否则「别人都考研」会被判成反对——这是真实语料里最常见的误判来源。
const SUPPORT_WORDS = /应该|必须|值得|建议|一定要|支持|有用|重要|必要|就得|别犹豫|不亏|划算/gu;
const OPPOSE_WORDS = /不要|别(?![人的处提])|没必要|不必|不该|反对|没用|只会|风险|不划算|千万别|不值|不建议|劝退/gu;
const MIDDLE_WORDS = /看情况|因人而异|两回事|要看|不一定|取决于|分情况|各有各|没有标准答案/u;
// 「有条件才做」也算折中：真实回答里最常表态度的一句话是「先把账算清楚，再决定是否辞职」，
// 它既不是支持也不是反对，如果漏掉，整批帖子会被判成「没表态」，最后误熔断。
const CONDITION_WORDS = /先.{0,12}再|再决定|再谈|如果|除非|等到|等.{0,8}再|前提|一旦|不一定|不至于/u;

// 折中营里的「具体方案」：用户拍板要把「先工作两年再考」这类独立成派，
// 把纯「因人而异」踢进观众席。顺序即优先级（「先工作」要在「边干边考」前面）。
const PLAN_RULES = Object.freeze([
  // 标签必须是「什么问题都能读」的人话：原来写「先工作再考 / 边干边考」，
  // 在「要不要辞职创业」这种题里就会冒出「考」，跟主问题对不上（真实跑出来过）。
  [/(考不上再|没考上再|失败再|落榜再)/u, "先试试再说"],
  [/(先工作|先上班|先就业|先干|先攒|工作两年|工作几年|工作一两年)/u, "先上班攒底"],
  [/(边工作边|边干边|一边工作一边|边上班边|在职)/u, "边干边准备"],
  [/(先读|先考|先上学|先拿到|先上岸|先拿学历)/u, "先拿学历"],
  [/(验证|试水|小规模|小摊|快闪|兼职|副业|下班后|周末|摆摊|摊位|测客流|试营业)/u, "小规模试试"],
]);

// 熔断阈值（方案 v1.1 第 9 节拍板：80% + 有效帖 ≥5）
const MAX_CAMPS = 4; // 最多 4 派，多出来的并进同向营
const MAX_PLAN_CAMPS = 2; // 「具体方案」最多占 2 个营，再多就进观众席（不硬凑）
const MIN_SUMMARY_CHARS = 20; // 有效帖：摘要少于 20 字，没有可辩内容（真实回答通常远超这个数）
const MIN_USABLE_POSTS = 3; // 别人的回答不足 3 篇，样本撑不起一场吵
const MIN_TOPIC_SHARE = 0.7; // 主对象占比 < 70% → 各聊各的，熔断
const ONE_SIDED_SHARE = 0.8; // 同方向占比 ≥ 80%（且样本 ≥5）→ 一边倒，熔断
const ONE_SIDED_MIN_SAMPLE = 5;
// 三打一不算混战：四个人里三个同一派、只剩一个反对的，那不是辩论，是围观。
// 用户拍板：这种情况不该开打（2:2、2:1:1 这类势均的照打）。
const LOPSIDED_SHARE = 0.75;
const LOPSIDED_MIN_MEMBERS = 4;
const MIN_DECISIVE = 2; // 带判断词的帖不足 2 篇 → 纯经历贴，熔断

const LABEL_MAX = 7; // 营标签（「支持考研」「先工作再考」）不超过 7 字
const HEADLINE_MAX = 20; // 营主张一句话不超过 20 字
const AXIS_MAX = 24; // 争议锚点一行不超过 24 字

// 讲故事的题（没有判断词）走这个原因码，UI 显示「干货局 · 纯经验分享」
const FUSE_CODE_FOR_STORY = "experience_only";

export const FUSE_CODES = Object.freeze({
  TOO_FEW: "too_few",
  MIXED_TOPIC: "mixed_topic",
  ONE_SIDED: "one_sided",
  EXPERIENCE_ONLY: "experience_only",
  LOPSIDED: "lopsided",
});

// ===================== 分句 / 立场句（与 debate.js 同源） =====================
// 这几个函数原本在 debate.js 里（stanceClause 是 clusterPersonas 打标签用的）。阶段 2 接线时
// 会把 debate.js 的副本删掉、统一从这里导入，因此这里保持逐字一致的实现，避免两套逻辑漂移。
const SENTENCE_ENDINGS = /[。！？]/;
// debate.js 的 makeLabel / shortenQuote 还在用这两个（阶段 2 后统一从这里取，避免两套）
export const LEAD_JUNK = /^(但是|但|而|所以|因为|不过|而且|然后|其实|可是|如果|虽然|因此|另外|还有|后来|同时|于是|总之|至于|比如|比方|然而|并且|是的|就是)/u;
export const TAIL_JUNK = /[，,、；;：:。！？\s]+$/u;
const STANCE_SIGNALS = /(不要|别|应该|必须|值得|建议|重要|没用|只会|其实|真正|千万|一定要|不能|不如|没必要|最好|更难|更难找)/u;

// 按中文句末标点切句（debate.js 的 buildPersona 也用它，阶段 2 统一从这里导入）
export function splitSentences(text) {
  if (typeof text !== "string") return [];
  return text.split(SENTENCE_ENDINGS).map((part) => part.trim()).filter(Boolean);
}

function scoreClause(text) {
  let score = 0;
  if (STANCE_SIGNALS.test(text)) score += 3;
  if (text.length >= 10 && text.length <= 22) score += 2;
  if (text.length <= 16) score += 2;
  if (/^(这|那|他|她|它)/u.test(text)) score -= 1;
  if (/[0-9０-９]/u.test(text)) score -= 1;
  return score;
}

// 从正文里挑一句「最像立场」的完整分句：优先带判断词、长度适中、不以虚词收尾。
export function stanceClause(summary) {
  const clauses = String(summary || "")
    .split(/[。！？；;\n]+/u)
    .flatMap((sentence) => sentence.split(/[，,、：:]/u))
    .map((clause) => clause.replace(TAIL_JUNK, "").trim())
    .map((clause) => clause.replace(/^[（(【\[]?\s*(?:[一二三四五六七八九十]+|[0-9]{1,2}|[①②③④⑤⑥⑦⑧⑨⑩])\s*(?:[）)】\].、,:：:]|\s{1,2})\s*/u, "").trim())
    .map((clause) => clause.replace(LEAD_JUNK, "").replace(/^(还|也|都|就|很|太|再|又)/u, "").trim())
    .filter((clause) => clause.length >= 6 && clause.length <= 30);
  if (clauses.length === 0) return "";
  const scored = clauses.map((text, order) => ({ text, order, score: scoreClause(text) }));
  scored.sort((a, b) => b.score - a.score || a.order - b.order);
  return scored[0].text;
}

// ===================== 对象 / 方向 / 方案 判定 =====================
// 在聊哪件事：第一条命中的规则胜出；都不命中就是「这件事」（此时不做话题一致性熔断）。
export function objectOf(text) {
  const body = String(text || "");
  for (const [re, name] of OBJECT_RULES) if (re.test(body)) return name;
  return "这件事";
}

function ruleOf(text) {
  const body = String(text || "");
  return OBJECT_RULES.find(([re]) => re.test(body)) || null;
}

// 在一条分句里，判断词离对象更近的那一方说了算。
// 为什么不用「整段命中」：真实回答经常一句话里同时出现「应该」和「别」，
// 例如「我觉得应该先考研，别听那些先工作两年的」——整段命中会把支持判成反对。
function nearestDirection(clause, objectWord) {
  const at = clause.indexOf(objectWord);
  const start = at >= 0 ? at : 0;
  const end = at >= 0 ? at + objectWord.length : 0;
  const distance = (index, length) => (index <= start ? start - (index + length) : index - end);
  let best = null;
  const collect = (re, dir) => {
    const local = new RegExp(re.source, re.flags.includes("g") ? re.flags : `${re.flags}g`);
    for (const m of clause.matchAll(local)) {
      const d = Math.max(0, distance(m.index, m[0].length));
      if (!best || d < best.distance) best = { dir, distance: d };
      // 距离相同：反对优先（「不划算」里同时含「划算」，宁可判它是在否定）
      else if (d === best.distance && dir === "反对") best = { dir, distance: d };
    }
  };
  collect(SUPPORT_WORDS, "支持");
  collect(OPPOSE_WORDS, "反对");
  return best ? best.dir : "";
}

// 立场方向：折中（看情况/因人而异）> 反对 > 支持 > 看情况（没判断词 = 纯叙述）
export function attitudeOf(text, object = null) {
  const body = String(text || "");
  if (MIDDLE_WORDS.test(body) || CONDITION_WORDS.test(body)) return "折中";
  const key = object || objectOf(body);
  const rule = OBJECT_RULES.find(([, name]) => name === key) || ruleOf(body);
  const clauses = body.split(/[，,。！？；;、\n]+/u).map((s) => s.trim()).filter(Boolean);
  let support = 0;
  let oppose = 0;
  let sawObject = false;
  let last = "";
  for (const clause of clauses) {
    const word = rule ? (clause.match(new RegExp(rule[0].source, "u")) || [])[0] : "";
    if (rule && !word) continue; // 没提到对象的从句不参与方向判断
    sawObject = sawObject || Boolean(word);
    const dir = nearestDirection(clause, word || "");
    if (dir === "支持") { support += 1; last = dir; }
    else if (dir === "反对") { oppose += 1; last = dir; }
  }
  // 有对象词却一次都没出现在正文里（例如只在标题出现）→ 退回整段直接找判断词
  // 认不出对象（rule 为空）时，上面已经把所有从句都过了一遍，直接用结果
  // 另一种情况：提到了对象，但没在任何含对象的分句里找到判断词（「开小店是值得的」——
  // 「开店」被写成「开小店」，对象词没命中）→ 也退回整段扫描，否则整篇会被判成「没表态」。
  if (!rule || !sawObject || (support === 0 && oppose === 0)) {
    if (OPPOSE_WORDS.test(body)) return "反对";
    if (SUPPORT_WORDS.test(body)) return "支持";
    if (!rule || !sawObject) return "看情况";
  }
  if (oppose > support) return "反对";
  if (support > oppose) return "支持";
  // 打平：「应该考研，但别人都说考研没用」这种，结论通常在最后一句，按最后表态算
  return last || "看情况";
}

// 折中营里的具体方案；没有方案词就是「和稀泥」（因人而异/没有标准答案），进观众席。
export function planSignature(text) {
  const body = String(text || "");
  for (const [re, label] of PLAN_RULES) if (re.test(body)) return label;
  return "";
}

// ===================== 工具 =====================
function clampText(text, max) {
  const body = String(text || "").replace(TAIL_JUNK, "").trim();
  if (body.length <= max) return body;
  const cut = body.slice(0, max);
  const atPunct = cut.match(/^[^，,、；]{4,}[，,]/u);
  return (atPunct ? atPunct[0] : cut).replace(TAIL_JUNK, "");
}

// 营主张（卡面那句）：不能直接用 stanceClause，因为它只看「像不像立场」，不看「是不是这营的方向」。
// 真实语料里 a2 那句 stanceClause 会挑出「能看清自己到底想干嘛」（无判断词、跟反对考研没关系）。
// 所以这里按营打分：命中对象 +4、方向一致 +6、命中方案词 +6、含条件词 +4、长度适中 +2。
const CLAUSE_SPLIT = /[，,。！？；;、\n]+/u;
const OPENER_JUNK = /^(我觉得|我认为|个人认为|说白了|说实话|讲真|其实|而且|但是|不过|所以|因为|毕竟)/u;
// 纯条件句（「如果家里条件一般」）不是主张，卡面上摆出来读者会以为话没说完
const FRAME_CLAUSE = /^(如果|除非|假如|要是|万一|虽然|即使|哪怕|一旦)/u;

function tidyClause(clause) {
  return String(clause || "")
    .replace(/^[（(【\[]?\s*(?:[一二三四五六七八九十]+|[0-9]{1,2}|[①②③④⑤⑥⑦⑧⑨⑩])\s*(?:[）)】\].、,:：:]|\s{1,2})\s*/u, "")
    .replace(OPENER_JUNK, "")
    .replace(TAIL_JUNK, "")
    .trim();
}

function objectRe(object) {
  const rule = OBJECT_RULES.find(([, name]) => name === object);
  return rule ? rule[0] : null;
}

// 卡面主张（营卡、分身卡共用）：不能直接拿「最像立场」的句子，更不能拿前缀硬拼。
// 真实事故：旧 stanceOf 里 `prefix + core`，态度判成反对就把「不必」贴到「我考研上岸了」前面，
// 于是卡面出现「不必我考研上岸了，现在在准备考公」这种病句——那不是模型写的，是我们自己拼的。
// 这里改成：只在原话里挑一句本来就带方向的分句，绝不加前缀、绝不改写。
export function claimOf(raw, { object, attitude = "看情况", kind = "support", plan = "" } = {}) {
  const body = String(raw || "");
  const key = object || objectOf(body);
  const re = objectRe(key);
  const planRe = kind === "plan" ? (PLAN_RULES.find(([, label]) => label === plan) || [])[0] : null;
  const clauses = body.split(CLAUSE_SPLIT).map(tidyClause)
    .filter((clause) => clause.length >= 5 && clause.length <= 26)
    // 省略号残句（「然后……就特别容易撞车」）当主张读不通，直接不要
    .filter((clause) => !/[.…]{2,}/u.test(clause));
  let best = null;
  clauses.forEach((clause, order) => {
    const hit = re ? (clause.match(re) || [])[0] : "";
    const dir = hit ? nearestDirection(clause, hit) : "";
    let score = 0;
    if (hit) score += 4;
    if (dir && dir === attitude) score += 6;
    if (planRe && planRe.test(clause)) score += 6;
    // 任何带具体动作的「方案句」（先工作再考 / 边干边考 / 先小规模验证）都比空泛分句更值得当卡面
    if (PLAN_RULES.some(([rule]) => rule.test(clause))) score += 3;
    if (FRAME_CLAUSE.test(clause)) score -= 3;
    if (MIDDLE_WORDS.test(clause)) score += 4;
    if (clause.length >= 8 && clause.length <= 20) score += 2;
    if (STANCE_SIGNALS.test(clause)) score += 1;
    if (!best || score > best.score) best = { clause, score, order };
  });
  if (best && best.score > 0) return best.clause;
  return "";
}

function isUsable(post) {
  if (!post || typeof post !== "object" || !post.contentId) return false;
  const summary = typeof post.summary === "string" ? post.summary.trim() : "";
  return summary.length >= MIN_SUMMARY_CHARS;
}

// 同一个 contentId 只能出现一次：营里已经算过的人，不能再算一遍「没有对立面」
function uniqueById(list) {
  const seen = new Set();
  const out = [];
  for (const item of list) {
    if (!item || seen.has(item.contentId)) continue;
    seen.add(item.contentId);
    out.push(item);
  }
  return out;
}

function analyzePost(post, order, fallbackObject, forceObject = "", { allowPlan = true, anchorGeneric = false } = {}) {
  const raw = String(post.summary || "").replace(/\r?\n+/gu, "。");
  const postTitle = String(post.title || "").trim();
  // 防止离题词劫持：当主问题本身不属于预设生活决策词表（如「为什么戴拿奥特曼人气不如迪迦」）时，
  // 绝不能因为某条回答正文顺嘴提到「出国 / 上班 / 买房」就把这条归成「出国」，造出「反对出国」阵营。
  const own = anchorGeneric
    ? (postTitle.length >= 4 ? objectOf(postTitle) : "这件事")
    : objectOf(raw);
  // 正文没提到任何对象（常见于「我觉得应该这么做」）→ 归到命题的对象上
  const object = forceObject || (own === "这件事" ? (fallbackObject || own) : own);
  return {
    order,
    contentId: String(post.contentId),
    title: String(post.title || ""),
    url: String(post.url || ""),
    authorName: String(post.authorName || ""),
    votes: Number(post.voteUpCount) || 0,
    clause: stanceClause(raw),
    // 原话整句（不改写）：观众席、共识页的证据条、主持人抛的弹药都用这个。
    // clause 是「从原话里挑一个有方向的分句当立场」，当证据显示会出现
    // 「我觉得最重要的一个考虑因素」这种半截话（真实数据里就这么难看）。
    quote: quoteOf(raw),
    object,
    attitude: attitudeOf(raw, object),
    // 非决策题（如「为什么…」「如何评价…」）不套「先上班攒底 / 边干边准备」等求职考研方案标签
    plan: allowPlan ? planSignature(raw) : "",
    raw,
  };
}

// 命题与帖主站位：帖主那篇是「被辩的那句话」，不入营，只提供命题。
function buildProposition(ownerPost) {
  // 「… - 知乎」是检索接口给标题加的后缀，不是问题本身；不清掉会读成
  // 「如果现在突然给你50万,你会辞职去干嘛? - 知乎」，贴到卡片和 prompt 里都很脏。
  const title = String(ownerPost?.title || "")
    // 「…？- 少年深夜手札的回答」：问号后面那些是检索接口拼的作者落款，不是问题本身。
    // 有问号就掐在问号处；没有问号再去掉「 - 知乎」这类后缀。
    .replace(/([？?])[\s\S]*$/u, "$1")
    .replace(/[\s\-—–|｜~]+(知乎|Zhihu)\s*$/iu, "")
    .trim()
    .replace(/[?？\s]+$/u, "");
  const raw = String(ownerPost?.summary || "").replace(/\r?\n+/gu, "。");
  // 主对象优先只看问题标题；只有无标题或标题过短时才扫正文，防止帖主正文顺嘴提到「出国/上班」劫持主题
  const object = title.length >= 4 ? objectOf(title) : objectOf(`${title} ${raw}`);
  // 命题优先用原问题标题（它就是用户看到的那个问题）；只有标题空/太长才退回兜底，
  // 否则会出现「这件事该不该这么干」这种读不出所以然的句子（用户实测截图里就是它）。
  const question = title
    ? clampText(title, 40)
    : `${object === "这件事" ? "这件事" : object}该不该这么干`;
  const attitude = ownerPost ? attitudeOf(raw, object) : "看情况";
  // 帖主说法只从原话里挑，挑不到就用它的第一句（仍然不改写、不加前缀）
  const claim = ownerPost
    ? (claimOf(raw, { object, attitude }) || stanceClause(raw) || raw)
    : "";
  return {
    object,
    question,
    ownerStance: ownerPost ? { attitude, claim: clampText(claim, HEADLINE_MAX) } : null,
  };
}

// ===================== 熔断 =====================
// 四种理由各自给一句人话；可以同时命中（例如既一边倒又是纯经历帖）。
function checkFuse({ usable, stats }) {
  const codes = [];
  const messages = [];
  const push = (code, message) => {
    codes.push(code);
    messages.push(message);
  };
  if (usable.length < MIN_USABLE_POSTS) {
    push(FUSE_CODES.TOO_FEW, `能当证据的回答只有 ${usable.length} 篇，样本太少，吵不出东西。`);
    return { codes, messages };
  }
  // 同一道题下的回答：不再按「对象词」判 topics（「辞职」算工作、「开店」算创业，会被误判成跨题）
  if (!stats.sameQuestion && (stats.topShare < MIN_TOPIC_SHARE || stats.topCount < MIN_USABLE_POSTS)) {
    push(FUSE_CODES.MIXED_TOPIC, "这几篇在聊不同的事，硬凑一桌是耍流氓。");
  }
  // 标题对不上**不再**单独熔断：真实检索一个提问，返回的常是「相近的几道题」的回答
  // （实测搜「50 万要不要辞职开店」，10 篇来自 4 个提问），但正文都在说创业这一件事。
  // 只要对象一致（上面那条已经拦了散的对象），就还是同一件事，可以吵；
  // 标题不一致只在 note 里说明，不再直接把人劝走 —— 否则真实使用里几乎每次都熔断。
  if (stats.decisive < MIN_DECISIVE) {
    push(FUSE_CODES.EXPERIENCE_ONLY, "这些回答在讲自己的经历，没人下判断，辩不起来。");
  }
  if (usable.length >= ONE_SIDED_MIN_SAMPLE && stats.directionShare >= ONE_SIDED_SHARE) {
    const pct = Math.round(stats.directionShare * 100);
    push(FUSE_CODES.ONE_SIDED, `${pct}% 的回答站在同一边，没有真反对，吵起来就是演戏。`);
  }
  return codes.length ? { codes, messages } : null;
}

// ===================== 分营 =====================
// 营的归属规则（顺序即优先级）：
//   1. 折中／没判断词 + 有具体方案 → 「具体方案派」（用户拍板：独立成派）
//   2. 支持 → 「支持X」；反对 → 「反对X」（明确站边的人，方案词不改变其方向）
//   3. 其余（纯「因人而异」）→ 观众席，不参战，但保留原话可查
function campKeyOf(item) {
  if ((item.attitude === "折中" || item.attitude === "看情况") && item.plan) return `p|${item.plan}`;
  if (item.attitude === "支持") return `s|${item.object}`;
  if (item.attitude === "反对") return `o|${item.object}`;
  return "";
}

const DECISION_MODE_HINT = /(要不要|该不该|应不应该|值不值得|值不值|有没有必要|有必要|还是|能不能|可不可以|该怎么选|怎么选|如何选|选哪个|好不好|行不行)/u;
const CAUSAL_MODE_HINT = /(为什么|为何|为啥|怎么会|凭什么|不如|差距|区别|原因|导致|为何会)/u;

export function questionModeOf(question, { object = "这件事", topic = "" } = {}) {
  if (topic && topic !== "这件事") return "decision";
  if (object && object !== "这件事") return "decision";
  const body = String(question || "").trim();
  if (DECISION_MODE_HINT.test(body)) return "decision";
  if (CAUSAL_MODE_HINT.test(body)) return "causal";
  return "evaluative";
}

function campLabelOf(bucket, speaker, { mode = "decision" } = {}) {
  if (bucket.kind === "plan") return bucket.plan;
  // 「支持X / 反对X」里的 X 优先用主问题的动词短语（「辞职去开店」）。
  // 抽不出明确动作话题时（例如「为什么戴拿奥特曼人气不如迪迦」），
  // 绝不再兜底成「觉得该干 / 觉得别干」，而是按问题类型给中性视角标签（随后由 AI 抽取替换为具体观点）。
  const topic = bucket.topic || "";
  const usable = topic && topic !== "这件事";
  if (usable) {
    if (bucket.kind === "support") return `支持${topic}`;
    if (bucket.kind === "oppose") return `反对${topic}`;
  }
  if (mode === "causal") {
    if (bucket.kind === "support") return "归因视角A";
    if (bucket.kind === "oppose") return "归因视角B";
  }
  if (mode === "evaluative") {
    if (bucket.kind === "support") return "偏肯定看法";
    if (bucket.kind === "oppose") return "偏质疑看法";
  }
  if (bucket.kind === "support") return "倾向赞成";
  if (bucket.kind === "oppose") return "倾向反对";
  return clampText(speaker?.clause || "", LABEL_MAX) || "不同视角";
}

// 从正文里挑一句**完整原话**（给成员卡和模型看，不参与起名）。
// 和 claimOf 的区别：claimOf 是「从原话里挑一个有方向的分句当立场」，
// quoteOf 只挑一句读得通的完整句子，一个字的改写都不做。
function quoteOf(raw) {
  const body = String(raw || "").replace(/\r?\n+/gu, "。").trim();
  if (!body) return "";
  const sentences = body.split(/(?<=[。！？!?])/u)
    .map((part) => part.replace(/\s+/gu, " ").trim())
    .filter((part) => part.length >= 8 && part.length <= 60)
    .filter((part) => !/[.…]{2,}/u.test(part));
  // 以「因为/所以/但是」开头的整句，摘出来当证据读者会懵（「因为两个都干过。」）：
  // 优先挑一句不靠连词起头的，实在没有再用第一句。
  const standalone = sentences.find((part) => !/^(因为|所以|但是|不过|而且|然后|其实|可是|虽然|如果|因此|另外|还有|后来|同时|于是|总之|至于|比如|然而|并且|就是|这|那)/u.test(part));
  if (standalone) return standalone;
  if (sentences.length) return sentences[0];
  return clampText(body, 40);
}

function buildCamps(items, { maxCamps = MAX_CAMPS, topic = "", mode = "decision", anchorGeneric = false } = {}) {
  const buckets = new Map();
  const sidelines = [];
  for (const item of items) {
    const key = campKeyOf(item);
    if (!key) {
      sidelines.push({ ...item, reason: item.attitude === "折中" ? "和稀泥" : "没表态" });
      continue;
    }
    if (!buckets.has(key)) {
      const kind = key.startsWith("p|") ? "plan" : key.startsWith("s|") ? "support" : "oppose";
      buckets.set(key, {
        key,
        kind,
        plan: kind === "plan" ? key.slice(2) : "",
        object: anchorGeneric ? "这件事" : item.object,
        // 主问题不在预设决策词表时，禁止回退到单篇正文撞出来的 item.object（防止冒出「反对出国」）
        topic: topic || (anchorGeneric ? "" : item.object),
        attitude: item.attitude,
        members: [],
      });
    }
    buckets.get(key).members.push(item);
  }

  // 排序：人多优先，同人数看总赞；方案营最多 2 个，超出的进观众席（不硬凑第 4 派）
  const ordered = [...buckets.values()].sort((a, b) => {
    if (b.members.length !== a.members.length) return b.members.length - a.members.length;
    return b.members.reduce((s, m) => s + m.votes, 0) - a.members.reduce((s, m) => s + m.votes, 0);
  });
  const picked = [];
  let planCount = 0;
  for (const bucket of ordered) {
    if (picked.length >= maxCamps) {
      const target = picked.find((camp) => camp.kind === bucket.kind && camp.object === bucket.object);
      if (target) target.members.push(...bucket.members);
      else sidelines.push(...bucket.members.map((m) => ({ ...m, reason: "营数已满" })));
      continue;
    }
    if (bucket.kind === "plan" && planCount >= MAX_PLAN_CAMPS) {
      sidelines.push(...bucket.members.map((m) => ({ ...m, reason: "方案太多，只留两派" })));
      continue;
    }
    if (bucket.kind === "plan") planCount += 1;
    picked.push(bucket);
  }

  const usedLabels = new Set();
  const camps = picked.map((bucket, index) => {
    const members = [...bucket.members].sort((a, b) => b.votes - a.votes || a.order - b.order);
    const speaker = members[0];
    // ===== 阵营观点只允许两个来源 =====
    //   ① 大模型归纳（refineCamps 会覆盖 label/headline，那才是「正面回答主问题」的那句）
    //   ② 规则给出的「支持X / 反对X / 先小规模试试（方案名）」
    // **绝不再从原帖正文里切分句当观点**：真实语料上切出来的是
    //   「万看起来是一个很庞大的数字」「你已经斩获了不小的成绩」「第一章的时候没做任务」
    // 这类既不回答主问题、也不成句的碎片（用户反复点名要清掉）。
    // claimOf 只保留给「AI 帖主引用自己原话」用，不进阵营名。
    const quote = String(speaker.quote || speaker.clause || "").trim();
    const rawLabel = bucket.kind === "plan" ? bucket.plan : campLabelOf(bucket, speaker, { mode });
    let label = clampText(rawLabel, LABEL_MAX) || "不同视角";
    // 禁止输出「支持这件事 / 反对这件事」这种空泛词；结构化视角标签（归因视角A / 偏肯定看法 / 倾向赞成 / 支持考研 / 方案名）直接放行
    if (/^(支持|反对)这件事$/u.test(label) || label === "没站队") {
      members.forEach((member) => sidelines.push({ ...member, reason: "没有明确主张" }));
      return null;
    }
    // 两个营撞标签时加「派」再撞就加序号，保证 N 张营卡读起来能区分
    if (usedLabels.has(label)) label = `${label}派`.slice(0, LABEL_MAX);
    let suffix = 2;
    while (usedLabels.has(label)) label = `${label.slice(0, LABEL_MAX - 1)}${suffix++}`;
    usedLabels.add(label);
    return {
      campId: `c${index + 1}`,
      label,
      // 卡面主张 = 标签本身（等大模型归纳回来再被替换）。三处（卡面 / 顶部轴条 / 抽屉）
      // 永远同一个字符串，不会再出现「顶部一套词、下面另一套词」。
      headline: label,
      // 这一派发言人自己的原话（整句、未改写）：只当证据展示，不当观点用。
      quote: clampText(quote, HEADLINE_MAX * 3),
      attitude: bucket.attitude,
      kind: bucket.kind,
      object: bucket.object,
      size: members.length,
      solo: members.length === 1,
      weight: 0, // 由调用方按参与人数回填（这里不知道分母）
      speakerId: speaker.contentId,
      memberIds: members.map((m) => m.contentId),
      // 阵营成员卡：给前端做「点开这一派还有谁」的抽屉，也当主持人的新弹药来源
      members: members.map((m) => ({
        contentId: m.contentId,
        // 成员卡上写的是「原话」——就必须是正文里完整的一句话，不能再拿 claimOf 切出来的
        // 半截当原话（实测会写出「你已经斩获了不小的成绩」这种既不是立场也不成句的东西）。
        text: quoteOf(m.raw),
        authorName: m.authorName,
        title: m.title,
        url: m.url,
        votes: m.votes,
      })),
    };
  });
  // 上面可能因为「没有明确主张」把整派退掉（返回 null），这里过滤掉并重排 campId
  return {
    camps: camps.filter(Boolean).map((camp, index) => ({ ...camp, campId: `c${index + 1}` })),
    sidelines,
  };
}

// 从主张里压一个 ≤7 字的标签：优先取一个长度 3–7 的完整分句（「应该先考研」「别急着考研」），
// 取不到才硬截。这样标签和主张读起来是同一句话，不会出现「顶部一套词、卡片另一套词」。
// 标签必须是一句「有立场的话」，不能是名词短语。
// 实测（GTA6 细节帖）：「核心玩法从前作」「这算不算另一种」这种描述被当成了阵营标签，
// 于是硬造出两派对轰 —— 用户原话：依旧莫名其妙的观点。
const CLAIM_MARKERS = /(应该|该|别|不要|不必|没必要|值得|支持|反对|不能|就得|必须|一定要|不如|才算|不如说|还差|够不|配不|真的|根本不|压根|建议|推荐|最好|可以|不妨)/u;

function isClaimLike(text) {
  const body = String(text || "").trim();
  if (body.length < 3) return false;
  if (/^这算不算|算不算|是不是|有没有|该不该/u.test(body)) return false; // 提问不是主张
  return CLAIM_MARKERS.test(body);
}

// 从问题标题里取一个「动词短语」当话题：「要不要辞职去开店」→「辞职去开店」。
// 用它拼「支持X / 反对X」比抽象对象名（创业）更像人话，也避免「支持创业」这种要读者二次翻译的标签。
function topicPhrase(title, object) {
  const body = String(title || "").replace(/[？?！!。，,、；;：:]+$/u, "").trim();
  if (!body) return object;
  // 「A 还是 B」这种二选一：话题必须取 **A**。
  // 取 B 会把「支持考研」那一派标成「支持直接工作」——正好说反（真实语料里必踩）。
  // 「30岁有50万存款，该辞职创业还是继续打工」→ 取「辞职创业」。
  const either = body.match(/^(.*?)还是(.+)$/u);
  if (either) {
    const left = either[1].split(/[，,、]/u).pop() || "";
    const cleanedLeft = left
      .replace(/^(那|那么|该|要|应该|到底|究竟)/u, "")
      .replace(/[的了吧呀啊呢]+$/u, "")
      .trim();
    if (cleanedLeft.length >= 2 && cleanedLeft.length <= 6) return cleanedLeft;
  }
  const matched = body.match(/(?:要不要|该不该|应不应该|是不是|能不能|值不值得)(.+)$/u);
  const tail = matched ? matched[1] : "";
  const cleaned = tail.replace(/^(去|该|要|还|就)/u, "").replace(/[的了吧呀啊呢]+$/u, "").trim();
  if (cleaned.length >= 2 && cleaned.length <= 6) return cleaned;
  // 抽不出动词短语就返回空：让标签退回「觉得该干 / 觉得别干」，
  // 而不是端出「反对工作 / 支持创业」这种跟主问题对不上的名词（真实截图里出过）。
  return "";
}

function claimLabel(claim, max = LABEL_MAX) {
  const body = String(claim || "").replace(TAIL_JUNK, "").trim();
  if (!body) return "";
  const clauses = body.split(/[，,、；;。！？]/u)
    .map((part) => part.replace(TAIL_JUNK, "").trim())
    .filter(Boolean)
    // 「核心玩法从前作」「然后……就特别」这类半截话、省略号残句不能当标签
    .filter((part) => !/[.…]{2,}/u.test(part))
    .filter((part) => !/(特别|然后|而且|还有|就是|可能|或者|所以|因为|但是|不过|而是)$/u.test(part))
    // 「位置空着就是在」这种以虚词收尾的半截话不能当标签（用户实测：顶部写成半句，读不懂）
    .filter((part) => !/[在是就的了和跟把被让对从给只也都太很更又而]$/u.test(part));
  // 优先带判断词的分句：标签得像一句主张，不是一句描述
  const judged = clauses.filter((part) => STANCE_SIGNALS.test(part));
  const fit = judged.find((part) => part.length >= 3 && part.length <= max)
    || clauses.find((part) => part.length >= 3 && part.length <= max);
  if (fit) return fit;
  const near = judged.find((part) => part.length <= max + 3)
    || clauses.find((part) => part.length <= max + 3);
  // 一个合格分句都没有（全是省略号残句/虚词尾巴）→ 返回空，让调用方退回「支持X / 反对X」
  if (!near && clauses.length === 0) return "";
  const result = near ? clampText(near, max) : clampText(clauses[0] || "", max);
  // 硬截之后仍可能停在虚词上（「位置空着就是在」），把尾巴一起削掉
  const trimmed = String(result).replace(/[在是就的了和跟把被让对从给只也都太很更又而]+$/u, "");
  return trimmed.length >= 3 ? trimmed : result;
}

// 顶部轴条只拼标签：和卡片上写的一模一样，不做二次提炼（就是用户说的「顶部一套词、下面另一套」）。
function buildAxis(object, camps) {
  const ordered = [...camps].sort((a, b) => b.memberIds.length - a.memberIds.length);
  if (ordered.length < 2) return "";
  const [first, second] = ordered;
  // 标签本身已经是「支持X / 反对X」这种人话了，前面再挂一个抽象对象名（创业）就是重复，
  // 直接拼两个标签：支持辞职去开店 vs 小规模试试。
  const line = `${first.label} vs ${second.label}`;
  if (line.length <= AXIS_MAX) return line;
  return `${object}：${first.label}`.slice(0, AXIS_MAX);
}

// ===================== 主入口 =====================
// planStance({ posts, sourceContentId, maxCamps }) → 立场方案
//   ok=true ：camps 有 2~4 个营，可直接开打
//   ok=false：fuse.codes 说明为什么吵不起来（UI 走散场卡）
// 判断型问题的特征：要不要 / 该不该 / 还是 / 值不值 / 有必要 / …吗。
// 「你都干过什么龌龊的事情？」这种讲故事的问题，评论区没有「该不该」，硬开辩只会造出
// 「反对考研」这种和主问题毫无关系的阵营（用户实测截图就是这个）。
const JUDGMENT_QUESTION = /(要不要|该不该|应不应该|是不是|能不能|可不可以|值不值得|值不值|有必要|有没有必要|还是|对吗|对不对|好不好|行不行|怎么办|怎么选|如何选|选哪个|哪个好|怎么看|如何看)/u;
// 「讲故事」的问题：干过什么 / 做过什么 / 是什么 / 有哪些 …
// 这类评论区在分享经历，没有「该不该」，硬开辩就会造出「反对考研」这种和主题无关的阵营。
const STORY_QUESTION = /(干过|做过|经历过|遇到过|碰到过|是什么|什么事|有哪些|什么样的|分享|故事|体验|感受)/u;
export function isJudgmentQuestion(question) {
  const body = String(question || "").trim();
  // 没标题（或标题太短）就别乱熔断
  if (body.length < 4) return true;
  if (JUDGMENT_QUESTION.test(body)) return true;
  if (/吗[？?]?$/u.test(body)) return true;
  // 明确是讲故事的问题 → 不是判断型
  if (STORY_QUESTION.test(body)) return false;
  // 其它问题默认当**可辩**：宁可开辩，也不要因为一句话没识别出来就熔断
  return true;
}

export function planStance({ posts, sourceContentId, maxCamps = MAX_CAMPS } = {}) {
  const list = Array.isArray(posts) ? posts.filter((post) => post && typeof post === "object" && post.contentId) : [];
  const ownerPost = list.find((post) => post.contentId === sourceContentId) || null;
  const proposition = buildProposition(ownerPost || list[0] || null);
  const others = list.filter((post) => !ownerPost || post.contentId !== ownerPost.contentId);
  // 同一道题下的回答，对象统一用命题对象（否则「辞职」算工作、「开店」算创业，
  // 同一场辩论会被劈成两堆、还会误判成 mixed_topic —— 用户实测就是这么被熔断的）
  const usableRaw = others.filter(isUsable);
  const titleKeys = new Map();
  for (const post of usableRaw) {
    const key = String(post.title || "").replace(/[\s？?！!。，,、；;：:（）()【】\[\]《》"]+/gu, "");
    if (!key) continue;
    titleKeys.set(key, (titleKeys.get(key) || 0) + 1);
  }
  const titleTotal = [...titleKeys.values()].reduce((sum, n) => sum + n, 0);
  const sameQuestion = titleTotal > 0 && (Math.max(...titleKeys.values()) / titleTotal) >= 0.7;
  const topic = topicPhrase(proposition.question, proposition.object);
  proposition.topic = topic;
  const questionMode = questionModeOf(proposition.question, { object: proposition.object, topic });
  proposition.mode = questionMode;
  const anchorGeneric = proposition.object === "这件事";
  // 只有确认「这就是同一道题」时，才把帖主那边的对象词当成缺省值。
  // 以前这个 fallback 是无条件套的：帖主正文里出现「创业」，于是「你都干过什么龌龊的事情」
  // 底下 8 篇讲故事的回答全被归成「创业」，界面上冒出「支持创业 / 反对创业 / 反对考研」。
  const fallbackObject = sameQuestion ? proposition.object : "";
  const usable = usableRaw.map((post, index) => analyzePost(post, index, fallbackObject, fallbackObject, {
    allowPlan: questionMode === "decision",
    anchorGeneric,
  }));

  const topics = new Map();
  for (const item of usable) topics.set(item.object, (topics.get(item.object) || 0) + 1);
  const sortedTopics = [...topics.entries()].sort((a, b) => b[1] - a[1]);
  const topCount = sortedTopics[0]?.[1] || 0;
  const support = usable.filter((item) => item.attitude === "支持").length;
  const oppose = usable.filter((item) => item.attitude === "反对").length;
  // 跨问题拼桌：这几篇其实不是同一个问题下的回答（案例：「50 万」搜出来的 4 篇分别来自
  // 4 个不同问题）。以前只看「对象是不是同一个」，全是「创业」就放行了，于是跨服聊天。
  // 标题统计已经在上面算过（sameQuestion），这里复用，避免同一个量算两遍。
  const titles = titleKeys;
  const sortedTitles = [...titles.entries()].sort((a, b) => b[1] - a[1]);
  const stats = {
    total: list.length,
    others: others.length,
    usable: usable.length,
    decisive: usable.filter((item) => item.attitude !== "看情况").length,
    topObject: sortedTopics[0]?.[0] || proposition.object,
    topCount,
    topShare: usable.length ? topCount / usable.length : 0,
    directionShare: usable.length ? Math.max(support, oppose) / usable.length : 0,
    topics: sortedTopics.map(([object, count]) => ({ object, count })),
    topTitle: sortedTitles[0]?.[0] || "",
    titleShare: titleTotal ? (sortedTitles[0]?.[1] || 0) / titleTotal : 1,
    titleCount: titles.size,
    sameQuestion,
  };

  // 讲故事的题（没有「该不该」）：评论区在分享经历，不是辩论。
  // 直接按「干货局」熔断，绝不硬造阵营（用户实测：这种题被造出了「反对考研」）。
  if (!isJudgmentQuestion(proposition.question)) {
    return {
      ok: false,
      object: "这件事",
      proposition,
      axis: "",
      camps: [],
      sidelines: uniqueById(usable.map((item) => ({ ...item, reason: "这题在讲经历" }))),
      fuse: {
        codes: [FUSE_CODE_FOR_STORY],
        messages: [`这题问的是「${String(proposition.question).slice(0, 18)}」，评论区都在讲自己的经历，没有「该不该」可辩。`],
      },
      stats,
    };
  }

  const fuse = checkFuse({ usable, stats });
  if (fuse) {
    return {
      ok: false,
      object: proposition.object,
      proposition,
      axis: "",
      camps: [],
      sidelines: uniqueById(usable.map((item) => ({ ...item, reason: "整场熔断" }))),
      fuse,
      stats,
    };
  }

  const limit = Math.min(Math.max(Number(maxCamps) || MAX_CAMPS, 2), MAX_CAMPS);
  const { camps, sidelines } = buildCamps(usable, { maxCamps: limit, topic, mode: questionMode, anchorGeneric });
  if (camps.length < 2) {
    // 只剩一边（或全进观众席）：按一边倒处理，不为了凑两派硬拆。
    // 这种情况的真实原因值得说清楚——「大家其实是一个意思」比「数据不足」有信息量。
    const kept = camps[0] ? camps[0].memberIds : [];
    // 只凑出一派时两种可能，别混为一谈：
    //   ① 大家真的一边倒（方向占比高）→ one_sided「一致通过」
    //   ② 根本没人下判断（方向占比低）→ experience_only「干货局」
    // 以前一律报 one_sided，于是界面上出现「一致通过 · 毫无悬念」配一条 20% 的共识度条。
    const oneSided = Boolean(camps[0]) && (stats.directionShare >= 0.6 || stats.decisive >= 0.7 * Math.max(1, stats.usable));
    const message = camps[0] && oneSided
      ? `这几篇基本是一个意思：${camps[0].headline}。找不出对立面，这场吵不起来。`
      : "这几篇都在讲经历或者打太极，没有一个明确表态，吵不起来。";
    return {
      ok: false,
      object: proposition.object,
      proposition,
      axis: "",
      camps,
      sidelines: uniqueById([...sidelines, ...usable.filter((item) => !kept.includes(item.contentId))
        .map((item) => ({ ...item, reason: "没有对立面" }))]),
      fuse: { codes: [oneSided ? FUSE_CODES.ONE_SIDED : FUSE_CODES.EXPERIENCE_ONLY], messages: [message] },
      stats,
    };
  }

  for (const camp of camps) camp.weight = Number((camp.memberIds.length / stats.usable).toFixed(2));

  // 三打一不算混战：两派、且人多那派占到 75% 以上、且至少 4 个人 → 不开打。
  // 用户拍板：三个人支持一个人反对，那不是辩论，是围观。（2:2 / 2:1:1 这种势均照打）
  const sizes = camps.map((camp) => camp.memberIds.length);
  const memberTotal = sizes.reduce((sum, n) => sum + n, 0);
  const maxShare = memberTotal ? Math.max(...sizes) / memberTotal : 0;
  if (camps.length === 2 && memberTotal >= LOPSIDED_MIN_MEMBERS && maxShare >= LOPSIDED_SHARE) {
    const big = camps[sizes.indexOf(Math.max(...sizes))];
    const small = camps.find((camp) => camp !== big);
    return {
      ok: false,
      object: proposition.object,
      proposition,
      axis: "",
      camps,
      sidelines: uniqueById([...sidelines, ...small.memberIds.map((id) => {
        const item = usable.find((u) => u.contentId === id);
        return item ? { ...item, reason: "只剩一个反对的" } : null;
      }).filter(Boolean)]),
      fuse: {
        codes: [FUSE_CODES.LOPSIDED],
        messages: [`${big.memberIds.length} 个人是一个声音，对面只剩 ${small ? small.memberIds.length : 0} 个，这不是混战，是围观。`],
      },
      stats,
    };
  }

  return {
    ok: true,
    object: proposition.object,
    proposition,
    axis: buildAxis(proposition.object, camps),
    camps,
    sidelines,
    fuse: null,
    // 标题没对齐但对象一致：照打，但把「这是几道相近的题」说清楚，不装作完全同一题。
    note: stats.titleCount >= 2 && stats.titleShare < 0.7
      ? `这几篇来自 ${stats.titleCount} 个相近的提问，都落在「${proposition.object}」这件事上，按同一场辩。`
      : "",
    stats,
  };
}

export default planStance;
