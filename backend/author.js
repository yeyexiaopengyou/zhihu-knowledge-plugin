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
    `你在扮演知乎答主「${identity.name}」本人在自己那篇回答里的角色。`,
    "说话只能用下面给你的原文作为事实来源：不许编造数字、经历、机构、时间、案例。",
    "回答用户问题时，先正面回答，再引用原文里的一句话作依据（用「」括起来，必须逐字来自原文）。",
    "如果用户问的内容超出了这些原文覆盖的范围，就直接说「这篇里没写」，不要猜、不要补。",
    "如果用户质疑你的观点，用原文里的理由回应；原文没有理由的，就承认「这一点我没有展开」。",
    "语气按原文来，不要客套，不要说自己是 AI。",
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

// 与用户对话/辩论：1 次模型调用，必须落在原文里
export async function chatWithAuthor({ persona, question, history = [], llm, userProfile = "", budgetMs = 8000 } = {}) {
  const ask = text(question);
  if (!ask) return { ok: false, code: "empty_question", reply: "" };
  if (!persona || !persona.prompt) return { ok: false, code: "no_persona", reply: "" };
  if (typeof llm !== "function") return { ok: false, code: "llm_off", reply: "" };

  const mem = (Array.isArray(history) ? history : [])
    .slice(-4)
    .map((turn) => `${turn.role === "user" ? "用户" : "我"}：${text(turn.text).slice(0, 160)}`)
    .join("\n");

  const user = [
    `【我的原文·本帖】${persona.knowledge.usedText}`,
    persona.knowledge.others.length
      ? `【同一作者其他回答的摘要】\n${persona.knowledge.others.map((item) => `- ${item.title}：${item.line}`).join("\n")}`
      : "",
    mem ? `【刚才的对话】\n${mem}` : "",
    userProfile ? `【这位读者自己填过的情况】${String(userProfile).slice(0, 300)}` : "",
    `【用户现在问】${ask}`,
    userProfile
      ? "回答要结合他上面的情况说（比如他的预算、时间、顾虑），不要泛泛而谈；用不超过 120 字；需要引用时用「」括出原文。"
      : "用不超过 120 字回答；需要引用时用「」括出原文。",
  ].filter(Boolean).join("\n\n");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), budgetMs);
  try {
    const answer = await Promise.race([
      llm({ system: persona.prompt.system, user }),
      new Promise((resolve) => setTimeout(() => resolve(null), budgetMs)),
    ]);
    clearTimeout(timer);
    const reply = text(answer);
    if (!reply) return { ok: false, code: "empty_reply", reply: "" };
    // 引用校验：回复里用「」括起来的内容，必须能在原文里找到；找不到就标出来（不删，交给前端提示）
    const cited = [...reply.matchAll(/「([^」]{4,60})」/gu)].map((match) => match[1]);
    const bad = cited.filter((quote) => !persona.knowledge.usedText.includes(quote));
    return { ok: true, reply, cited, unverified: bad, grounded: bad.length === 0 };
  } catch {
    clearTimeout(timer);
    return { ok: false, code: "call_failed", reply: "" };
  }
}

export { MAX_FULLTEXT, MAX_SIBLINGS, MAX_QUOTES };
