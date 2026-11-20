import { plainText } from "./normalizer.js";

// Independent web-search contract. Never add fields to the 14-field post package.
export const WEB_RESULT_FIELDS = Object.freeze([
  "id", "title", "summary", "url", "sourceDomain", "updatedAt", "contentType", "authorityLevel",
]);

function parsedSource(value) {
  if (typeof value !== "string" || !value.trim() || /[\p{Cc}]/u.test(value)) {
    throw new TypeError("Invalid web source URL");
  }
  if (!/^https?:\/\//i.test(value.trim())) throw new TypeError("Invalid web source URL");
  const url = new URL(value.trim());
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) {
    throw new TypeError("Invalid web source URL");
  }
  return url;
}

// Conservative identity: retain ALL query parameters, their order, and fragment.
// A fragment may identify a distinct SPA/hash-route article, not just an anchor.
// Do not use Zhihu answer-token matching across unrelated sites.
export function webSourceKey(value) {
  return parsedSource(value).href;
}

function updatedAt(value) {
  if (typeof value !== "number" && typeof value !== "string") return "";
  if (typeof value === "string" && !/^\d+(?:\.\d+)?$/.test(value.trim())) return "";
  const seconds = Number(value);
  if (!Number.isFinite(seconds) || seconds <= 0) return "";
  const date = new Date(seconds * 1000);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}

function authorityLevel(value) {
  // Upstream ranks are metadata, not a truth score. Never guess absent ranks.
  if (typeof value === "string") {
    const rank = value.trim();
    return /^[1-4]$/.test(rank) ? Number(rank) : null;
  }
  return Number.isInteger(value) && value >= 1 && value <= 4 ? value : null;
}

export function normalizeWebResult(item) {
  if (!item || typeof item !== "object" || Array.isArray(item)) {
    throw new TypeError("Invalid web result");
  }
  const source = parsedSource(item.Url);
  const id = typeof item.ContentID === "string" ? item.ContentID.trim()
    : Number.isSafeInteger(item.ContentID) ? String(item.ContentID) : "";
  return {
    id: id || null,
    title: plainText(item.Title),
    summary: plainText(item.ContentText),
    url: item.Url.trim(), // Keep upstream tracking parameters and fragment in output.
    sourceDomain: source.hostname,
    updatedAt: updatedAt(item.EditTime),
    contentType: plainText(item.ContentType).toLowerCase(),
    authorityLevel: authorityLevel(item.AuthorityLevel),
  };
}

export function normalizeWebResponse(payload) {
  if (!payload || payload.Code !== 0 || !Array.isArray(payload.Data?.Items)) {
    throw new TypeError("Invalid web search response");
  }
  const results = payload.Data.Items.map(normalizeWebResult);
  const unique = new Map();
  for (const result of results) {
    const key = webSourceKey(result.url);
    if (!unique.has(key)) unique.set(key, result);
  }
  return [...unique.values()];
}
