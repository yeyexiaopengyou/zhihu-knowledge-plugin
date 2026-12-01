import { describePosts, sortSearchItems } from './result-analysis.js';
import http from "node:http";
import path from "node:path";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { loadBackendEnv, readConfig, ROOT_DIR } from "./config.js";
import { createOfficialClient } from "./official-client.js";
import { createPostsService } from "./posts-service.js";
import { createWebSearchService } from "./web-search-service.js";
import { handleDebate } from "./debate.js";
import { questionUrlFromSource } from "./normalizer.js";

import { createQuestionnaireGateway } from "./topic-context/server.js";
import { createStanceAnalysis } from './stance-analysis.js';
import { createChatModelClient, readModelConfig, readFinalKey } from "./topic-context/model-api.js";
import { configureZhihuLlm } from "./llm.js";

class RequestError extends Error {}

const appAssets = new Map([
  ["index.html", "text/html"],
  ...["boot.js", "pixel-hero.js", "debate-stage.js", "cover.js", "app.js", "debate-collect.js",
    "owner-card.js", "cardtape.js", "tapes.js"].map(name => [name, "text/javascript"]),
  ...["styles.css", "cardtape.css", "cover.css", "debate-stage.css", "debate-stage-themes.css",
    "debate-collect.css", "owner-card.css"].map(name => [name, "text/css"]),
  ["cover/lanterns.jpg", "image/jpeg"],
  ["fonts/fusion-pixel-12px-zh_hans.woff2", "font/woff2"],
  ...["cursors/pointer.png", "cursors/zoom.png"].map(name => [name, "image/png"]),
  ["data/sample-posts.json", "application/json"],
]);

/* /app/ 下的像素素材（小屋形象、坐骑、食物、宝箱、金币）数量多且会继续加，
   逐个列进 appAssets 一定会漏；这里按目录放行，并只认安全的图片/JSON 扩展名。 */
const APP_ASSET_DIRS = ["hut/"];
const APP_ASSET_EXT = new Map([
  [".png", "image/png"],
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".webp", "image/webp"],
  [".gif", "image/gif"],
  [".json", "application/json"],
]);

function appAssetType(file) {
  const exact = appAssets.get(file);
  if (exact) return exact;
  if (!APP_ASSET_DIRS.some((dir) => file.startsWith(dir))) return "";
  if (file.includes("..") || file.includes("\\") || file.startsWith("/")) return "";
  return APP_ASSET_EXT.get(path.extname(file).toLowerCase()) || "";
}

function singleParameter(params, name) {
  if (params.getAll(name).length > 1) throw new RequestError(`${name} must appear at most once`);
  return params.get(name);
}

function searchParameters(params, defaultLimit, maxLimit = 10) {
  const query = singleParameter(params, "q")?.trim();
  if (!query || query.length > 300) throw new RequestError("q is required and must contain 1-300 characters");
  const rawLimit = singleParameter(params, "limit");
  let limit = defaultLimit;
  if (rawLimit !== null) {
    if (!/^\d+$/.test(rawLimit) || !Number.isSafeInteger(Number(rawLimit)) || Number(rawLimit) < 1) {
      throw new RequestError("limit must be a positive integer");
    }
    limit = Math.min(Number(rawLimit), maxLimit);
  }
  return { query, limit };
}

function validateId(id) {
  if (!id || id.length > 200 || /[\p{Cc}/\\]/u.test(id) || id !== id.trim()) {
    throw new RequestError("contentId must contain 1-200 characters without path separators");
  }
  return id;
}

function applyCors(req, res, origins) {
  const origin = req.headers.origin;
  const allowed = !origin || origins.includes("*") || origins.includes(origin);
  if (origins.includes("*")) res.setHeader("Access-Control-Allow-Origin", "*");
  else {
    res.setHeader("Vary", "Origin");
    if (origin && origins.includes(origin)) res.setHeader("Access-Control-Allow-Origin", origin);
  }
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Accept");
  res.setHeader("Access-Control-Max-Age", "600");
  if (allowed && req.method === "OPTIONS" && req.headers["access-control-request-private-network"] === "true") {
    res.setHeader("Access-Control-Allow-Private-Network", "true");
  }
  return allowed;
}

function json(res, statusCode, payload) {
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

export function createApiServer({ config = readConfig(), service, webService } = {}) {
  const postsService = service || createPostsService({
    officialClient: createOfficialClient(config),
    hasCredentials: Boolean(config.accessSecret),
    cacheTtlMs: config.cacheTtlMs,
    cacheMaxEntries: config.cacheMaxEntries,
  });
  const webSearchService = webService || createWebSearchService({
    officialClient: createOfficialClient(config),
    hasCredentials: Boolean(config.accessSecret),
    cacheTtlMs: config.cacheTtlMs,
    cacheMaxEntries: config.cacheMaxEntries,
  });
  const stance = createStanceAnalysis(createChatModelClient({config: readModelConfig(process.env, {
    readSecret: () => config.zhidaKey || config.accessSecret || '',
  })}));
  const questionnaire = createQuestionnaireGateway({
    stance,
    accessSecret: config.accessSecret,
    modelKey: config.zhidaKey || config.accessSecret,
  });
  const server = http.createServer(async (req, res) => {
    const pathname = (req.url || "").split("?")[0];
    if (req.method === "GET" && pathname.startsWith("/app/")) {
      const file = pathname.slice(5) || "index.html";
      const type = appAssetType(file);
      if (!type) return json(res, 404, { error: { code: "not_found", message: "App asset not found" } });
      try {
        const data = await readFile(path.join(ROOT_DIR, "web", file));
        const contentType = type.startsWith("text/") ? type + "; charset=utf-8" : type;
        res.writeHead(200, { "Content-Type": contentType, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
        res.end(data);
      } catch {
        json(res, 404, { error: { code: "not_found", message: "App asset not found" } });
      }
      return;
    }
    if (req.method === "GET" && pathname === "/questionnaire") {
      res.writeHead(308, { Location: "/questionnaire/" + req.url.slice(pathname.length) });
      res.end();
      return;
    }
    if (pathname.startsWith("/questionnaire/") || pathname.startsWith("/api/v1/topic-context/")) {
      await questionnaire(req, res);
      return;
    }
    const allowedOrigin = applyCors(req, res, config.corsOrigins);
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (!allowedOrigin) {
      json(res, 403, { error: { code: "origin_not_allowed", message: "Origin is not allowed" } });
      return;
    }
    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }
    const url = new URL(req.url, "http://localhost");
    const route = url.pathname.replace(/\/$/, "");
    // 辩驳模块（图解台）：POST 入口，交给 debate.js 自行处理；其余路由仍然只允许 GET
    if (route.startsWith("/api/debate")) {
      try {
        await handleDebate(req, res, route);
      } catch {
        if (!res.headersSent) {
          json(res, 500, { error: { code: "internal_error", message: "辩驳模块处理失败" } });
        }
      }
      return;
    }
    if (req.method !== "GET") {
      res.setHeader("Allow", "GET, OPTIONS");
      json(res, 405, { error: { code: "method_not_allowed", message: "Only GET and OPTIONS are supported" } });
      return;
    }
    try {
      if (route.startsWith("/api/stance/")) {
        const analysis = await stance.get(route.slice("/api/stance/".length));
        json(res, analysis ? 200 : 404, analysis || {error:{code:"expired_batch", message:"结果已过期，请重新搜索"}});
      } else if (route === "/api/health") {
        json(res, 200, postsService.health());
      } else if (route === "/api/web/search") {
        for (const name of url.searchParams.keys()) {
          if (!["q", "limit"].includes(name)) throw new RequestError("Only q and limit are supported for web search");
        }
        const { query, limit } = searchParameters(url.searchParams, 5, 20);
        json(res, 200, await webSearchService.search(query, limit));
      } else if (route === "/api/posts/search" || route === "/api/posts/related") {
        const related = route === "/api/posts/related";
        const { query, limit } = searchParameters(url.searchParams, related ? 5 : 10);
        const exclude = related ? singleParameter(url.searchParams, "excludeContentId") : null;
        if (exclude !== null) validateId(exclude);
        const questionUrl = related ? singleParameter(url.searchParams, "questionUrl") : null;
        if (questionUrl !== null && !questionUrlFromSource(questionUrl)) {
          throw new RequestError("questionUrl must be a valid Zhihu question URL");
        }
        if (related) {
          json(res, 200, await postsService.related(query, limit, exclude || "", questionUrl || ""));
        } else {
          const sort = singleParameter(url.searchParams, "sort") || "default";
          if (!["match", "default", "time", "votes"].includes(sort)) throw new RequestError("Invalid sort");
          const result = await postsService.search(query, limit);
          if (!url.searchParams.has("sort")) return json(res, 200, result);
          const descriptions = describePosts(result.posts, query);
          const posts = result.posts.map((post, i) => ({ ...post, ...descriptions[i] }));
          json(res, 200, { ...result, stance_batch: stance.register(query, posts), posts: sortSearchItems(posts, sort), sort: sort === "match" ? "default" : sort, default_compare_tab: "timeline" });
        }
      } else if (route === "/api/posts/entry") {
        // 从某一篇知乎内容（回答 / 文章）直接进工作台时，按地址把这一篇找回来；
        // 找不到就把同问题下的其他回答作为 siblings 带回去，保证观点概括不空。
        const entryUrl = singleParameter(url.searchParams, "url");
        if (!entryUrl || entryUrl.length > 500) {
          throw new RequestError("url is required and must contain 1-500 characters");
        }
        const entryTitle = singleParameter(url.searchParams, "title") || "";
        if (entryTitle.length > 300) throw new RequestError("title must be at most 300 characters");
        const entryResult = await postsService.entry(entryUrl, entryTitle);
        json(res, 200, { ...entryResult, meta: { ...entryResult.meta, mode: postsService.health().mode } });
      } else if (route.startsWith("/api/posts/") && !route.slice(11).includes("/")) {
        let id;
        try { id = decodeURIComponent(route.slice(11)); }
        catch { throw new RequestError("contentId contains invalid URL encoding"); }
        const result = postsService.getPost(validateId(id));
        if (result) json(res, 200, result);
        else json(res, 404, {
          error: { code: "post_not_found", message: "Post not found in recent search cache or sample data" },
          meta: { mode: postsService.health().mode },
        });
      } else {
        // No static files, proxy URLs, full-text or homepage fetching endpoints.
        json(res, 404, { error: { code: "not_found", message: "API route not found" } });
      }
    } catch (error) {
      if (error instanceof RequestError) {
        json(res, 400, { error: { code: "invalid_parameter", message: error.message } });
      } else {
        json(res, 500, { error: { code: "internal_error", message: "Unable to process request" } });
      }
    }
  });
  server.requestTimeout = 15000;
  server.headersTimeout = 10000;
  return server;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  loadBackendEnv();
  const config = readConfig();
  config.accessSecret ||= readFinalKey();
  configureZhihuLlm(config.zhidaKey || config.accessSecret);
  const server = createApiServer({ config });
  server.on("error", (error) => {
    console.error(`Posts API failed to start (${error.code || "startup_error"})`);
    process.exitCode = 1;
  });
  server.listen(config.port, config.host, () => {
    console.log(`Posts API listening on http://${config.host}:${config.port} (${config.accessSecret ? "official configured" : "sample"})`);
  });
  for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => {
    server.close();
    server.closeIdleConnections();
  });
}
