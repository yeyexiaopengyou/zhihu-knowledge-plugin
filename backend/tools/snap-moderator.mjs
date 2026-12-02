// 生成一张「有主持人那一轮」的真实局面，专供截图（不改产品逻辑）。
// 起点是 web/real-debate.json（真实知乎帖 + 真实模型跑出来的 2 轮），再往后打到第 5 轮，
// 第 5 轮主持人会抛一条观众席原话。顺手把「回复谁」那句引用条也带出来。
//
// 用法（先起后端 3000）：node backend/tools/snap-moderator.mjs [--out web/real-moderator.json]

import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT_DIR = path.dirname(path.dirname(path.dirname(fileURLToPath(import.meta.url))));
const base = (process.argv.includes("--base") ? process.argv[process.argv.indexOf("--base") + 1] : "http://127.0.0.1:3000").replace(/\/+$/, "");
const out = process.argv.includes("--out")
  ? process.argv[process.argv.indexOf("--out") + 1]
  : path.join(ROOT_DIR, "web", "real-moderator.json");

const payload = JSON.parse(readFileSync(path.join(ROOT_DIR, "web", "real-debate.json"), "utf8"));
let debate = payload.debate || payload;
let rounds = [...(debate.rounds || [])];

console.log(`起点：${debate.stance?.proposition?.question}（已有 ${rounds.length} 轮）`);
while (rounds.length < 5) {
  const index = rounds.length + 1;
  const started = Date.now();
  const res = await fetch(`${base}/api/debate/round`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ debate: { ...debate, rounds }, index, stampsMode: "fast" }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error(`第 ${index} 轮失败：HTTP ${res.status} ${JSON.stringify(data).slice(0, 200)}`);
    break;
  }
  debate = data.debate || debate;
  rounds = data.debate?.rounds || [...rounds, data.round];
  const round = data.round || {};
  const who = (debate.personas || []).find((p) => p.personaId === round.attacker);
  console.log(`  轮 ${index}（${Date.now() - started}ms）${who?.name || round.attacker}：${(round.utterance?.text || "").slice(0, 60)}`);
  if (round.moderator) console.log(`  主持人：${round.moderator.text}`);
}

const bang = rounds.find((round) => round.moderator);
if (!bang) console.error("⚠️ 没打到主持人那一轮，截图会看不到这张卡");

writeFileSync(out, `${JSON.stringify({
  generatedAt: new Date().toISOString(),
  query: debate.stance?.proposition?.question || "",
  debate: { ...debate, rounds },
  rounds,
}, null, 2)}\n`, "utf8");
console.log(`💾 已写出 ${out}（截图：stage-real.html?src=./${path.basename(out)}）`);
