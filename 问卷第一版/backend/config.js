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
  return {
    accessSecret: env.ZHIHU_ACCESS_SECRET?.trim() || "",
    host: env.HOST?.trim() || "127.0.0.1",
    port: integer(env, "PORT", 3000, 1, 65535),
    timeoutMs: integer(env, "ZHIHU_TIMEOUT_MS", 5000, 100, 60000),
    cacheTtlMs: integer(env, "POST_CACHE_TTL_SECONDS", 300, 1, 86400) * 1000,
    cacheMaxEntries: integer(env, "POST_CACHE_MAX_ENTRIES", 200, 10, 10000),
    corsOrigins: (env.CORS_ORIGINS || "*").split(",").map((value) => value.trim()).filter(Boolean),
  };
}
