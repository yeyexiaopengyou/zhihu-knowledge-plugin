// 辩驳延迟探测：一轮到底花多少秒，花在哪一步
//
// 用法：
//   node backend/tools/probe-latency.mjs          # 跑 3 轮真实模型
//   node backend/tools/probe-latency.mjs --rounds 5
//   node backend/tools/probe-latency.mjs --template   # 不调模型，只测本地模板那一侧
//
// 只读 .env 与示例数据，不发任何密钥到日志（llmStats 内不含密钥）。
// 目的：把「8 秒跑不出一轮」拆开看——是单次模型太慢，还是一轮串了两次调用。

import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

import { createDebateEngine, createLlmFromEnv, llmStats, buildLlmPrompt } from "../debate.js";
import { buildDebaterSystem, TACTIC_MODULES } from "../fallacies.js";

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

const rounds = Math.max(1, Math.min(Number(argOf("rounds")) || 3, 8));
const templateOnly = process.argv.includes("--template");
const fast = process.argv.includes("--fast");

const { file, cfg } = loadEnv();
const posts = JSON.parse(readFileSync(path.join(ROOT_DIR, "data", "sample-posts.json"), "utf8")).posts;
const llm = templateOnly ? null : createLlmFromEnv({ ...cfg, ...process.env });

console.log("===== 环境 =====");
console.log("  env 文件 : " + (file || "未找到"));
console.log("  模式     : " + (llm ? `llm (${cfg.LLM_MODEL || "?"})` : "template（不调模型）"));
console.log("  盖章方式 : " + (fast ? "fast（规则盖章，1 次调用/轮）" : "model（模型裁判，2 次调用/轮）"));
console.log("  帖子数   : " + posts.length);
console.log("  测的轮数 : " + rounds);

// ① 开场：createDebate 纯规则，应当是个位数毫秒
const engine = createDebateEngine({ llm });
let before = llmStats.calls;
let started = Date.now();
let debate = engine.createDebate({ posts, sourceContentId: posts[0].contentId, maxGroups: 4 });
const startMs = Date.now() - started;
console.log("\n===== ① 开场 /api/debate/start =====");
console.log(`  耗时 ${startMs}ms，分身 ${debate.personas.length} 个，模型调用 ${llmStats.calls - before} 次`);

// ② 单次模型调用多慢（用真实 prompt，冷启动也算进去）
if (llm) {
  console.log("\n===== ② 单次模型调用（1 次）=====");
  started = Date.now();
  const one = await llm({
    system: buildDebaterSystem(TACTIC_MODULES[0]),
    user: buildLlmPrompt(debate.personas[0], {
      fragments: [debate.personas[1]?.quotes?.[0]?.text || "这点"],
      completeness: 0.3,
    }),
  });
  const oneMs = Date.now() - started;
  console.log(`  耗时 ${oneMs}ms，返回 ${one ? String(one).length : 0} 字`);
}

// ── ③ 一轮多慢、串了几次调用
console.log("\n===== ③ 逐轮 =====");
const rows = [];
for (let index = 1; index <= rounds; index += 1) {
  before = llmStats.calls;
  started = Date.now();
  const round = await engine.runRound(debate, index, { fastStamps: fast });
  const ms = Date.now() - started;
  const calls = llmStats.calls - before;
  debate = { ...debate, rounds: [...debate.rounds, round] };
  rows.push({ index, ms, calls, stamps: round.stamps.length, tactic: round.utterance.tactic });
  console.log(
    `  轮 ${index}  ${String(ms).padStart(5)}ms  调用 ${calls} 次  印章 ${round.stamps.length} 个（${round.stampsBy}）  ${round.utterance.tactic}${round.degraded ? "  降级:" + round.degraded.join("/") : ""}`,
  );
}

const totalMs = rows.reduce((sum, row) => sum + row.ms, 0);
const totalCalls = rows.reduce((sum, row) => sum + row.calls, 0);
console.log("\n===== 汇总 =====");
console.log(`  开场        ${startMs}ms`);
if (rows.length > 0) {
  console.log(`  每轮均值    ${Math.round(totalMs / rows.length)}ms（${(totalCalls / rows.length).toFixed(1)} 次调用/轮）`);
  console.log(`  8 轮推算    ${Math.round((totalMs / rows.length) * 8)}ms = ${((totalMs / rows.length) * 8 / 1000).toFixed(1)}s`);
  console.log(`  最慢一轮    ${Math.max(...rows.map((row) => row.ms))}ms`);
}
if (llm) {
  console.log(`  llm 状态    ${llmStats.lastStatus}，失败 ${llmStats.failures}，截断 ${llmStats.truncated}，被限 ${llmStats.rejected}`);
}
console.log("\n提示：一轮 = 1 次「生成发言」+ 1 次「裁判盖章」。想压到 8 秒内，关键是让裁判离开关键路径。");
