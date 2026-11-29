// 真实主界面调用链的端到端核验（不走预览页、不用假数据）
//
// 用法（先起后端）：
//   node backend/tools/audit-e2e.mjs --q "30岁有50万存款，该辞职创业还是继续打工？"
//
// 做的事和用户在界面上点「发起辩驳」完全一样：
//   ① GET  /api/posts/search      真实知乎回答（走 posts-service，带内存缓存）
//   ② POST /api/debate/start      开局（stance-plan 管线，0 次模型调用）
//   ③ POST /api/debate/refine     模型归纳阵营观点（1 次调用）
//   ④ POST /api/debate/round ×N   真实对轰（每轮主发言 + 批量裁判）
// 然后把「前端真正拿到手的字段」原样打出来：stance / hp / roundTotal / roundPlan / 前 2 轮发言。

import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT_DIR = path.dirname(path.dirname(path.dirname(fileURLToPath(import.meta.url))));

function argOf(name, fallback = "") {
  const index = process.argv.indexOf(`--${name}`);
  return index > -1 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

const base = argOf("base", "http://127.0.0.1:3000").replace(/\/+$/, "");
const query = argOf("q", "30岁有50万存款，该辞职创业还是继续打工？");
const roundsWanted = Math.min(Math.max(Number(argOf("rounds", "2")) || 2, 1), 4);
const outFile = argOf("out", path.join(ROOT_DIR, "docs", "端到端核验.json"));

const cleanUrl = (raw) => {
  try {
    const url = new URL(String(raw || ""));
    [...url.searchParams.keys()].filter((k) => k.startsWith("utm_")).forEach((k) => url.searchParams.delete(k));
    return url.toString();
  } catch { return String(raw || ""); }
};

async function getJson(p) {
  const res = await fetch(`${base}${p}`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`GET ${p} → HTTP ${res.status}`);
  return data;
}

async function postJson(p, body) {
  const started = Date.now();
  const res = await fetch(`${base}${p}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`POST ${p} → HTTP ${res.status} ${JSON.stringify(data).slice(0, 240)}`);
  return { data, ms: Date.now() - started };
}

console.log(`\n===== ① 真实检索：${query} =====`);
const search = await getJson(`/api/posts/search?q=${encodeURIComponent(query)}&limit=10`);
const posts = (search.posts || []).map((raw) => ({
  contentId: String(raw.contentId || ""),
  title: String(raw.title || ""),
  summary: String(raw.summary || ""),
  url: cleanUrl(raw.url),
  authorName: String(raw.authorName || ""),
  voteUpCount: Number(raw.voteUpCount) || 0,
})).filter((p) => p.contentId && p.summary);
console.log(`  命中 ${posts.length} 篇${search.meta?.fallbackReason ? `（⚠️ 上游降级：${search.meta.fallbackReason}）` : ""}`);
posts.slice(0, 6).forEach((p, i) => console.log(`  [${i + 1}] ${p.title.slice(0, 40)}｜${p.summary.length} 字｜赞 ${p.voteUpCount}｜${p.authorName}`));
if (posts.length < 2) { console.error("❌ 真实检索不足 2 篇，跑不了"); process.exit(1); }

// 帖主 = 用户点开的那一篇。这里取「回答最集中的那道题」里赞最高的那篇，
// 因为一次检索会捞回相近几道题的答案（真实主界面里帖主由用户点选）。
const keyOf = (s) => String(s || "").replace(/[\s？?！!。，,、；;：:（）()【】\[\]《》"]+/gu, "");
const tally = new Map();
posts.forEach((p) => tally.set(keyOf(p.title), (tally.get(keyOf(p.title)) || 0) + 1));
const topTitle = [...tally.entries()].sort((a, b) => b[1] - a[1])[0][0];
const sameQuestion = posts.filter((p) => keyOf(p.title) === topTitle).sort((a, b) => b.voteUpCount - a.voteUpCount);
const source = sameQuestion[0] || posts[0];
console.log(`\n  帖主：${source.title}｜${source.authorName}`);

console.log(`\n===== ② 开局 /api/debate/start（0 次模型调用）=====`);
const started = await postJson("/api/debate/start", { posts, sourceContentId: source.contentId, maxGroups: 4 });
let debate = started.data;
const stance = debate.stance || {};
console.log(`  ${started.ms}ms · ok=${stance.ok} · mode=${stance.mode} · 分身 ${debate.personas.length} · roundTotal=${debate.roundTotal} · roundPlan ${(debate.roundPlan || []).length} 步`);
console.log(`  主问题：《${stance.proposition?.question}》`);
console.log(`  争议锚点：${stance.axis || "（空）"}`);
console.log(`  阵营：`);
(stance.camps || []).forEach((camp, i) => {
  console.log(`    ${String.fromCharCode(65 + i)} ${camp.campId}｜${camp.label}｜headline=${camp.headline}｜kind=${camp.kind}｜size=${camp.size}`);
  console.log(`       发言人原话（证据）：${String(camp.quote || "").slice(0, 60) || "（无）"}`);
});
if (stance.fuse) console.log(`  ⚠️ 熔断：${stance.fuse.codes.join(",")} — ${stance.fuse.messages.join(" / ")}`);
console.log(`  血条初始：${JSON.stringify(debate.hp)}`);
console.log(`  排期前 4 步：${JSON.stringify((debate.roundPlan || []).slice(0, 4))}`);

if (!stance.ok) {
  console.log("\n（这局熔断，按产品逻辑应该显示共识页，不该有轮次）");
  writeFileSync(outFile, `${JSON.stringify({ query, search: { returned: posts.length }, debate }, null, 2)}\n`, "utf8");
  process.exit(0);
}

console.log(`\n===== ③ 阵营观点 /api/debate/refine（1 次模型调用）=====`);
const refined = await postJson("/api/debate/refine", { debate });
debate = refined.data.debate;
console.log(`  ${refined.ms}ms · refined=${refined.data.refined}`);
(debate.stance.camps || []).forEach((camp, i) => {
  console.log(`    ${String.fromCharCode(65 + i)} ${camp.label}｜headline=${camp.headline}`);
});
console.log(`  锚点：${debate.stance.axis}`);
if (debate.stance.refineRaw) console.log(`  模型原始回包：${String(debate.stance.refineRaw).replace(/\s+/g, " ").slice(0, 160)}`);

console.log(`\n===== ④ 真实对轰 ${roundsWanted} 轮 =====`);
const rounds = [];
for (let index = 1; index <= roundsWanted; index += 1) {
  const step = await postJson("/api/debate/round", { debate, index });
  debate = step.data.debate;
  const round = step.data.round;
  rounds.push(round);
  const attacker = debate.personas.find((p) => p.personaId === round.attacker);
  const target = debate.personas.find((p) => p.personaId === round.target);
  console.log(`\n  轮 ${index}｜${step.ms}ms｜${attacker?.name || round.attacker}（${attacker?.camp || "?"}） → ${target?.name || round.target}`);
  console.log(`    引用碎片：${(round.received?.fragments || []).join(" / ") || "（空）"}`);
  console.log(`    发言：${round.utterance?.text || ""}`);
  console.log(`    战术：${round.utterance?.tactic}｜盖章：${round.stampsBy}${(round.stamps || []).length ? " " + round.stamps.map((s) => s.fallacy).join("/") : ""}`);
  if (round.retroStamps?.length) console.log(`    补章：${JSON.stringify(round.retroStamps.map((r) => ({ index: r.index, attacker: r.attacker, f: r.stamps.map((s) => s.fallacy) })))}`);
  if (round.hp) console.log(`    血条：${JSON.stringify(round.hp)}${round.hpDelta ? " Δ" + JSON.stringify(round.hpDelta) : ""}`);
  if (round.moderator) console.log(`    主持人：${round.moderator.text}`);
}

const payload = {
  generatedAt: new Date().toISOString(),
  query,
  search: { returned: posts.length, fallbackReason: search.meta?.fallbackReason || null },
  start: { ms: started.ms, roundTotal: debate.roundTotal, roundPlanLen: (debate.roundPlan || []).length },
  refine: { ms: refined.ms, refined: refined.data.refined, raw: debate.stance.refineRaw || "" },
  stance: debate.stance,
  hp: debate.hp,
  hpMax: debate.hpMax,
  stampDamage: debate.stampDamage,
  roundTotal: debate.roundTotal,
  roundPlan: (debate.roundPlan || []).slice(0, 4),
  personas: debate.personas.map((p) => ({ personaId: p.personaId, name: p.name, campId: p.campId, camp: p.camp, headline: p.headline })),
  rounds: rounds.map((r) => ({
    index: r.index, attacker: r.attacker, target: r.target,
    fragments: r.received?.fragments, text: r.utterance?.text,
    tactic: r.utterance?.tactic, stampsBy: r.stampsBy,
    stamps: (r.stamps || []).map((s) => s.fallacy), retroStamps: r.retroStamps || null, hp: r.hp || null,
  })),
};
writeFileSync(outFile, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
console.log(`\n💾 完整核验数据：${outFile}`);
