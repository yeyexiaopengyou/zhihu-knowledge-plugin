import { readFileSync } from "node:fs";
import path from "node:path";
import { ROOT_DIR } from "./config.js";
import { normalizeSamplePost } from "./normalizer.js";
import { OfficialSearchError } from "./official-client.js";

export function loadSamplePosts(filePath = path.join(ROOT_DIR, "data", "sample-posts.json")) {
  const data = JSON.parse(readFileSync(filePath, "utf8"));
  if (!Array.isArray(data.posts)) throw new TypeError("Sample data must contain a posts array");
  return data.posts.map(normalizeSamplePost);
}

function searchable(value) {
  return value.normalize("NFKC").toLowerCase().replace(/[\p{P}\p{S}\s]+/gu, " ").trim();
}

export function filterSamplePosts(posts, query) {
  const tokens = searchable(query).split(" ").filter(Boolean);
  if (!tokens.length) return [];
  return posts.filter((post) => {
    const haystack = searchable([post.title, post.headline, post.summary, post.authorName, ...post.tags].join(" "));
    const compact = haystack.replaceAll(" ", "");
    return compact.includes(tokens.join("")) || tokens.every((token) => haystack.includes(token));
  });
}

export function createPostsService({
  officialClient,
  hasCredentials = false,
  samplePosts = loadSamplePosts(),
  cacheTtlMs = 300000,
  cacheMaxEntries = 200,
  now = Date.now,
}) {
  const samples = samplePosts.map(normalizeSamplePost);
  const cache = new Map();
  let mode = hasCredentials ? "official" : "sample";
  let fallbackReason = hasCredentials ? null : "missing_credentials";

  function pruneCache() {
    const time = now();
    for (const [id, entry] of cache) if (entry.expiresAt <= time) cache.delete(id);
  }

  function remember(posts) {
    pruneCache();
    for (const post of posts) {
      // A sample fallback must not replace a previously cached official source.
      if (post.isSample && cache.get(post.contentId)?.post.isSample === false) continue;
      cache.delete(post.contentId);
      cache.set(post.contentId, { post: structuredClone(post), expiresAt: now() + cacheTtlMs });
      while (cache.size > cacheMaxEntries) cache.delete(cache.keys().next().value);
    }
  }

  async function search(query, limit, excludeContentId = "") {
    let posts;
    let requestMode;
    let requestReason;
    if (hasCredentials) {
      try {
        // Fetch one additional candidate before excluding the current source.
        posts = await officialClient.search(query, Math.min(10, limit + (excludeContentId ? 1 : 0)));
        requestMode = "official";
        requestReason = null;
      } catch (error) {
        posts = filterSamplePosts(samples, query);
        requestMode = "sample";
        requestReason = error instanceof OfficialSearchError ? error.reason : "official_unavailable";
      }
    } else {
      posts = filterSamplePosts(samples, query);
      requestMode = "sample";
      requestReason = "missing_credentials";
    }
    mode = requestMode;
    fallbackReason = requestReason;
    const result = posts.filter((post) => post.contentId !== excludeContentId).slice(0, limit);
    // Prioritize returned entries so extra/excluded candidates cannot evict them.
    const returnedIds = new Set(result.map((post) => post.contentId));
    remember([...posts.filter((post) => !returnedIds.has(post.contentId)), ...result]);
    return {
      posts: structuredClone(result),
      meta: { mode: requestMode, query, limit, returned: result.length, fallbackReason: requestReason },
    };
  }

  function getPost(contentId) {
    pruneCache();
    const post = cache.get(contentId)?.post || samples.find((item) => item.contentId === contentId);
    if (!post) return null;
    return { post: structuredClone(post), meta: { mode: post.isSample ? "sample" : "official" } };
  }

  function health() {
    // No quota-consuming probe: configured mode at startup, latest search mode thereafter.
    return { status: "ok", mode, fallbackReason };
  }

  return { search, getPost, health };
}
