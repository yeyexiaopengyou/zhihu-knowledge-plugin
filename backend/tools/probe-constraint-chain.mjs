// 端到端验「约束」这条链：问卷 → user-stance 给出约束 → 强行开战后约束挂在局上 → 结算汇总能读到。
//
// 用法（先起后端 3000）：
//   node backend/tools/probe-constraint-chain.mjs
//
// 花费：user-stance 1 次 + challenge 1~2 次 + 结算 1 次。

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT_DIR = path.dirname(path.dirname(path.dirname(fileURLToPath(import.meta.url))));
const base = (process.argv.includes("--base") ? process.argv[process.argv.indexOf("--base") + 1] : "http://127.0.0.1:3000").replace(/\/+$/, "");

const payload = JSON.parse(readFileSync(path.join(ROOT_DIR, "web", "real-fuse.json"), "utf8"));
const debate = payload.debate || payload;

// 一份真实形状的问卷（结构化，和 app.js 的 debateUserProfile() 一致）
const profile = {
  topic: "程序员选择公务员还是进击大厂",
  answers: [
    { question: "你最不希望妥协的是什么", options: ["现金流不能断", "不占用太多业余时间"] },
    { question: "你更希望先解决哪个疑问", options: ["能不能边工作边试"] },
    { question: "你现在的准备到哪一步", options: ["还在收集信息"] },
  ],
  customAngles: ["家里有小孩，不能半年没收入"],
  facts: ["手上存款只有 20 万"],
};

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

console.log("===== ① user-stance：问卷 → 角度 + 两侧候选 + 约束 =====");
const stance = await post("/api/debate/user-stance", { debate, profile });
console.log(`  HTTP ${stance.status} · ${stance.ms}ms · ok=${stance.data && stance.data.ok}`);
const constraints = (stance.data && stance.data.constraints) || [];
console.log(`  角度：${stance.data && stance.data.angle}`);
((stance.data && stance.data.options) || []).forEach((row) => console.log(`  候选[${row.side}]：${row.claim}`));
constraints.forEach((row) => console.log(`  约束：${row.text}${row.from ? `（来自「${row.from}」）` : ""}`));
if (!constraints.length) {
  console.error("❌ 没抽出约束：这条链后面就无从验证");
  process.exit(1);
}

console.log("\n===== ② 带着约束强行开战：约束应该挂在局上 =====");
const claim = (stance.data.options && stance.data.options[0] && stance.data.options[0].claim) || "我先保住现在的收入，再考虑要不要考公。";
const started = await post("/api/debate/challenge", { debate, claim, constraints });
console.log(`  HTTP ${started.status} · ${started.ms}ms`);
if (!started.ok) {
  console.error(`  ❌ ${JSON.stringify(started.data).slice(0, 240)}`);
  process.exit(1);
}
const next = started.data.debate;
console.log(`  你的这句：${(next.challengerClaim && next.challengerClaim.claim) || claim}`);
console.log(`  局上的约束：${(next.constraints || []).map((row) => row.text).join(" / ") || "（空）"}`);
console.log(`  第一轮：${(started.data.round && started.data.round.utterance ? started.data.round.utterance.text : "").slice(0, 70)}`);

console.log("\n===== ③ 结算汇总 =====");
const report = await post("/api/debate/constraint-report", { debate: next });
console.log(`  HTTP ${report.status} · ${report.ms}ms · ok=${report.data && report.data.ok} tries=${report.data && report.data.tries}`);
if (report.data && report.data.ok) {
  (report.data.covered || []).forEach((row) => console.log(`  ✓ 第 ${row.seq} 轮 ${row.who}：${row.why}`));
  (report.data.missed || []).forEach((row) => console.log(`  · 第 ${row.seq} 轮 ${row.who}：${row.why}`));
  if (report.data.note) console.log(`  总括：${report.data.note}`);
} else {
  console.log(`  reason=${report.data && report.data.reason}`);
}
