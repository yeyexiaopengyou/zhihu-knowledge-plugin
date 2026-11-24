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
    host: env.HOST?.trim() || "127.0.0.1",
    port: integer(env, "PORT", 3000, 1, 65535),
    timeoutMs: integer(env, "ZHIHU_TIMEOUT_MS", 5000, 100, 60000),
    cacheTtlMs: integer(env, "POST_CACHE_TTL_SECONDS", 300, 1, 86400) * 1000,
    cacheMaxEntries: integer(env, "POST_CACHE_MAX_ENTRIES", 200, 10, 10000),
    corsOrigins: (env.CORS_ORIGINS || "*").split(",").map((value) => value.trim()).filter(Boolean),
  };
}
