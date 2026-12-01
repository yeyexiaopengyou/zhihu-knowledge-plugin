import { readFileSync } from "node:fs";
import path from "node:path";
import { ROOT_DIR } from "./config.js";
import { normalizeSamplePost, questionUrlFromSource, sourceKey } from "./normalizer.js";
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
  let limitedUntil = 0;
  let limitedReason = null;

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

  // Stop repeated upstream calls after a quota/rate error.
  function noteLimit(reason) {
    if (["quota_exhausted", "rate_or_quota_limited"].includes(reason) && now() >= limitedUntil) {
      limitedUntil = now() + 30000;
      limitedReason = reason;
    }
  }

  async function execute(query, limit, excludeContentId, producer) {
    pruneCache();
    const excluded = cache.get(excludeContentId)?.post;
    // Search IDs are opaque even when numeric; never infer an answer token.
    const excludedKey = excluded && !excluded.isSample ? sourceKey(excluded.url) : "";
    let posts;
    let requestMode;
    let requestReason;
    if (hasCredentials) {
      try {
        if (now() < limitedUntil) throw new OfficialSearchError(limitedReason);
        posts = await producer();
        requestMode = "official";
        requestReason = null;
      } catch (error) {
        posts = filterSamplePosts(samples, query);
        requestMode = "sample";
        requestReason = error instanceof OfficialSearchError ? error.reason : "official_unavailable";
        noteLimit(requestReason);
      }
    } else {
      posts = filterSamplePosts(samples, query);
      requestMode = "sample";
      requestReason = "missing_credentials";
    }
    mode = requestMode;
    fallbackReason = requestReason;
    const unique = [...new Map(posts.map((post) => [sourceKey(post.url) || post.contentId, post])).values()];
    // Sample URLs intentionally all point to the Zhihu home page, so use their IDs.
    const candidates = requestMode === "sample" ? posts : unique;
    const result = candidates.filter((post) => post.contentId !== excludeContentId &&
      (!excludedKey || sourceKey(post.url) !== excludedKey)).slice(0, limit);
    // Prioritize returned entries so extra/excluded candidates cannot evict them.
    const returnedIds = new Set(result.map((post) => post.contentId));
    remember([...posts.filter((post) => !returnedIds.has(post.contentId)), ...result]);
    return {
      posts: structuredClone(result),
      meta: { mode: requestMode, query, limit, returned: result.length, fallbackReason: requestReason },
    };
  }

  async function search(query, limit, excludeContentId = "") {
    return execute(query, limit, excludeContentId, () =>
      officialClient.search(query, Math.min(10, limit + (excludeContentId ? 1 : 0))));
  }

  async function related(query, limit, excludeContentId = "", explicitQuestionUrl = "") {
    pruneCache();
    const known = [...cache.values()].map((entry) => entry.post).filter((post) => !post.isSample);
    const current = cache.get(excludeContentId)?.post ||
      (!excludeContentId ? known.find((post) => post.title === query) : null);
    const suppliedUrl = explicitQuestionUrl || questionUrlFromSource(query);
    const contextualUrl = questionUrlFromSource(suppliedUrl || current?.url || "");
    return execute(query, limit, excludeContentId, async () => {
      // A known source avoids a second search; title-only callers remain compatible.
      const discovered = contextualUrl ? [] : await officialClient.search(query, Math.min(10, limit + 1));
      const discoveredCurrent = discovered.find((post) => post.contentId === excludeContentId);
      const source = contextualUrl
        ? (questionUrlFromSource(current?.url || "") === contextualUrl ? current : null)
        : (discoveredCurrent || discovered.find((post) => questionUrlFromSource(post.url)));
      const questionUrl = contextualUrl || questionUrlFromSource(source?.url || "");
      if (!questionUrl) return discovered; // Article-only results have no question to expand.
      const context = {
        questionTitle: source?.title || (suppliedUrl ? "" : query),
        knownPosts: [...known, ...discovered],
      };
      const answers = await officialClient.answers(questionUrl, limit + (excludeContentId ? 1 : 0), context);
      // Cache real discovery sources as well, so their opaque ContentIDs stay resolvable.
      remember(discovered);
      return answers;
    });
  }

  /* 入口帖兜底：从知乎某一篇（回答 / 文章）直接点进来时，检索结果里常常没有它，
     观点概括就是空的。这里按地址把它找回来：
       1) 缓存里已有的直接给；
       2) 回答地址 → 用 question_answers 把这个问题的回答多拉一批（最多 50 条），按地址精确对上；
       3) 还对不上（多半是专栏文章）→ 用标题再搜一次；
       4) 仍然没有 → 把同问题下的其他回答作为 siblings 一起返回，
          前端据此合成一段「同一问题下的其他观点」，保证工作台的观点概括不空。
     返回 { post, siblings, meta:{ found, from, reason } }。 */
  async function entry(url, title = "") {
    const wanted = sourceKey(url);
    if (!wanted) return { post: null, siblings: [], meta: { found: false, from: "", reason: "invalid_url" } };
    pruneCache();
    const known = [...cache.values()].map((item) => item.post);
    const cached = known.find((post) => !post.isSample && sourceKey(post.url) === wanted);
    if (cached) {
      return { post: structuredClone(cached), siblings: [], meta: { found: true, from: "cache", reason: null } };
    }
    if (!hasCredentials) {
      return { post: null, siblings: [], meta: { found: false, from: "", reason: "missing_credentials" } };
    }
    const questionUrl = questionUrlFromSource(url);
    const query = String(title || "").trim().slice(0, 300);
    let reason = null;
    let answers = [];
    if (questionUrl) {
      try {
        if (now() < limitedUntil) throw new OfficialSearchError(limitedReason);
        answers = await officialClient.answers(questionUrl, 50, { questionTitle: query, knownPosts: known });
      } catch (error) {
        reason = error instanceof OfficialSearchError ? error.reason : "official_unavailable";
        noteLimit(reason);
      }
    }
    const exact = answers.find((post) => sourceKey(post.url) === wanted);
    if (exact) {
      remember([exact, ...answers]);
      return { post: structuredClone(exact), siblings: [], meta: { found: true, from: "answers", reason: null } };
    }
    if (query && !reason) {
      try {
        const searched = await officialClient.search(query, 10);
        remember([...searched, ...answers]);
        const hit = searched.find((post) => sourceKey(post.url) === wanted);
        if (hit) return { post: structuredClone(hit), siblings: [], meta: { found: true, from: "search", reason: null } };
        answers = answers.concat(searched);
      } catch (error) {
        reason = reason || (error instanceof OfficialSearchError ? error.reason : "official_unavailable");
        noteLimit(reason);
      }
    } else if (answers.length) {
      remember(answers);
    }
    const siblings = [...new Map(answers.map((post) => [sourceKey(post.url) || post.contentId, post])).values()]
      .filter((post) => sourceKey(post.url) !== wanted && String(post.summary || "").trim())
      .slice(0, 6);
    return {
      post: null,
      siblings: siblings.map((post) => structuredClone(post)),
      meta: { found: false, from: "", reason },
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

  return { search, related, entry, getPost, health };
}
