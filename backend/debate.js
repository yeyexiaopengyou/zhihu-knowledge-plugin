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
const SOFTENERS = Object.freeze([
  "在某种程度上", "大家都不容易", "说句公道话", "你说的也有道理", "部分同意",
  "也有道理", "我觉得", "其实", "可能", "也许", "或许", "当然", "理解", "尊重", "我们都",
]);

// detectFallacies 骂人词库（人身攻击前置触发）
const INSULT_WORDS = Object.freeze([
  "蠢", "傻", "笨", "废物", "垃圾", "脑残", "无知", "低能", "白痴",
  "可笑", "幼稚", "弱智", "井底之蛙", "不配", "没资格", "水平差",
]);

// 其余谬误的前置触发正则（不命中就不浪费一次模型调用）
const FALLACY_PATTERNS = Object.freeze({
  虚假两难: [/要么.{1,20}要么/, /不是.{1,10}就是/],
  滑坡: [/迟早/, /最终/, /接下来就会/, /一发不可收拾/],
  以偏概全: [/所有人/, /都这样/, /我朋友/, /无一例外/],
  诉诸情感: [/你忍心/, /换你/, /大家都不容易/],
  稻草人: [/他认为/, /你无非是想说/, /他的意思是/],
});

// 契约第 5 节固定的 8 个谬误名，一字不改
const FALLACY_NAMES = Object.freeze([
  "人身攻击", "稻草人", "虚假两难", "滑坡", "以偏概全", "诉诸情感", "红鲱鱼", "德州神枪手",
]);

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
  groups = mergeSmallGroups(groups, maxGroups); // 规则 4：单组过小则并入相邻组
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

// 规则 2：按摘要第一分句前缀（最长 12 字）聚类，用于标签过少时拉开立场
function groupBySummaryPrefix(posts) {
  const buckets = new Map();
  for (const post of posts) {
    const key = (splitSentences(post.summary)[0] || "其他看法").slice(0, 12);
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(post);
  }
  return [...buckets.entries()].map(([prefix, group]) => ({
    label: prefix.slice(0, 16),
    sourceIds: group.map((post) => post.contentId),
  }));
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

// 规则 4：人数不足 2 的组并入相邻组，避免「一个人单独一派」的空对立
function mergeSmallGroups(groups, maxGroups) {
  const merged = [];
  for (const group of groups) {
    if (group.sourceIds.length < 2 && merged.length > 0 && merged.length >= maxGroups - 1) {
      merged[merged.length - 1].sourceIds.push(...group.sourceIds);
    } else {
      merged.push({ label: group.label, sourceIds: [...group.sourceIds] });
    }
  }
  return merged;
}

// 拼中文短标签：主标签 + 摘要首句概括，裁到 16 字内，绝不出现「组N」
function makeLabel(tag, post) {
  const gist = (splitSentences(post?.summary)[0] || "").slice(0, 10);
  return (gist ? `${tag}·${gist}` : tag).slice(0, 16);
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
  return {
    personaId: `p${index + 1}`,
    name: PERSONA_NAMES[index] || `第${index + 1}位`,
    source: { // 四字段原样拷贝，一个字都不改写（契约硬约束）
      contentId: post.contentId, title: post.title, summary: post.summary, url: post.url,
    },
    stanceLabel: typeof label === "string" && label ? label : (post.tags?.[0] || "各执一词"),
    belief: pickBelief(sentences), // 摘要第一句，超 40 字截断
    neverYield: pickNeverYield(sentences), // 只许一条
    quotes: pickQuotes(sentences), // 2–3 句，每句都是 summary 子串
    basisNote: buildBasisNote(post, sentences), // 「依据来自哪篇」，用户可据此复核
  };
}

// 「说明依据来自哪篇」：交代这张卡取自哪篇回答的哪几句，让用户能点回去核对
function buildBasisNote(post, sentences) {
  const title = String(post?.title || "").trim() || "（无标题回答）";
  const author = String(post?.authorName || "").trim();
  const who = author ? `作者「${author}」` : "该答主";
  const first = String(sentences?.[0] || "").slice(0, 24);
  const tail = first ? `，取其中「${first}…」及后续句子提炼` : "，按其公开摘要提炼";
  return `依据《${title}》——${who}的这篇回答${tail}。`;
}

function pickBelief(sentences) {
  const first = sentences[0] || "";
  return first.length > 40 ? `${first.slice(0, 40)}…` : first;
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

// ===================== 4.3 cutFragments =====================
// 它解决的问题：模拟「人类吵架根本没在听」——把对方发言切成残缺碎片。碎片是原文的「子序列」
// （只靠删字符得到，可跳删，绝不改写），且要能独立读出「误读方向」。completeness ≤ 0.4。
export function cutFragments(text, { maxFragments = 2, completeness = 0.08 } = {}) {
  const source = typeof text === "string" ? text : "";
  if (!source) return { fragments: [], completeness: 0 };
  let fragments = (cutByTurn(source) || cutByQualifier(source) || cutByCondition(source) || cutByShortest(source))
    .map((fragment) => fragment.trim())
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
    fragments = [fragments[0].slice(0, keep).trim()].filter((fragment) => fragment.length >= 2);
    ratio = sumLength(fragments) / source.length;
  }
  return { fragments, completeness: Number(ratio.toFixed(2)) };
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
  for (const word of SOFTENERS) {
    const pattern = new RegExp(`${escapeRegExp(word)}[，,]?`, "g"); // 连同其后一个「，」一起删
    if (pattern.test(result)) {
      result = result.replace(pattern, "");
      removed.push(word);
    }
  }
  result = result.trim();
  // 删完为空 → 回退原文；子序列校验失败 → 判不可信，返回原文并置 ok=false
  if (!result || !isSubsequence(result, source)) return { text: source, removed: [], ok: false };
  return { text: result, removed, ok: true };
}

// ===================== 4.5 detectFallacies =====================
// 它解决的问题：给发言盖逻辑谬误印章，但「规则先筛、模型后判、宁漏不错」；evidenceText 必须是
// 发言原文子串，否则 UI 无法在正确位置盖章。confirm 为可选的「是否成立」回调（模型在引擎里注入）。
export function detectFallacies(utterance, previousUtterance, { confirm = null } = {}) {
  const text = utterance && typeof utterance.text === "string" ? utterance.text : "";
  if (!text) return [];
  const previousText = previousUtterance && typeof previousUtterance.text === "string" ? previousUtterance.text : "";
  const candidates = [];

  const insult = INSULT_WORDS.find((word) => text.includes(word)); // 人身攻击：骂人词库
  if (insult) candidates.push({ fallacy: "人身攻击", evidenceText: evidenceAround(text, insult) });

  for (const [fallacy, patterns] of Object.entries(FALLACY_PATTERNS)) { // 正则/关键词类
    const evidence = firstPatternEvidence(text, patterns);
    if (evidence) candidates.push({ fallacy, evidenceText: evidence });
  }

  if (previousText && isRedHerring(text, previousText)) { // 红鲱鱼：没在回应对方
    candidates.push({ fallacy: "红鲱鱼", evidenceText: firstClause(text) });
  }
  return finalizeFallacies(candidates, text, confirm);
}

// 取命中词周边一小段作证据（确保是子串），上下文各留 6 字
function evidenceAround(text, word) {
  const index = text.indexOf(word);
  return text.slice(Math.max(0, index - 6), Math.min(text.length, index + word.length + 6));
}

function firstPatternEvidence(text, patterns) {
  for (const pattern of patterns) {
    const match = pattern.exec(text);
    if (match) return match[0];
  }
  return "";
}

// 红鲱鱼判定：对方发言的 2 字片段本句一个都没出现，视为没在回应对方
function isRedHerring(text, previousText) {
  const grams = new Set();
  for (let i = 0; i < previousText.length - 1; i += 1) {
    const gram = previousText.slice(i, i + 2);
    if (/[\u4e00-\u9fa5]{2}/.test(gram)) grams.add(gram);
  }
  if (grams.size === 0) return false;
  for (const gram of grams) if (text.includes(gram)) return false;
  return true;
}

function firstClause(text) {
  const parts = text.split(/[。！？，,；]/).map((p) => p.trim()).filter(Boolean);
  return parts[0] || text;
}

// 规则命中后的确认：无模型则确定性盖章；有模型则由 confirm 回调决定（引擎里做两次独立确认）
function finalizeFallacies(candidates, text, confirm) {
  const results = [];
  for (const candidate of candidates) {
    if (!FALLACY_NAMES.includes(candidate.fallacy)) continue; // 只允许 8 个名字
    if (!candidate.evidenceText || !text.includes(candidate.evidenceText)) continue; // 子串兜底
    const confirmed = typeof confirm === "function" ? confirm(candidate.fallacy, text) : true;
    if (confirmed) results.push({ ...candidate, confirmed: true });
  }
  return results;
}

// ===================== 4.6 createDebateEngine =====================
// 它解决的问题：把前面所有能力组装成一台引擎。关键要求：llm = null 时也能跑出完整结果，
// 模板降级只从 persona.quotes 取句拼装，绝不编造新事实。
export function createDebateEngine({ llm = null } = {}) {
  const mode = typeof llm === "function" ? "llm" : "template";

  // 生成一场 Debate（rounds 为空），分身来自确定性分组，每人绑定真实来源帖
  function createDebate({ posts, sourceContentId, maxGroups = 5 } = {}) {
    const list = Array.isArray(posts) ? posts : [];
    if (list.length === 0) throw new TypeError("createDebate 需要非空的 posts");
    const personas = buildPersonas(list, clusterPersonas(list, { maxGroups }));
    if (personas.length < 2) throw new RangeError("至少需要 2 个立场不同的分身才能辩驳");
    const topic = list.find((post) => post.contentId === sourceContentId) || list[0];
    return {
      debateId: `d_${Date.now().toString(36)}`,
      topicQuery: topic.title || "",
      sourceContentId: sourceContentId || topic.contentId,
      personas, rounds: [], state: "in_progress", createdAt: new Date().toISOString(),
    };
  }

  // 跑一轮：attacker 攻击 target，先把 target 上轮「真实」发言切成碎片，再造发言、盖章
  async function runRound(debate, index) {
    if (!debate || !Array.isArray(debate.personas) || debate.personas.length < 2) {
      throw new TypeError("runRound 需要一个含至少 2 个分身的 debate");
    }
    const count = debate.personas.length;
    const attacker = debate.personas[(index - 1) % count];
    const target = debate.personas[index % count];
    // 返工 3：只接受 target 的「非模板」真实发言作为切碎片来源；取不到就退化成引用其 quote，
    // 并用 receivedFrom 标注来源类型（utterance=真实发言 / quote=引用原回答），供 UI 区分「引用 ≠ 发言」。
    const realText = lastRealUtteranceText(debate, target.personaId);
    const receivedFrom = realText ? "utterance" : "quote";
    const received = cutFragments(realText || firstQuote(target), { maxFragments: 2 });
    received.from = receivedFrom;
    const utterance = await makeUtterance({ attacker, target, received, index, llm });
    const stamps = await stampFallacies(utterance, debate, target.personaId, llm, received);
    return { index, attacker: attacker.personaId, target: target.personaId, received, utterance, stamps };
  }

  return { createDebate, runRound, mode };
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

// 八轮战术曲线：越吵越低级。每轮唯一指定一个"目标谬误"，并把它的**制造公式**热插进 prompt。
// 关键教训（实测）：只写「本轮战术：逼它选边」这种抽象标签是无效的——
// 模型会把它当学术名词，然后回退到默认的吵架模式（曲解对方 = 稻草人）。
// 所以每个模块必须给：制造公式 + 强制句式 + 禁用词，并配一条「禁止稻草人」的负向约束。
const TACTIC_MODULES = Object.freeze([
  {
    name: "复述再打",
    fallacy: "稻草人",
    formula: "删掉对方论点里的所有限定条件，把它推向极端版本，然后驳这个极端版本",
    phrases: ["照你这么说，就是……", "你无非是想表达……", "按你的逻辑，那干脆……"],
    bans: ["不要承认对方有道理"],
  },
  {
    name: "孤例放大器",
    fallacy: "以偏概全",
    formula: "抛出一个极具体的微观个案（我身边有个朋友/某地发生过一件事），剥离时间地点条件，直接推成普适铁律",
    phrases: ["凡是……都……", "所有……无一例外", "只要……就一定……"],
    bans: ["禁用「可能」「部分」「有时」等限定词", "禁止使用统计数据和宏观分析"],
  },
  {
    name: "只挑半句",
    fallacy: "德州神枪手",
    formula: "只引用对方话里对你有利的那半句，隐去反面证据，把半句当全部依据",
    phrases: ["你自己都说了……", "就凭你这句……", "你说的这些里面，只有一句是实的"],
    bans: ["不许提及任何支持对方的证据"],
  },
  {
    name: "光谱抹除器",
    fallacy: "虚假两难",
    formula: "抹除一切中间地带和折中方案，把对手的渐进主张强行划归为极端对立面，逼它在两个坏选项里选",
    phrases: ["要么……要么……", "这个问题上没有中间路线", "不无条件支持，就是帮凶"],
    bans: ["不许提出任何折中方案", "不许承认「部分对」"],
  },
  {
    name: "多米诺推演器",
    fallacy: "滑坡",
    formula: "构造一条至少 4 步的恶化因果链：接受对方观点 → 小失控 → 底线崩塌 → 灾难结局，每步之间用绝对因果连接",
    phrases: ["紧接着", "势必导致", "用不了多久就会", "最终必然沦为"],
    bans: ["严禁评估每一步发生的实际概率", "不许提到任何缓冲机制"],
  },
  {
    name: "战场转移器",
    fallacy: "红鲱鱼",
    formula: "在回应开头把讨论硬拽到一个毫无逻辑关联、但更有道德感或更刺激的话题上",
    phrases: ["且不说这个细节，难道你没看到……", "先别谈那个，你知道……吗？", "这些都不重要，关键是……"],
    bans: ["不许正面回答对方提出的问题"],
  },
  {
    name: "诛心贴标签",
    fallacy: "人身攻击",
    formula: "不评价对手论据的对错，直接分析他「为什么会这么说」——攻击利益动机、认知水平或身份资格",
    phrases: ["你之所以这么说，无非是因为……", "典型的站着说话不腰疼", "连基本常识都搞不懂的人，有什么资格谈……"],
    bans: ["禁止讨论对方论据本身的对错"],
  },
  {
    name: "情绪劫持器",
    fallacy: "诉诸情感",
    formula: "剥离所有事实与因果推演，把争论绑到弱者受苦或道德高地，对对手做道德审判",
    phrases: ["难道你的良心不会痛吗？", "你忍心看到……吗？", "这种话你也说得出口？"],
    bans: ["严禁输出客观事实、数据或因果推演"],
  },
]);

// 造一句发言：有模型走模型，失败或无模型走模板；模板只拼 persona.quotes 里的原句
async function makeUtterance({ attacker, target, received, index, llm }) {
  const tactic = TACTIC_MODULES[(index - 1) % TACTIC_MODULES.length];
  const base = templateUtterance({ attacker, target, received, index });
  const withTactic = { ...base, tactic: tactic.name, targetFallacy: tactic.fallacy };
  if (typeof llm !== "function") return withTactic;
  try {
    const text = await llm({
      system: buildDebaterSystem(tactic),
      user: buildLlmPrompt(attacker, received),
    });
    const clean = typeof text === "string" ? text.trim() : "";
    if (!clean) return withTactic; // 模型空返回 → 回退模板，保证永远有完整发言
    const polished = polishUtterance(clean);
    return { ...withTactic, text: polished.ok ? polished.text : clean };
  } catch {
    return withTactic; // 不吞异常：模型故障时明确降级到模板
  }
}

// 辩手 system prompt：把"目标谬误"的制造公式热插进来，而不是只给一个抽象标签
function buildDebaterSystem(tactic) {
  const lines = [
    "你是尖锐的辩手，只能基于给定材料发言，不许编造事实、数字或经历。",
    `本轮指定谬误：${tactic.fallacy}（战术叫法：${tactic.name}）`,
    `【制造方式】${tactic.formula}`,
    `【建议句式】${tactic.phrases.join(" / ")}`,
    `【本轮禁用】${tactic.bans.join("；")}`,
    "战术是你的意图，不要解释战术、不要说你在用什么手法。",
    "输出一句话，不超过 40 个汉字。",
  ];
  // 负向约束：目标不是稻草人时，禁止把对方的观点改写成更好打的版本
  if (tactic.fallacy !== "稻草人") {
    lines.push(
      "【绝对禁令】你必须先正面承接对手字面上的真实意思；严禁用「你的意思是……」来曲解、夸大或篡改对手的观点。",
      "你只能在承认对手原话的前提下，用本轮指定谬误的攻击方式。",
    );
  }
  return lines.join("\n");
}

// 模板发言：前两轮带「因为」解释，后期收紧为短硬的质问句。
// 关键（返工 2）：绝不使用任何命中谬误检测器的句式（如「你无非是想说」会被稻草人误判），
// 否则模板会给自己盖出一堆假印章。这里改用「这套说辞站不住」+ 反问，不触发任何前置规则。
// 关键（返工 3）：发言标记 synthetic:true，供 runRound 判断——模板句绝不能再被当作「对方原话」切碎片。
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

// 把碎片极端化成「他听成的版本」，模拟误读；只加语气词，不改碎片本体
function extremize(fragment) {
  const text = typeof fragment === "string" ? fragment.trim() : "";
  return text ? `所有情况都${text}` : "你全盘否定";
}

// 组织给模型的提示词：喂进我方原话与听到的残缺碎片，强调只能用原话
function buildLlmPrompt(attacker, received) {
  const mine = (attacker.quotes || []).map((quote) => quote.text).join(" / ");
  return [
    `我的立场原话：${mine}`,
    `我从对方那只听到这些残缺碎片：${received.fragments.join(" / ")}`,
    `我的绝不退让：${attacker.neverYield}`,
    "请只用我的原话，写一句不超过 40 字、尖锐、不解释的攻击。",
  ].join("\n");
}

// 盖章。
// 模板模式（无模型）：仍用「规则确定性判定」，命中即盖。
// 模型模式：改为「每轮一次调用，让裁判从 8 个名字里选一个或选无」。
//   原因见 docs/真实数据验证报告.md：真模型的表达太自由，几乎不用「要么…要么」这类固定句式，
//   规则前置筛的召回率实测为 0/8 轮。印章是本产品核心卖点，召回优先于省调用。
//   代价：每轮 +1 次调用（一场 8 轮约 +8 次，仍在成本防线内）。
const FALLACY_JUDGE_SYSTEM = [
  "你是逻辑谬误裁判。只能从下面 8 个名字里选一个，或者回答「无」。",
  "",
  "判据（按制造特征识别，命中哪条就选哪个）：",
  "· 以偏概全：出现全称量化词（凡是/所有/无一例外/只要…就）+ 只有单个案例或极端个例",
  "· 德州神枪手：只引用一侧证据，隐去反面证据，把半句当全部依据",
  "· 虚假两难：要么…要么… / 没有中间路线 / 不 X 就是 Y，抹掉折中方案",
  "· 滑坡：连续 ≥3 段的恶化因果链（紧接着/势必/最终）+ 灾难性结局，且不评估概率",
  "· 红鲱鱼：答非所问、把人引到一个与当前议题无关的话题上",
  "· 人身攻击：攻击对方的动机/身份/认知水平/资格，而不评价其论据",
  "· 诉诸情感：没有事实与推演，只有情绪词与道德审判（良心/忍心/冷血）",
  "· 稻草人：复述对方观点并去掉限定条件、推向极端，再驳这个极端版本（兜底类别）",
  "",
  "选择原则：",
  "1. 优先核实「规则初筛线索」——那是确定性规则命中的，往往是对的；线索不成立再自行判断。",
  "2. 优先选「最具体」的那个。稻草人是兜底类别：只有当这句话确实歪曲了对方主张、",
  "   且明显不属于其它 7 类时，才选稻草人。",
  "3. 判不准就回答「无」，不要硬凑。",
  "",
  "只输出 JSON，不要解释：{\"fallacy\":\"名字或 无\",\"evidence\":\"逐字来自原句的片段\"}",
  "规则：evidence 必须是原句里连续出现的字。",
].join("\n");

async function stampFallacies(utterance, debate, targetId, llm, received = null) {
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
  let answer = null;
  try {
    answer = await llm({
      system: FALLACY_JUDGE_SYSTEM,
      user: [
        `待判句子：${text}`,
        `对方只让它听到这些碎片：${heard || "（无）"}`,
        signals.length > 0 ? `规则初筛线索（仅供参考、可能误报）：${signals.join(" / ")}` : "",
      ].filter(Boolean).join("\n"),
    });
  } catch {
    return []; // 裁判不可用时不盖章，绝不影响本轮发言
  }
  const stamp = parseFallacyAnswer(answer, text);
  return stamp ? [stamp] : [];
}

// 解析裁判输出：名字必须在 8 个之内，证据必须是原句子串；不合法就当作「无」
function parseFallacyAnswer(answer, text) {
  if (typeof answer !== "string" || !answer.trim()) return null;
  const cleaned = answer.replace(/```json/giu, "").replace(/```/gu, "").trim();
  let data = null;
  try {
    data = JSON.parse(cleaned);
  } catch {
    const braced = cleaned.match(/\{[\s\S]*\}/u);
    if (braced) {
      try { data = JSON.parse(braced[0]); } catch { data = null; }
    }
  }
  if (!data || typeof data.fallacy !== "string") return null;
  const name = data.fallacy.trim();
  if (!FALLACY_NAMES.includes(name)) return null; // 含「无」与任何自造名字
  const evidence = typeof data.evidence === "string" ? data.evidence.trim() : "";
  if (evidence && text.includes(evidence)) return { fallacy: name, evidenceText: evidence, confirmed: true };
  // 证据定位不到时退回整段首个分句，保证 UI 一定盖得上（宁可盖大不可盖空）
  return { fallacy: name, evidenceText: firstClause(text), confirmed: true };
}

// ===================== 4.7 handleDebate =====================
// 它解决的问题：给主 Agent 在 server.js 里接线用的 HTTP 入口。本文件只实现处理逻辑，绝不改
// server.js。请求体 256KB 上限、15 秒超时、错误一律中文 { error: { code, message } }。
// 注：上限从 4KB 调到 256KB —— 真实知乎回答的 summary 是千字级正文（实测 1037–1068 字），
//     5 篇帖子随 POST 传过来约 18KB，4KB 会直接把正常请求打成 413。
const BODY_LIMIT = 256 * 1024; // 256KB
const TIME_LIMIT_MS = 15 * 1000; // 15 秒
// 引擎延迟创建：server.js 先 import 本模块、之后才 loadBackendEnv()，
// 所以模块顶层读环境变量一定是空的。这里改成第一次请求时才读。
let sharedEngine = null;
function getEngine() {
  if (!sharedEngine) sharedEngine = createDebateEngine({ llm: createLlmFromEnv() });
  return sharedEngine;
}

// LLM 调用计数器：给运营看，防止被脚本刷爆额度。只在进程内累计，不落盘、不含任何密钥。
export const llmStats = { calls: 0, failures: 0, truncated: 0, rejected: 0, lastStatus: "idle" };

// 从环境变量读正整数，非法值退回兜底（不允许 0 或负数把功能意外关死）
function positiveInt(value, fallback) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? Math.floor(number) : fallback;
}

// 把 .env 里的 LLM_* 变成一个可注入的 llm 函数；没有 key 就返回 null（走模板降级）。
// OpenAI 兼容：POST {baseUrl}/chat/completions。
// 成本防线（任何一层触发都直接返回 null → 上层静默降级到模板，绝不抛错）：
//   ① 总闸      LLM_ENABLED=false            一键关掉所有模型调用
//   ② 单次输出  LLM_MAX_TOKENS        默认 200
//   ③ 输入上限  LLM_MAX_PROMPT_CHARS  默认 4000（超长正文截断，防超大 prompt 烧 token）
//   ④ 每分钟    LLM_MAX_CALLS_PER_MINUTE 默认 30
//   ⑤ 进程总量  LLM_MAX_CALLS         默认 300
//   ⑥ 单次超时  LLM_TIMEOUT_MS        默认 8000，abort 后重试 1 次
export function createLlmFromEnv(env = process.env) {
  const apiKey = (env.LLM_API_KEY || "").trim();
  const baseUrl = (env.LLM_BASE_URL || "").trim().replace(/\/+$/u, "");
  const model = (env.LLM_MODEL || "").trim();
  if (!apiKey || !baseUrl || !model) return null;
  if ((env.LLM_ENABLED || "true").trim().toLowerCase() === "false") return null; // ① 总闸
  const timeoutMs = positiveInt(env.LLM_TIMEOUT_MS, 8000);
  const maxTokens = positiveInt(env.LLM_MAX_TOKENS, 200);
  const maxPromptChars = positiveInt(env.LLM_MAX_PROMPT_CHARS, 4000);
  const maxCallsPerMinute = positiveInt(env.LLM_MAX_CALLS_PER_MINUTE, 30);
  const maxCalls = positiveInt(env.LLM_MAX_CALLS, 300);
  const recent = []; // 最近一分钟的调用时间戳，用于限流

  return async function callLlm({ system, user }) {
    // ⑤ 进程总量上限
    if (llmStats.calls >= maxCalls) {
      llmStats.lastStatus = "budget_exhausted";
      llmStats.rejected += 1;
      return null;
    }
    // ④ 每分钟限流
    const now = Date.now();
    while (recent.length > 0 && now - recent[0] > 60000) recent.shift();
    if (recent.length >= maxCallsPerMinute) {
      llmStats.lastStatus = "rate_limited";
      llmStats.rejected += 1;
      return null;
    }
    // ③ 输入截断：真实帖子正文可达上千字，若被塞进超长文本会放大 token 消耗
    const safeSystem = String(system || "").slice(0, 1200);
    let safeUser = String(user || "");
    if (safeUser.length > maxPromptChars) {
      safeUser = safeUser.slice(0, maxPromptChars);
      llmStats.truncated += 1;
    }
    llmStats.calls += 1;
    recent.push(now);

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetch(`${baseUrl}/chat/completions`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify({
            model,
            temperature: 0.9, // 分身要"吵"，不要平稳
            max_tokens: maxTokens, // ② 单次输出上限
            messages: [
              { role: "system", content: safeSystem },
              { role: "user", content: safeUser },
            ],
          }),
          signal: controller.signal,
        });
        if (!response.ok) {
          llmStats.lastStatus = `http_${response.status}`;
          await response.body?.cancel();
          continue; // 4xx/5xx 重试一次
        }
        const payload = await response.json();
        const text = payload?.choices?.[0]?.message?.content;
        if (typeof text === "string" && text.trim()) {
          llmStats.lastStatus = "ok";
          return text.trim();
        }
      } catch {
        // 超时或网络异常：重试一次后放弃，由调用方降级到模板；不吞掉上层逻辑
      } finally {
        clearTimeout(timer);
      }
    }
    return failClosed();
  };
}

// 调用彻底失败时收尾：记失败数，并把状态标成可读的原因（不抛错，交给上层降级模板）
function failClosed() {
  llmStats.failures += 1;
  if (llmStats.lastStatus === "idle" || llmStats.lastStatus === "ok") llmStats.lastStatus = "call_failed";
  return null;
}

// ===================== 4.8 交接给「收藏卡带」的辩驳总结 =====================
// 它解决的问题：一场辩驳结束后，必须交出一份「可被用户勾选收藏」的记录。
// 三块内容：
//   ① sources  —— 最贴近原答主、**没有经过碎片化**的材料（persona.quotes / belief），
//                 即「这个立场原本是怎么说的」，可点回原帖核对；
//   ② stamps   —— 这场里被判定的逻辑谬误（谁、第几轮、原句）；
//   ③ takeaways—— 讨论这么多观点之后**得到的新东西**（规则提炼，不编造）。
export function buildDigest(debate) {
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
    takeaways.push(`最常见的谬误是「${topFallacy[0]}」（${topFallacy[1]} 次）——说明这一边主要靠${describeFallacy(topFallacy[0])}来占上风`);
  }
  if (sources.length > 1) {
    takeaways.push(`双方真正没谈拢的是：${sources.map((s) => `「${short(s.neverYield || s.belief, 20)}」`).join(" vs ")}`);
  }
  takeaways.push("以上只是把话说清楚后的原样并列，谁对谁错仍需你自己判断");

  return {
    debateId: debate?.debateId || "",
    topicQuery: debate?.topicQuery || "",
    sourceContentId: debate?.sourceContentId || "",
    state: debate?.state || "in_progress",
    rounds: rounds.length,
    sources,
    stamps,
    standpoints,
    takeaways,
  };
}

// 把谬误名翻译成一句人话，供 takeaways 使用
function describeFallacy(name) {
  const map = {
    人身攻击: "攻击对方这个人、而不是论据",
    稻草人: "把对方的观点说极端了再打",
    虚假两难: "逼人在两个坏选项里选",
    滑坡: "把后果一路推演到灾难",
    以偏概全: "拿一个例子推全体",
    诉诸情感: "用情绪和道德代替论证",
    红鲱鱼: "把话题拽到别处",
    德州神枪手: "只挑对自己有利的证据",
  };
  return map[name] || name;
}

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
    const { posts, sourceContentId, maxGroups = 5 } = payload || {};
    // 入参设上限：防止有人传 1000 组把聚类和后续轮次撑爆
    const groups = Math.min(Math.max(Number(maxGroups) || 3, 2), 6);
    return getEngine().createDebate({ posts, sourceContentId, maxGroups: groups });
  }
  if (route === "/api/debate/round") {
    const { debate, index } = payload || {};
    if (!debate || typeof index !== "number") throw new HttpError(400, "invalid_params", "缺少 debate 或 index 参数");
    // 轮次上限：每轮都可能触发模型调用，不限制就等于给了无限刷额度的入口
    if (!Number.isInteger(index) || index < 1 || index > 20) {
      throw new HttpError(400, "invalid_params", "index 必须是 1–20 的整数");
    }
    const round = await getEngine().runRound(debate, index);
    return { round, debate: { ...debate, rounds: [...(debate.rounds || []), round] } };
  }
  if (route === "/api/debate/digest") {
    const { debate } = payload || {};
    if (!debate || !Array.isArray(debate.personas)) {
      throw new HttpError(400, "invalid_params", "缺少 debate，或 debate.personas 不是数组");
    }
    return buildDigest(debate); // 交给「收藏卡带」勾选收藏的记录
  }
  throw new HttpError(404, "not_found", "未找到该辩驳接口");
}

// 读取请求体，超过 4KB 立即中止并抛 413
function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > BODY_LIMIT) { reject(new HttpError(413, "payload_too_large", "请求体超过 4KB 上限")); req.destroy(); return; }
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
