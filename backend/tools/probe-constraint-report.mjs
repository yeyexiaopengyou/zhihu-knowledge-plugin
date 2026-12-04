// 验证「结算时的约束视角」：拿一局真实辩驳（web/real-*.json 原样回来，再打 2 轮），
// 带上两条读者约束，走 POST /api/debate/constraint-report，看模型是否只给一份汇总、
// 是否老实按 covered/missed/note 三个字段回，以及耗时。
//
// 用法（先起后端 3000）：
//   node backend/tools/probe-constraint-report.mjs [--src web/real-debate.json] [--out web/real-constraint.json]
//
// 花费：2 轮（每轮 1–2 次模型调用）+ 1 次结算汇总，约 10–25 秒。

import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT_DIR = path.dirname(path.dirname(path.dirname(fileURLToPath(import.meta.url))));

function argOf(name, fallback = "") {
  const index = process.argv.indexOf(`--${name}`);
  return index > -1 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

const base = argOf("base", "http://127.0.0.1:3000").replace(/\/+$/, "");
const srcFile = argOf("src", path.join(ROOT_DIR, "web", "real-debate.json"));
const outFile = argOf("out", path.join(ROOT_DIR, "web", "real-constraint.json"));
// --rounds 0 表示不追加轮次，只拿现有发言测结算汇总（上游 429 时这样最省额度）
const roundsArg = argOf("rounds", "");
const EXTRA_ROUNDS = roundsArg === "" ? 2 : Math.max(0, Number(roundsArg) || 0);

const payload = JSON.parse(readFileSync(srcFile, "utf8"));
const debate = payload.debate || payload;

// 一对真实的读者约束（问卷里选出来的，不是立场）
const constraints = [
  { text: "每月房贷 1.2 万，断供就完蛋", from: "房贷 1.2 万" },
  { text: "三年内必须攒够孩子的学费", from: "攒够学费" },
];

console.log("===== ① 局面 =====");
console.log(`  主问题：${debate.stance?.proposition?.question || debate.topicQuery}`);
console.log(`  已有轮次：${(debate.rounds || []).length}`);
console.log(`  约束：${constraints.map((c) => c.text).join(" / ")}`);

async function post(route, body) {
  const started = Date.now();
  const res = await fetch(`${base}${route}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data, ms: Date.now() - started };
}

console.log(`\n===== ② 再打 ${EXTRA_ROUNDS} 轮攒发言 =====`);
let current = debate;
for (let i = 0; i < EXTRA_ROUNDS; i += 1) {
  const index = (current.rounds || []).length + 1;
  const res = await post("/api/debate/round", { debate: current, index });
  if (!res.ok) {
    console.error(`  第 ${index} 轮失败：HTTP ${res.status} ${JSON.stringify(res.data).slice(0, 200)}`);
    break;
  }
  current = res.data.debate || current;
  const round = res.data.round || {};
  const who = (current.personas || []).find((p) => p.personaId === round.attacker);
  console.log(`  轮 ${index}（${res.ms}ms）${who?.name || round.attacker}：${(round.utterance?.text || "").slice(0, 70)}`);
}
current.constraints = constraints;

console.log(`\n===== ③ 结算汇总（只问一次）=====`);
const res = await post("/api/debate/constraint-report", { debate: current });
console.log(`  HTTP ${res.status} · ${res.ms}ms`);
if (!res.ok) {
  console.error(`  ❌ ${JSON.stringify(res.data).slice(0, 300)}`);
  process.exit(1);
}
const report = res.data;
console.log(`  ok=${report.ok} reason=${report.reason || "-"} from=${report.from || "-"}`);
console.log(`  约束：${(report.constraints || []).join(" / ")}`);
(report.covered || []).forEach((row) => console.log(`  ✓ 第 ${row.seq} 轮 ${row.who}：${row.why}`));
(report.missed || []).forEach((row) => console.log(`  · 第 ${row.seq} 轮 ${row.who}：${row.why}`));
if (report.note) console.log(`  总括：${report.note}`);

writeFileSync(outFile, `${JSON.stringify({
  generatedAt: new Date().toISOString(),
  question: current.stance?.proposition?.question,
  constraints,
  report,
  rounds: (current.rounds || []).map((r) => ({ index: r.index, attacker: r.attacker, text: r.utterance?.text })),
}, null, 2)}\n`, "utf8");
console.log(`\n💾 已写出 ${outFile}`);
