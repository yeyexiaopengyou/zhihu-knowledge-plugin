// The field contract is docs/原帖数据包.md. Never spread upstream objects.
export const POST_FIELDS = Object.freeze([
  "contentId", "contentType", "title", "headline", "summary", "url",
  "authorName", "authorAvatar", "voteUpCount", "commentCount",
  "createTime", "editTime", "tags", "isSample",
]);

function text(value) {
  return typeof value === "string" ? value.trim() : "";
}

// Search summaries can contain <em> highlighting. This produces display text,
// not HTML: consumers must render it with textContent, never innerHTML.
export function plainText(value) {
  const entities = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
  return text(value)
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "")
    .replace(/<[^>]*>/g, "")
    .replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (match, entity) => {
      if (entity[0] !== "#") return entities[entity.toLowerCase()];
      const hexadecimal = entity[1].toLowerCase() === "x";
      const code = Number.parseInt(entity.slice(hexadecimal ? 2 : 1), hexadecimal ? 16 : 10);
      return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff)
        ? String.fromCodePoint(code) : "";
    }).trim();
}

function contentId(value) {
  if (typeof value === "string") return value.trim();
  // Large IDs must remain strings; rounded JSON numbers cannot be recovered.
  return Number.isSafeInteger(value) && value >= 0 ? String(value) : "";
}

function safeUrl(value) {
  const raw = text(value);
  if (!raw) return "";
  try {
    const parsed = new URL(raw);
    return ["https:", "http:"].includes(parsed.protocol) && !parsed.username && !parsed.password ? raw : "";
  } catch {
    return "";
  }
}

function count(value) {
  if (typeof value !== "number" && typeof value !== "string") return 0;
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? Math.min(Math.floor(number), Number.MAX_SAFE_INTEGER) : 0;
}

function isoTime(value) {
  if (value === undefined || value === null || value === "") return "";
  const numeric = typeof value === "number" || /^\d+$/.test(String(value));
  const time = numeric ? Number(value) * 1000 : Date.parse(value);
  if (!Number.isFinite(time) || time <= 0) return "";
  const date = new Date(time);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}

function packagePost(raw, isSample) {
  const id = contentId(raw.contentId);
  const type = text(raw.contentType).toLowerCase();
  const url = safeUrl(raw.url);
  if (!id || !type || !url) throw new TypeError("Invalid post identity or source URL");
  return {
    contentId: id,
    contentType: type,
    title: plainText(raw.title),
    headline: plainText(raw.headline),
    summary: plainText(raw.summary),
    url,
    authorName: plainText(raw.authorName),
    authorAvatar: safeUrl(raw.authorAvatar),
    voteUpCount: count(raw.voteUpCount),
    commentCount: count(raw.commentCount),
    createTime: isoTime(raw.createTime),
    editTime: isoTime(raw.editTime),
    tags: Array.isArray(raw.tags) ? [...new Set(raw.tags.map(plainText).filter(Boolean))] : [],
    isSample,
  };
}

export function normalizeSamplePost(item) {
  if (!item || typeof item !== "object" || Array.isArray(item)) throw new TypeError("Invalid sample post");
  return packagePost(item, true);
}

// Official GET /api/v1/content/zhihu_search: PascalCase Item fields.
// No full-text, comments, homepage requests, inferred tags or AI enrichment.
export function normalizeOfficialPost(item) {
  if (!item || typeof item !== "object" || Array.isArray(item)) throw new TypeError("Invalid official item");
  return packagePost({
    contentId: item.ContentID,
    contentType: item.ContentType,
    title: item.Title,
    headline: item.Headline,
    summary: item.ContentText,
    url: item.Url,
    authorName: item.AuthorName,
    authorAvatar: item.AuthorAvatar,
    voteUpCount: item.VoteUpCount,
    commentCount: item.CommentCount,
    createTime: item.CreateTime,
    editTime: item.EditTime,
    tags: [], // The documented search Item has no tags; do not invent any.
  }, false);
}

// Compare actual source URLs, not opaque search ContentID values (which can be
// different from answer tokens). Strip tracking only for comparison, never output.
export function sourceKey(value) {
  try {
    const url = new URL(value);
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) return "";
    const answer = url.hostname === "www.zhihu.com" || url.hostname === "zhihu.com"
      ? url.pathname.match(/\/(?:question\/\d+\/)?answer\/(\d+)\/?$/) : null;
    if (answer) return `answer:${answer[1]}`;
    return `${url.hostname}${url.pathname.replace(/\/$/, "")}`;
  } catch { return ""; }
}

export function questionUrlFromSource(value) {
  try {
    const url = new URL(value);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.port ||
        !["www.zhihu.com", "zhihu.com"].includes(url.hostname)) return "";
    const match = url.pathname.match(/^\/question\/(\d+)(?:\/answer\/\d+)?\/?$/);
    return match ? `https://www.zhihu.com/question/${match[1]}` : "";
  } catch { return ""; }
}

export function normalizeQuestionAnswer(item, { questionTitle = "", knownPosts = [] } = {}) {
  if (!item || typeof item !== "object" || Array.isArray(item)) throw new TypeError("Invalid answer item");
  const token = contentId(item.ContentToken);
  const url = safeUrl(item.Url);
  if (!token || text(item.ContentType).toLowerCase() !== "answer" || !plainText(item.Summary) || !url) {
    throw new TypeError("Invalid answer identity or summary");
  }
  const key = sourceKey(url);
  const known = knownPosts.find((post) => !post.isSample && sourceKey(post.url) === key);
  return packagePost({
    contentId: known?.contentId || token,
    contentType: "answer",
    title: known?.title || questionTitle,
    headline: known?.headline || "",
    summary: item.Summary,
    url: known?.url || url,
    authorName: known?.authorName || "",
    authorAvatar: known?.authorAvatar || "",
    voteUpCount: known?.voteUpCount || 0,
    commentCount: known?.commentCount || 0,
    createTime: known?.createTime || "",
    editTime: known?.editTime || "",
    tags: [],
  }, false);
}

export function normalizeQuestionAnswersResponse(payload, context) {
  if (!payload || payload.Code !== 0 || !Array.isArray(payload.Data?.Items)) {
    throw new TypeError("Invalid question answers response");
  }
  const posts = payload.Data.Items.map((item) => normalizeQuestionAnswer(item, context));
  return [...new Map(posts.map((post) => [sourceKey(post.url), post])).values()];
}

export function normalizeOfficialResponse(payload) {
  if (!payload || payload.Code !== 0 || !Array.isArray(payload.Data?.Items)) {
    throw new TypeError("Invalid official search response");
  }
  const posts = payload.Data.Items.map(normalizeOfficialPost);
  return [...new Map(posts.map((post) => [post.contentId, post])).values()];
}
