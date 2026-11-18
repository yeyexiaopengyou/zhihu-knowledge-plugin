// 看山算力 / 任意 OpenAI 兼容端点 · 一键探测
//
// 用法（在项目根目录或任意位置都行）：
//   node backend/tools/probe-llm.mjs
//   node backend/tools/probe-llm.mjs --base https://xxx.zhihu.com/v1 --model glm-4
//   node backend/tools/probe-llm.mjs --base https://xxx.zhihu.com --model glm-4 --path /v1/chat/completions
//
// 读的是 backend/.env（或根目录 .env）里的 LLM_API_KEY / LLM_BASE_URL / LLM_MODEL。
// 会屏蔽 key：只打印前 4 位和后 4 位。
// 不修改任何文件，只发请求。

import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const BACKEND_DIR = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const ROOT_DIR = path.dirname(BACKEND_DIR);

function loadEnv() {
  const candidates = [path.join(BACKEND_DIR, ".env"), path.join(ROOT_DIR, ".env")];
  const file = candidates.find((candidate) => existsSync(candidate));
  if (!file) return { file: null, cfg: {} };
  const cfg = {};
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const matched = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)$/);
    if (matched) cfg[matched[1]] = matched[2].trim();
  }
  return { file, cfg };
}

function argOf(name) {
  const index = process.argv.indexOf(`--${name}`);
  return index > -1 ? process.argv[index + 1] : undefined;
}

const { file, cfg } = loadEnv();
const apiKey = argOf("key") || cfg.LLM_API_KEY || "";
const baseUrlRaw = (argOf("base") || cfg.LLM_BASE_URL || "").replace(/\/+$/, "");
const model = argOf("model") || cfg.LLM_MODEL || "";
const explicitPath = argOf("path");

const mask = (value) => (value ? `${value.slice(0, 4)}***${value.slice(-4)} (${value.length} 位)` : "（空）");

console.log("===== 配置 =====");
console.log("  env 文件 : " + (file ? file : "未找到"));
console.log("  baseUrl  : " + (baseUrlRaw || "（空）"));
console.log("  model    : " + (model || "（空）"));
console.log("  apiKey   : " + mask(apiKey));

if (!apiKey || !baseUrlRaw || !model) {
  console.log("\n❌ 缺少 LLM_API_KEY / LLM_BASE_URL / LLM_MODEL，先补齐 backend/.env");
  process.exit(1);
}

// 明显不像密钥的值：提前拦住，别浪费一次请求
const keyProblem = /\s/u.test(apiKey)
  ? "key 里含空格 —— 多半把「命令」或「一整行」粘进来了"
  : /[\\/]/u.test(apiKey)
    ? "key 里含 / 或 \\ —— 多半把「文件路径」粘进来了"
    : apiKey.length > 200
      ? "key 超过 200 位 —— 粘错了"
      : "";
if (keyProblem) {
  console.log(`\n❌ ${keyProblem}`);
  console.log(`   当前值：${mask(apiKey)}`);
  console.log("   LLM_API_KEY 那一行只能放密钥本身，形如：LLM_API_KEY=sk-xxxxxxxx");
  console.log("   不要放 notepad 命令、不要放文件路径、不要带引号或空格。");
  process.exit(2);
}
if (!/^sk-/u.test(apiKey)) {
  console.log(`\n⚠️  提示：${mask(apiKey)} 不是 sk- 开头。DeepSeek 的 key 以 sk- 开头，若不是请确认是否用错了服务商。`);
}

// 候选：先试原样，再试「去掉 /v1」或「补上 /v1」，避免拼出 /v1/v1 这种噪音
const bases = baseUrlRaw.endsWith("/v1")
  ? [baseUrlRaw, baseUrlRaw.replace(/\/v1$/u, "")]
  : [baseUrlRaw, `${baseUrlRaw}/v1`];
const candidates = explicitPath
  ? [explicitPath]
  : [...new Set(bases.map((base) => `${base}/chat/completions`))];

const verdict = (status, body) => {
  if (status === 200) return "✅ 通了：这个地址 + 这个 key + 这个模型名可用";
  if (status === 401 || status === 403) return "❌ key 与地址不匹配，或 key 无效（换 key 或换地址）";
  if (status === 404) return "❌ 路径不对（多半是 /v1 的位置问题，试下一条候选）";
  if (status === 429) return "⚠️ 限流/额度用尽";
  if (status >= 500) return "⚠️ 服务端错误，稍后重试";
  if (/model/i.test(body)) return "❌ 模型名不对（地址通了，但模型名不被接受）";
  return "⚠️ 未知状态，看返回体";
};

for (const url of candidates) {
  console.log(`\n===== POST ${url} =====`);
  try {
    const started = Date.now();
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        messages: [{ role: "user", content: "只回答两个字：收到" }],
        max_tokens: 16,
      }),
      signal: AbortSignal.timeout(20000),
    });
    const text = await response.text();
    console.log(`  HTTP ${response.status}  耗时 ${Date.now() - started}ms`);
    console.log("  返回体: " + text.slice(0, 260).replace(/\s+/g, " "));
    console.log("  结论  : " + verdict(response.status, text));
    if (response.status === 200) {
      console.log("\n👉 把这两行填进 backend/.env：");
      console.log(`   LLM_BASE_URL=${baseUrlRaw}`);
      console.log(`   LLM_MODEL=${model}`);
      process.exit(0);
    }
  } catch (error) {
    console.log(`  异常: ${error.name} - ${error.message}`);
    const cause = error.cause?.code || error.cause?.message;
    if (cause) console.log("  原因: " + cause + (cause === "ENOTFOUND" ? "（域名不存在，地址写错了）" : ""));
  }
}

console.log("\n===== 都失败了怎么办 =====");
console.log("  1. 401/403 → 去看山工作台重新确认「API 密钥」和「接口地址」是不是同一套");
console.log("  2. 404     → 地址可能不带 /v1，或需要 /api/v1；用 --path 手动指定完整路径试");
console.log("  3. 想先跑通别的 → 去 platform.deepseek.com 申请 sk- 开头的 key，地址保持 api.deepseek.com/v1");
process.exit(1);
