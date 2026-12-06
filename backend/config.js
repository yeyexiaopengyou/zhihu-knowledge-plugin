import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { fileURLToPath } from "node:url";
import path from "node:path";

export const BACKEND_DIR = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(BACKEND_DIR, "..");

// Only the backend reads credentials. Never serve either .env or repository files.
export function loadBackendEnv() {
  const local = path.join(BACKEND_DIR, ".env");
  const root = path.join(ROOT_DIR, ".env");
  const envFile = existsSync(local) ? local : root;
  if (existsSync(envFile)) loadEnvFile(envFile);
}

function integer(env, name, defaultValue, minimum, maximum) {
  const raw = env[name]?.trim();
  if (!raw) return defaultValue;
  const number = Number(raw);
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(number) || number < minimum || number > maximum) {
    throw new Error(`Invalid ${name} configuration`);
  }
  return number;
}

function booleanFlag(env, name, defaultValue = false) {
  const raw = env[name]?.trim().toLowerCase();
  if (!raw) return defaultValue;
  if (raw === "true") return true;
  if (raw === "false") return false;
  throw new Error(`Invalid ${name} configuration`);
}

function configuredUrl(env, name, defaultValue, protocols) {
  const raw = env[name]?.trim() || defaultValue;
  if (!raw) return "";
  let parsed;
  try { parsed = new URL(raw); }
  catch { throw new Error(`Invalid ${name} configuration`); }
  if (!protocols.includes(parsed.protocol) || parsed.username || parsed.password) {
    throw new Error(`Invalid ${name} configuration`);
  }
  return parsed.href;
}

export function readConfig(env = process.env) {
  const transport = env.ZHIHU_TRANSPORT?.trim() || "auto";
  if (!["auto", "cli", "http"].includes(transport)) throw new Error("Invalid ZHIHU_TRANSPORT configuration");
  const defaultCli = process.platform === "win32" && env.LOCALAPPDATA
    ? path.join(env.LOCALAPPDATA, "ZhihuCLI", "current", "zhihu-cli.exe") : "";
  const cliPath = env.ZHIHU_CLI_PATH?.trim() || (defaultCli && existsSync(defaultCli) ? defaultCli : "");
  if (cliPath && !path.isAbsolute(cliPath)) throw new Error("ZHIHU_CLI_PATH must be an absolute path");
  return {
    transport,
    cliPath,
    accessSecret: env.ZHIHU_ACCESS_SECRET?.trim() || "",
    // 知乎大模型（辩驳 / 帖主用的那个 AI）单独一把 key，没配就退回数据 key
    zhidaKey: env.ZHIDA_API_KEY?.trim() || env.ZHIHU_ACCESS_SECRET?.trim() || "",
    oauth: {
      appId: env.ZHIHU_OAUTH_APP_ID?.trim() || "",
      appKey: env.ZHIHU_OAUTH_APP_KEY?.trim() || "",
      redirectUri: configuredUrl(env, "ZHIHU_OAUTH_REDIRECT_URI", "", ["https:", "http:"]),
      // 知乎开放平台「申请时登记」的回调地址：填了它，服务就能判断当前部署地址是否在白名单里，
      // 不在就把登录入口降级，而不是让用户点到最后一步才撞 Invalid Redirect URI。
      registeredRedirectUri: env.ZHIHU_OAUTH_REGISTERED_REDIRECT?.trim() || "",
      scope: env.ZHIHU_OAUTH_SCOPE?.trim() || "",
      authorizeUrl: configuredUrl(env, "ZHIHU_OAUTH_AUTHORIZE_URL", "https://openapi.zhihu.com/authorize", ["https:"]),
      tokenUrl: configuredUrl(env, "ZHIHU_OAUTH_TOKEN_URL", "https://openapi.zhihu.com/access_token", ["https:"]),
      userInfoUrl: configuredUrl(env, "ZHIHU_OAUTH_USERINFO_URL", "https://openapi.zhihu.com/user", ["https:"]),
      sessionTtlMs: integer(env, "ZHIHU_OAUTH_SESSION_TTL_SECONDS", 3600, 60, 86400) * 1000,
      stateTtlMs: integer(env, "ZHIHU_OAUTH_STATE_TTL_SECONDS", 600, 60, 1800) * 1000,
      maxSessions: integer(env, "ZHIHU_OAUTH_MAX_SESSIONS", 200, 10, 2000),
    },
    userOwnerFallback: booleanFlag(env, "ZHIHU_USER_OWNER_FALLBACK", false),
    // 本机默认 127.0.0.1；云端平台（AiWorks / Render）必须对外绑定 0.0.0.0。
    // Render 只注入 PORT、不注入 HOST，所以这里补一层兜底：否则服务绑在回环地址上，
    // 外网和健康检查都连不进来（页面表现就是「https://xxx.onrender.com 打不开」）。
    host: env.HOST?.trim() || (env.RENDER ? "0.0.0.0" : "127.0.0.1"),
    // Local default 3000; AiWorks/CloudBase bootstrap injects PORT=9000.
    port: integer(env, "PORT", 3000, 1, 65535),
    timeoutMs: integer(env, "ZHIHU_TIMEOUT_MS", 5000, 100, 60000),
    cacheTtlMs: integer(env, "POST_CACHE_TTL_SECONDS", 300, 1, 86400) * 1000,
    cacheMaxEntries: integer(env, "POST_CACHE_MAX_ENTRIES", 200, 10, 10000),
    corsOrigins: (env.CORS_ORIGINS || "*").split(",").map((value) => value.trim()).filter(Boolean),
  };
}
