// 验证「强行开战」：拿一场吵不起来的真实数据，让用户当孤胆反方开打。
//
// 用法（先起后端 3000）：
//   node backend/tools/try-challenge.mjs --src web/real-fuse.json --claim "我有独家低成本货源，房租还能谈到七折。"
//
// 做的事：① 读一份真实 debate（snap-real.mjs 产出的）→ ② POST /api/debate/challenge
// → ③ 打印新局面的阵营/分身/排期（1 挑 N）→ ④ 想截图就加 --out web/real-challenge.json
// 花费：1 轮模型调用（主发言 + 裁判批，约 4–9 秒）。

import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT_DIR = path.dirname(path.dirname(path.dirname(fileURLToPath(import.meta.url))));

function argOf(name, fallback = "") {
  const index = process.argv.indexOf(`--${name}`);
  return index > -1 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

const base = argOf("base", "http://127.0.0.1:3000").replace(/\/+$/, "");
const src = argOf("src", path.join(ROOT_DIR, "web", "real-fuse.json"));
const claim = argOf("claim", "我有独家低成本货源，房租还能谈到七折，凭什么不能试？");
const outFile = argOf("out", "");

const payload = JSON.parse(readFileSync(src, "utf8"));
const debate = payload.debate || payload;
console.log(`\n===== ① 开局前：这局原本吵不起来 =====`);
console.log(`  主问题：${debate.stance?.proposition?.question || debate.topicQuery || "?"}`);
console.log(`  stance.ok=${debate.stance?.ok} 分身 ${debate.personas.length} 个`);
((debate.stance?.fuse?.messages) || []).forEach((msg) => console.log(`  熔断原因：${msg}`));

console.log(`\n===== ② 你插一句话，强行开战 =====`);
console.log(`  你的反驳：${claim}`);
const started = Date.now();
const res = await fetch(`${base}/api/debate/challenge`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ debate, claim }),
});
const data = await res.json().catch(() => ({}));
const ms = Date.now() - started;
if (!res.ok) {
  console.error(`\n❌ HTTP ${res.status} ${JSON.stringify(data).slice(0, 300)}`);
  process.exit(1);
}
const next = data.debate;
console.log(`  ${ms}ms · 新一局 ok=${next.stance?.ok} mode=${next.stance?.mode}`);
console.log(`  轴条：${next.stance?.axis}`);
(next.stance?.camps || []).forEach((camp, i) => {
  const names = (camp.memberIds || []).join("、");
  console.log(`  ${String.fromCharCode(65 + i)}｜${camp.label}（${camp.size} 人）成员：${names}`);
});
console.log(`  血条：${JSON.stringify(next.hp)}  轮次上限：${next.roundTotal}`);
const plan = next.roundPlan || [];
console.log(`\n===== ③ 排期（只让共识派打你，你自己出招走「插话」）=====`);
plan.slice(0, 4).forEach((step, i) => {
  const who = next.personas.find((p) => p.personaId === step.attacker);
  console.log(`  轮 ${i + 1}：${who?.name || step.attacker} → ${step.target}`);
});
console.log(`  ……共 ${plan.length} 轮`);

const round = data.round;
if (round) {
  const attacker = next.personas.find((p) => p.personaId === round.attacker);
  console.log(`\n===== ④ 第一句就打回来了（${round.utterance?.tactic || "?"}）=====`);
  console.log(`  ${attacker?.name || round.attacker}：${round.utterance?.text || ""}`);
  console.log(`  印章：${(round.stamps || []).map((s) => s.fallacy).join("、") || "无"}`);
  if (round.hp) console.log(`  血条：${JSON.stringify(round.hp)}`);
}

if (outFile) {
  writeFileSync(outFile, `${JSON.stringify({ generatedAt: new Date().toISOString(), claim, debate: next, rounds: next.rounds || [] }, null, 2)}\n`, "utf8");
  console.log(`\n💾 已写出 ${outFile}（截图：stage-real.html?src=./${path.basename(outFile)}）`);
}
