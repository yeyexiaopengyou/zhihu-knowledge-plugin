import { plainText } from "./normalizer.js";

// Independent user & OAuth contracts. Never modify the 14-field post package
// or spread raw upstream objects (which may include sensitive tokens/PII).
export const USER_PROFILE_FIELDS = Object.freeze([
  "userId", "urlToken", "name", "headline", "avatar", "url",
  "gender", "followerCount", "followingCount", "answerCount", "articlesCount",
]);

export const USER_CONTENT_FIELDS = Object.freeze([
  "contentId", "contentType", "title", "summary", "url",
  "authorName", "voteUpCount", "commentCount", "createdAt", "collectedAt",
]);

export const USER_FAVLIST_FIELDS = Object.freeze([
  "urlToken", "title", "description", "url", "isPublic", "itemCount", "updatedAt",
]);

function opaqueId(value) {
  if (typeof value === "string") return value.trim();
  return Number.isSafeInteger(value) && value >= 0 ? String(value) : "";
}

function safeUrl(value) {
  if (typeof value !== "string") return "";
  const raw = value.trim();
  if (!raw || /[\p{Cc}]/u.test(raw) || !/^https?:\/\//i.test(raw)) return "";
  try {
    const parsed = new URL(raw);
    return ["https:", "http:"].includes(parsed.protocol) && !parsed.username && !parsed.password ? raw : "";
  } catch {
    return "";
  }
}

function requiredUrl(value) {
  const url = safeUrl(value);
  if (!url) throw new TypeError("Invalid user item source URL");
  return url;
}

function urlKey(value) {
  return new URL(requiredUrl(value)).href;
}

function optionalCount(value) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!/^\d+$/.test(trimmed)) return null;
    const parsed = Number(trimmed);
    return Number.isSafeInteger(parsed) ? parsed : null;
  }
  if (typeof value === "number" && Number.isSafeInteger(value) && value >= 0) return value;
  return null;
}

function optionalBool(value) {
  if (typeof value === "boolean") return value;
  if (value === 1 || value === "1" || value === "true") return true;
  if (value === 0 || value === "0" || value === "false") return false;
  return null;
}

function isoTime(value) {
  if (value === undefined || value === null || value === "") return "";
  if (typeof value === "number" || (typeof value === "string" && /^\d+(?:\.\d+)?$/.test(value.trim()))) {
    const seconds = Number(value);
    if (!Number.isFinite(seconds) || seconds <= 0) return "";
    const ms = seconds > 1e12 ? seconds : seconds * 1000;
    const date = new Date(ms);
    return Number.isNaN(date.getTime()) ? "" : date.toISOString();
  }
  if (typeof value === "string") {
    const time = Date.parse(value.trim());
    if (!Number.isFinite(time) || time <= 0) return "";
    const date = new Date(time);
    return Number.isNaN(date.getTime()) ? "" : date.toISOString();
  }
  return "";
}

function normalizeGender(value) {
  if (value === 1 || value === "1") return "male";
  if (value === 0 || value === "0") return "female";
  if (typeof value === "string") {
    const lower = value.trim().toLowerCase();
    if (lower === "male" || lower === "m" || lower === "男") return "male";
    if (lower === "female" || lower === "f" || lower === "女") return "female";
  }
  return "";
}

function pick(obj, keys) {
  for (const key of keys) {
    if (Object.hasOwn(obj, key) && obj[key] !== undefined && obj[key] !== null) {
      return obj[key];
    }
  }
  return undefined;
}

function assertObject(value, message) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new TypeError(message);
}

function unwrapEnvelope(payload, message) {
  assertObject(payload, message);
  // 知乎开放平台把业务状态放在 Code/code 里，**20000 表示成功**（官方 OAuth 文档明确）；
  // 以前一律当失败，会把成功的 token / 用户资料响应判成「格式不符」。
  if (typeof payload.Code === "number" && payload.Code !== 0 && payload.Code !== 20000) {
    throw new TypeError(message);
  }
  if (typeof payload.code === "number" && payload.code !== 0 && payload.code !== 20000) {
    throw new TypeError(message);
  }
  if (payload.Data && typeof payload.Data === "object" && !Array.isArray(payload.Data)) return payload.Data;
  if (payload.data && typeof payload.data === "object" && !Array.isArray(payload.data)) return payload.data;
  return payload;
}

export function normalizeUserProfile(payload) {
  const root = unwrapEnvelope(payload, "Invalid user profile response");
  const raw = (root.User && typeof root.User === "object" && !Array.isArray(root.User)) ? root.User
    : (root.user && typeof root.user === "object" && !Array.isArray(root.user)) ? root.user
    : root;
  assertObject(raw, "Invalid user profile object");
  const userId = opaqueId(pick(raw, ["UserID", "UserId", "Uid", "ID", "user_id", "userId", "uid", "id"]));
  const urlToken = opaqueId(pick(raw, ["UrlToken", "url_token", "urlToken", "HashId", "hash_id"]));
  const name = plainText(pick(raw, ["Name", "NickName", "Nickname", "UserName", "Fullname", "fullname", "name", "nickname", "username"]));
  if (!userId && !name && !urlToken) throw new TypeError("User profile missing identity");
  const rawAvatar = pick(raw, ["Avatar", "AvatarUrl", "AvatarURL", "AvatarPath", "avatar_path", "avatar", "avatar_url", "avatarUrl"]);
  const avatar = typeof rawAvatar === "string" && rawAvatar.trim()
    ? (rawAvatar.trim().startsWith("//") ? "https:" + rawAvatar.trim() : safeUrl(rawAvatar))
    : "";
  const rawUrl = pick(raw, ["Url", "ProfileUrl", "ProfileURL", "url", "profile_url", "profileUrl"]);
  return {
    userId: userId || null,
    urlToken,
    name,
    headline: plainText(pick(raw, ["Headline", "Description", "Bio", "headline", "description", "bio"])),
    avatar,
    url: safeUrl(rawUrl) || (urlToken ? `https://www.zhihu.com/people/${encodeURIComponent(urlToken)}` : ""),
    gender: normalizeGender(pick(raw, ["Gender", "gender"])),
    followerCount: optionalCount(pick(raw, ["FollowerCount", "follower_count", "followerCount"])),
    followingCount: optionalCount(pick(raw, ["FollowingCount", "FolloweeCount", "following_count", "followee_count"])),
    answerCount: optionalCount(pick(raw, ["AnswerCount", "answer_count", "answerCount"])),
    articlesCount: optionalCount(pick(raw, ["ArticlesCount", "ArticleCount", "articles_count", "article_count"])),
  };
}

export function normalizeOAuthTokenResponse(payload) {
  const raw = unwrapEnvelope(payload, "Invalid OAuth token response");
  const accessToken = typeof pick(raw, ["access_token", "AccessToken", "accessToken"]) === "string"
    ? pick(raw, ["access_token", "AccessToken", "accessToken"]).trim() : "";
  if (!accessToken) throw new TypeError("OAuth response missing access_token");
  const refreshRaw = pick(raw, ["refresh_token", "RefreshToken", "refreshToken"]);
  const refreshToken = typeof refreshRaw === "string" ? refreshRaw.trim() : "";
  const expiresIn = optionalCount(pick(raw, ["expires_in", "ExpiresIn", "expiresIn"]));
  const scopeRaw = pick(raw, ["scope", "Scope"]);
  const scope = typeof scopeRaw === "string" ? scopeRaw.trim() : "";
  let embeddedUser = null;
  try {
    const candidate = raw.user || raw.User || raw;
    if (candidate && typeof candidate === "object" &&
      (pick(candidate, ["UserID", "Uid", "user_id", "uid"]) !== undefined ||
        pick(candidate, ["Name", "name", "nickname"]) !== undefined)) {
      embeddedUser = normalizeUserProfile(candidate);
    }
  } catch {
    embeddedUser = null;
  }
  return { accessToken, refreshToken, expiresIn, scope, embeddedUser };
}

export function normalizePaging(paging) {
  if (!paging || typeof paging !== "object" || Array.isArray(paging)) return null;
  const isEnd = optionalBool(pick(paging, ["IsEnd", "is_end", "isEnd"]));
  const nextOffset = optionalCount(pick(paging, ["NextOffset", "next_offset", "nextOffset"]));
  const total = optionalCount(pick(paging, ["Total", "Totals", "total", "totals"]));
  if (isEnd === null && nextOffset === null && total === null) return null;
  return { isEnd: Boolean(isEnd), nextOffset, total };
}

export function normalizeUserContentItem(item) {
  assertObject(item, "Invalid user content item");
  const url = requiredUrl(pick(item, ["Url", "ContentUrl", "ContentURL", "url", "content_url"]));
  const id = opaqueId(pick(item, ["ContentToken", "ContentID", "ContentId", "ID", "Id", "content_token", "content_id", "id"]));
  const authorObj = (item.Author && typeof item.Author === "object") ? item.Author
    : (item.author && typeof item.author === "object") ? item.author : null;
  const authorName = plainText(
    pick(item, ["AuthorName", "author_name", "authorName"]) ??
    (authorObj ? pick(authorObj, ["Name", "name"]) : ""),
  );
  return {
    contentId: id || null,
    contentType: plainText(pick(item, ["ContentType", "Type", "content_type", "type"])).toLowerCase(),
    title: plainText(pick(item, ["Title", "QuestionTitle", "title", "question_title"])),
    summary: plainText(pick(item, ["Summary", "ContentText", "Excerpt", "summary", "content_text", "excerpt"])),
    url,
    authorName,
    voteUpCount: optionalCount(pick(item, ["VoteUpCount", "LikeCount", "VoteupCount", "vote_up_count", "like_count", "voteup_count"])),
    commentCount: optionalCount(pick(item, ["CommentCount", "comment_count", "commentCount"])),
    createdAt: isoTime(pick(item, ["CreateTime", "CreatedTime", "CreatedAt", "EditTime", "UpdatedTime", "create_time", "created_time", "created_at"])),
    collectedAt: isoTime(pick(item, ["CollectTime", "CollectedTime", "FavoriteTime", "FavoritedTime", "collect_time", "collected_time", "favorite_time"])),
  };
}

export function normalizeUserContentsResponse(payload) {
  assertObject(payload, "Invalid user contents response");
  if (payload.Code !== 0 || !Array.isArray(payload.Data?.Items)) {
    throw new TypeError("Invalid user contents response");
  }
  const items = payload.Data.Items.map(normalizeUserContentItem);
  const unique = new Map();
  for (const item of items) {
    const key = urlKey(item.url);
    if (!unique.has(key)) unique.set(key, item);
  }
  return {
    items: [...unique.values()],
    paging: normalizePaging(payload.Data.Paging),
  };
}

export function normalizeUserFavlistItem(item) {
  assertObject(item, "Invalid user favlist item");
  const urlToken = opaqueId(pick(item, ["UrlToken", "FavlistUrlToken", "FavlistID", "FavlistId", "ID", "Id", "url_token", "favlist_url_token", "id"]));
  if (!urlToken) throw new TypeError("Favlist item missing urlToken");
  return {
    urlToken,
    title: plainText(pick(item, ["Title", "Name", "title", "name"])),
    description: plainText(pick(item, ["Description", "description"])),
    url: safeUrl(pick(item, ["Url", "url"])),
    isPublic: optionalBool(pick(item, ["IsPublic", "Public", "is_public", "public"])),
    itemCount: optionalCount(pick(item, ["ItemCount", "AnswerCount", "Count", "item_count", "answer_count", "count"])),
    updatedAt: isoTime(pick(item, ["UpdatedTime", "EditTime", "CreateTime", "updated_time", "edit_time", "create_time"])),
  };
}

export function normalizeUserFavlistsResponse(payload) {
  assertObject(payload, "Invalid user favlists response");
  if (payload.Code !== 0 || !Array.isArray(payload.Data?.Items)) {
    throw new TypeError("Invalid user favlists response");
  }
  const favlists = payload.Data.Items.map(normalizeUserFavlistItem);
  const unique = new Map();
  for (const favlist of favlists) {
    if (!unique.has(favlist.urlToken)) unique.set(favlist.urlToken, favlist);
  }
  return {
    favlists: [...unique.values()],
  };
}
