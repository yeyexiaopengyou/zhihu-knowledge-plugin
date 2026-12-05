// AI 帖主 · 作者人格卡 + 可对话角色（Author Persona）
//
// 为什么这样取数（重要，答辩会被问）：
//   · 官方 `zhihu_search` 返回的 `ContentText` 就是**回答正文**（实测 500–1021 字），
//     我们内部字段名叫 summary，但它不是几十字摘要 —— 这里按「全文」使用。
//   · 官方**没有**「按作者取回答 / 答主主页」接口，文档也禁止打包主页。
//     所以「该作者的其他回答」只从**本次搜索已经返回的同期结果**里按 authorName 聚合，
//     不额外请求、不爬页面。取不到就只有 1 篇，如实标注。
//
// 产物：
//   persona  = 人格卡（身份 / 知识边界 / 立场 / 原话 / 多篇对照 / 对话 prompt）
//   chat()   = 一个只能引用这些原文的人，回答用户问题、和用户辩论；越界必须承认

// 立场判定与「一句主张」的挑句逻辑和辩驳卡共用一套（stance-plan.js），避免两处判定漂移
import { claimOf, attitudeOf, objectOf } from "./stance-plan.js";

const MAX_FULLTEXT = 4000; // 单篇正文进 prompt 的上限（与 llm.js 的输入上限同一量级）
const MAX_QUOTES = 8; // 帖主卡上展示的引用句上限（每句都带原文位置，可跳转）
const MAX_SIBLINGS = 3; // 最多的其他回答篇数（避免 prompt 膨胀）
const MAX_REPLY_CHARS = 100;

function text(value) {
  return typeof value === "string" ? value.trim() : "";
}

// 中文按句末标点切句，取长度合适的整句当"原话"
function sentences(raw) {
  return String(raw || "")
    .replace(/\r?\n+/gu, "。")
    .split(/(?<=[。！？；])/u)
    .map((item) => item.trim())
    .filter((item) => item.length >= 8 && item.length <= 120);
}

function grams(value, n) {
  const set = new Set();
  const clean = String(value || "").replace(/[\s，,。！？；：、（）()「」“”"']/gu, "");
  for (let i = 0; i + n <= clean.length; i += 1) set.add(clean.slice(i, i + n));
  return set;
}

// 多篇之间"反复出现"的表述 = 这个人稳定的态度
function sharedPhrases(texts, n = 5, limit = 3) {
  const counts = new Map();
  for (const value of texts) {
    for (const gram of grams(value, n)) counts.set(gram, (counts.get(gram) || 0) + 1);
  }
  const picked = [];
  const ranked = [...counts.entries()]
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length);
  for (const [gram] of ranked) {
    if (picked.some((kept) => kept.includes(gram) || gram.includes(kept))) continue;
    picked.push(gram);
    if (picked.length >= limit) break;
  }
  return picked;
}

// 作者公开信息（只有官方给的那几个字段，不补全、不虚构）
function identityOf(post, siblings) {
  const votes = Number(post?.voteUpCount) || 0;
  const comments = Number(post?.commentCount) || 0;
  const credibility = votes <= 0 ? "" : votes >= 10000 ? "高赞回答" : votes >= 1000 ? "较多认同" : "少量认同";
  return {
    name: text(post?.authorName) || "原答主",
    avatar: text(post?.authorAvatar),
    voteUpCount: votes,
    commentCount: comments,
    credibilityHint: credibility,
    // 本次检索里该作者出现的篇数（不是主页总数，别对外说成"全部回答"）
    answerCount: 1 + siblings.length,
  };
}

// 人格卡主函数
export function buildAuthorPersona({ post, siblings = [] } = {}) {
  if (!post || typeof post !== "object") throw new TypeError("buildAuthorPersona 需要一篇合法的 post");
  const fullText = text(post.summary);
  if (!fullText) throw new TypeError("这篇帖子没有正文（ContentText 为空），无法建立人格卡");

  const others = (Array.isArray(siblings) ? siblings : [])
    .filter((item) => item && item.contentId !== post.contentId && text(item.summary))
    .slice(0, MAX_SIBLINGS);

  const identity = identityOf(post, others);
  // 引用句带原文位置：at/end 是**字符偏移**，前端据此在原文字段里高亮并滚动过去
  const quotes = [];
  for (const line of sentences(fullText)) {
    if (quotes.length >= MAX_QUOTES) break;
    const at = fullText.indexOf(line);
    if (at < 0) continue; // 兜底：定位不到就不放，绝不给假位置
    quotes.push({ text: line, at, end: at + line.length, order: quotes.length + 1, from: "本帖正文" });
  }
  const otherQuotes = others
    .map((item) => ({ title: text(item.title), line: sentences(text(item.summary))[0] || "" }))
    .filter((item) => item.line);
  // 只保留"像态度"的短语：光秃秃的 5 字片段（如「说说直接就」）没有信息量
  const stable = sharedPhrases([fullText, ...others.map((item) => text(item.summary))])
    .filter((phrase) => phrase.length >= 6 && /(不|要|应该|别|能|值|难|就是|没)/u.test(phrase))
    .slice(0, 3);

  // 知识边界：能聊的范围就是这几篇覆盖到的内容
  const topics = [];
  for (const line of [post.title, ...others.map((item) => item.title)]) {
    const value = text(line);
    if (value) topics.push(value.replace(/\s*-\s*知乎$/u, ""));
  }

  const system = [
    "你在扮演知乎答主「" + identity.name + "」，和读者一对一聊天。",
    "当前选中的这篇回答是你的主要经历和事实依据；其他回答只作背景，不能把别篇独有的经历说成这篇里的经历。",
    "全程用第一人称「我」，像真人发微信：短句、口语、自然分段，不客套、不说客服话。",
    "先正面回应读者这句话；相关时再补充当前回答里真实发生过的细节。不要为了显得生动，硬塞无关经历。",
    "可以自然说「我原文里写过」「我当时……」，需要引用时用「」括出当前回答里的原句，必须逐字一致。",
    "如果当前回答没有写到相关经历或细节，就坦白说「这块我没经历过，不敢瞎说」或「这一点我当时没有展开」，不要补编。",
    "读者画像是读者自己的情况，不能说成你的经历；只在相关时结合它回应，不替读者做决定。",
    "不许编造经历里没有的数字、金额、年份、公司、机构、人名、研究、报告或案例。推测和估算要明确说是推测，不能冒充经历事实。",
    "记住最近对话里你已经说过的事实和数字，不要前后矛盾；如果记不清，就不要再给确定数字。",
    "不要列点、小标题或总结陈词，不要用「首先、其次、综上所述」写成小作文。",
    "最后检查：所有归属于我经历的数字都必须能在当前回答或明确标出的相关材料中找到；没有依据就说不知道。",
  ].join("\n");

  return {
    personaId: "author",
    identity,
    source: {
      contentId: text(post.contentId),
      title: text(post.title),
      url: text(post.url),
    },
    knowledge: {
      fullText,
      textLength: fullText.length,
      truncated: fullText.length > MAX_FULLTEXT,
      usedText: fullText.slice(0, MAX_FULLTEXT),
      quotes,
      others: otherQuotes,
      othersCount: others.length,
    },
    stance: {
      stable,
      firstLine: sentences(fullText)[0] || "",
      scope: topics,
      // 明确立场：帖主不是「摘要机」，得有一句能立住的主张（用户要求：有立场、可对话）
      claim: claimOf(fullText, { object: objectOf(fullText), attitude: attitudeOf(fullText) }) || sentences(fullText)[0] || "",
      attitude: attitudeOf(fullText),
    },
    limits: {
      answerCount: identity.answerCount,
      // 如实写清"其他回答"的来源，避免被当成爬了主页
      othersFrom: others.length ? "本次检索同一作者的其他结果" : "本次检索未出现该作者其他回答",
    },
    prompt: { system },
  };
}

// 与用户对话/辩论：通常 1 次模型调用；格式不合格时限时重写一次，事实核验只标记不删。
export async function chatWithAuthor({ persona, question, history = [], llm, userProfile = "", budgetMs = 8000 } = {}) {
  const ask = text(question);
  if (!ask) return { ok: false, code: "empty_question", reply: "" };
  if (!persona || !persona.prompt) return { ok: false, code: "no_persona", reply: "" };
  if (typeof llm !== "function") return { ok: false, code: "llm_off", reply: "" };

  const priorHistory = Array.isArray(history) ? history.slice() : [];
  const lastTurn = priorHistory[priorHistory.length - 1];
  if (lastTurn && lastTurn.role === "user" && text(lastTurn.text) === ask) priorHistory.pop();
  const mem = priorHistory
    .slice(-6)
    .map((turn) => (turn.role === "user" ? "用户" : "我") + "：「" + text(turn.text).slice(0, 160) + "」")
    .join("\n");
  const user = [
    "【当前选中的回答·主要经历和事实依据】\n" + persona.knowledge.usedText,
    persona.knowledge.others.length
      ? "【同一作者的其他回答·仅作背景，勿混成本篇经历】\n" + persona.knowledge.others.map((item) => "- " + item.title + "：「" + item.line + "」").join("\n")
      : "",
    mem ? "【刚才的对话】\n" + mem : "",
    userProfile ? "【这位读者自己填过的情况】" + String(userProfile).slice(0, 300) : "",
    "【用户现在问】" + ask,
    "用「我」回一条微信：先答用户这句，再补相关经历；1–3 句，通常 30–80 字，不超过 100 字。不必每条都引用，提到具体经历或数字时可自然说明「我当时……」；需要引用时用「」括当前回答里的原句。",
    "数字只能来自当前回答或明确标出的相关材料；读者自己提供的数字只能说成读者的情况，不能说成我的经历。拿不准就直说。",
  ].filter(Boolean).join("\n\n");

  const deadline = Date.now() + Math.max(1, Number(budgetMs) || 8000);
  const askWithinBudget = async (payload) => {
    const remaining = deadline - Date.now();
    if (remaining <= 0) return null;
    let timer;
    try {
      return await Promise.race([
        Promise.resolve().then(() => llm(payload)),
        new Promise((resolve) => { timer = setTimeout(() => resolve(null), remaining); }),
      ]);
    } finally {
      clearTimeout(timer);
    }
  };
  try {
    const firstAnswer = await askWithinBudget({ system: persona.prompt.system, user });
    const firstReply = text(firstAnswer);
    if (!firstReply) return { ok: false, code: "empty_reply", reply: "" };

    let reply = firstReply;
    let shapeIssues = replyShapeIssues(reply);
    if (shapeIssues.length) {
      const rewritten = await askWithinBudget({
        system: persona.prompt.system,
        user: user + "\n\n【请重写上一条】上一条回复是：「" + reply + "」\n只修正格式问题：控制在 1–3 句、100 字以内、不要列点；保留原有意思和事实，不要增加任何经历或数字。",
      });
      const rewrite = text(rewritten);
      if (rewrite) reply = rewrite;
      shapeIssues = replyShapeIssues(reply);
    }

    const cited = [...reply.matchAll(/「([^」]{4,60})」/gu)].map((match) => match[1]);
    const bad = cited.filter((quote) => !persona.knowledge.usedText.includes(quote));
    const citedStatus = bad.length ? "unverified" : cited.length ? "verified" : "not_provided";
    const unverifiedNumbers = findUnverifiedNumbers(reply, {
      authorSources: [persona.knowledge.usedText, ...(persona.knowledge.others || []).map((item) => item.line || "")],
      readerContext: ask + "\n" + userProfile,
    });
    const consistencyWarnings = findNumberContradictions(reply, priorHistory);
    const collectible = citedStatus === "verified"
      && unverifiedNumbers.length === 0
      && consistencyWarnings.length === 0
      && shapeIssues.length === 0;
    return {
      ok: true, reply, cited, unverified: bad,
      grounded: citedStatus === "verified" ? true : citedStatus === "unverified" ? false : null,
      citedStatus, unverifiedNumbers, consistencyWarnings, shapeIssues, collectible,
    };
  } catch {
    return { ok: false, code: "call_failed", reply: "" };
  }
}

function replyShapeIssues(reply) {
  const value = String(reply || "").trim();
  const sentences = value.split(/(?<=[。！？!?])\s*|\n+/u).filter((part) => part.trim());
  const issues = [];
  if (sentences.length < 1 || sentences.length > 3) issues.push("sentence_count");
  if ([...value].length > MAX_REPLY_CHARS) issues.push("too_long");
  if (/^\s*(?:[-*•]|\d+[.、）)]|[一二三四五六七八九十]+[、.])/mu.test(value)) issues.push("list_style");
  return issues;
}

const NUMBER_FACT_PATTERN = /百分之[零〇一二两三四五六七八九十百千万亿\d.]+|\d+(?:[,，]\d{3})*(?:\.\d+)?(?:万|亿|千|百)?(?:元|块钱|块|岁|年|个月|月|周|天|小时|分钟|%|％|倍|人|家|次)?|[零〇一二两三四五六七八九十百千万亿]+(?:万|亿|千|百)?(?:元|块钱|块|岁|年|个月|月|周|天|小时|分钟|%|％|倍|人|家|次)/gu;

function numberFacts(value) {
  const textValue = String(value || "");
  return [...textValue.matchAll(NUMBER_FACT_PATTERN)].map((match) => ({
    value: match[0].replace(/[\s,，]/gu, "").replace(/％/gu, "%"),
    raw: match[0],
    index: match.index || 0,
  }));
}

function factAppears(value, source) {
  const normalizedSource = String(source || "").replace(/[\s,，]/gu, "").replace(/％/gu, "%");
  let at = normalizedSource.indexOf(value);
  while (at >= 0) {
    const before = at > 0 ? normalizedSource[at - 1] : "";
    const after = normalizedSource[at + value.length] || "";
    const startsWithDigit = /^\d/u.test(value);
    const endsWithDigit = /\d$/u.test(value);
    if (!(startsWithDigit && /\d/u.test(before)) && !(endsWithDigit && /\d/u.test(after))) return true;
    at = normalizedSource.indexOf(value, at + 1);
  }
  return false;
}

// 这是数字线索提示，不代替人工判断数字与上下文是否表达同一件事。
function findUnverifiedNumbers(reply, { authorSources = [], readerContext = "" } = {}) {
  const sourceText = authorSources.join("\n");
  const seen = new Set();
  return numberFacts(reply).filter((fact) => {
    const value = fact.value;
    if (seen.has(value)) return false;
    seen.add(value);
    if (factAppears(value, sourceText)) return false;
    if (!factAppears(value, readerContext)) return true;
    const local = String(reply || "").slice(Math.max(0, fact.index - 14), fact.index + fact.raw.length + 14);
    return !/(?:你说|你提|你给|你的|你这边|你手里|读者)/u.test(local);
  }).map((fact) => fact.value);
}

const NUMBER_CONTEXT_TAGS = ["存款", "预算", "本金", "投资", "房贷", "月供", "工资", "收入", "亏损", "赔偿", "年龄", "工龄", "年限", "月薪", "成本", "营业额", "营收", "客单", "租金", "开销", "支出", "利润", "负债", "孩子", "工作"];

function contextualNumberFacts(value) {
  const textValue = String(value || "");
  return numberFacts(textValue).map((fact) => {
    const before = textValue.slice(Math.max(0, fact.index - 18), fact.index);
    const after = textValue.slice(fact.index + fact.raw.length, fact.index + fact.raw.length + 18);
    const context = before + after;
    const tag = NUMBER_CONTEXT_TAGS.find((item) => context.includes(item)) || "";
    const unit = fact.value.match(/(百分之|万|亿|千|百|元|块钱|块|岁|年|个月|月|周|天|小时|分钟|%|倍|人|家|次)/u)?.[0] || "";
    return { ...fact, tag, unit };
  }).filter((fact) => fact.tag && fact.unit);
}

function findNumberContradictions(reply, history) {
  const previous = (Array.isArray(history) ? history : [])
    .filter((turn) => turn && turn.role === "author")
    .flatMap((turn) => contextualNumberFacts(turn.text));
  const current = contextualNumberFacts(reply);
  const warnings = [];
  for (const fact of current) {
    const conflict = previous.find((prior) => prior.tag === fact.tag && prior.unit === fact.unit && prior.value !== fact.value);
    if (conflict) warnings.push({ previous: conflict.value, current: fact.value, context: fact.tag });
  }
  return warnings;
}
export { MAX_FULLTEXT, MAX_SIBLINGS, MAX_QUOTES };
