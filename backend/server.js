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
import { readFinalKey } from "./topic-context/model-api.js";
import { configureZhihuLlm } from "./llm.js";

class RequestError extends Error {}

const appAssets = new Map([
  ["index.html", "text/html"],
  ...["app.js", "boot.js", "debate-stage.js", "owner-card.js", "tapes.js"].map(name => [name, "text/javascript"]),
  ...["styles.css", "debate-stage.css", "owner-card.css"].map(name => [name, "text/css"]),
  ["data/sample-posts.json", "application/json"],
]);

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
  const questionnaire = createQuestionnaireGateway({ accessSecret: config.accessSecret });
  const server = http.createServer(async (req, res) => {
    const pathname = (req.url || "").split("?")[0];
    if (req.method === "GET" && pathname.startsWith("/app/")) {
      const file = pathname.slice(5) || "index.html";
      const type = appAssets.get(file);
      if (!type) return json(res, 404, { error: { code: "not_found", message: "App asset not found" } });
      try {
        const data = await readFile(path.join(ROOT_DIR, "web", file));
        res.writeHead(200, { "Content-Type": type + "; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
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
      if (route === "/api/health") {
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
        json(res, 200, related
          ? await postsService.related(query, limit, exclude || "", questionUrl || "")
          : await postsService.search(query, limit));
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
