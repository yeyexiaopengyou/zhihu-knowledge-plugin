// 用**真实知乎帖**跑一场，并把真实数据落成 JSON，给 web/stage-real.html 截图用。
//
// 用法（先起后端 3000）：
//   node backend/tools/snap-real.mjs --q "AI会取代程序员吗？" --rounds 3
//   node backend/tools/snap-real.mjs --q "30岁该不该考研？" --source majority
//
// 每一步都是真实链路：检索 → 开局（规则） → 模型归纳立场（1 次） → N 轮对轰。
// 产物：web/_real-debate.json（含 debate + rounds），然后：
//   chrome --headless --screenshot=docs/screenshots/真实.png "http://127.0.0.1:4321/stage-real.html?freeze=1"
// 调用数：1 次起名 + 每轮约 2 次（主发言 + 裁判批），别反复刷。

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT_DIR = path.dirname(path.dirname(path.dirname(fileURLToPath(import.meta.url))));

function argOf(name, fallback = "") {
  const index = process.argv.indexOf(`--${name}`);
  return index > -1 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

const base = argOf("base", "http://127.0.0.1:3000").replace(/\/+$/, "");
const query = argOf("q", "30岁该不该考研？");
const roundsWanted = Math.min(Math.max(Number(argOf("rounds", "3")) || 3, 1), 16);
const sourceMode = argOf("source", "first");
const outFile = argOf("out", path.join(ROOT_DIR, "web", "_real-debate.json"));

async function getJson(p) {
  const res = await fetch(`${base}${p}`);
  if (!res.ok) throw new Error(`GET ${p} → HTTP ${res.status}`);
  return res.json();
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

const cleanUrl = (raw) => {
  try {
    const url = new URL(String(raw || ""));
    [...url.searchParams.keys()].filter((k) => k.startsWith("utm_")).forEach((k) => url.searchParams.delete(k));
    return url.toString();
  } catch { return String(raw || ""); }
};

const normalize = (raw) => ({
  contentId: String(raw.contentId || ""),
  title: String(raw.title || ""),
  summary: String(raw.summary || ""),
  url: cleanUrl(raw.url),
  authorName: String(raw.authorName || ""),
  voteUpCount: Number(raw.voteUpCount) || 0,
});

console.log(`\n===== ① 检索：${query} =====`);
// 知乎检索接口有当日配额，跑光了就是 rate_or_quota_limited（返回 0 篇）。
// 所以「搜到一次就存下来」，下次 --snapshot 复用，不再依赖当时还有没有额度。
const snapDir = path.join(ROOT_DIR, "backend", "tools", ".snapshots");
const snapFile = path.join(snapDir, `${query.replace(/[\\/:*?"<>|\s]+/gu, "_").slice(0, 40)}.json`);
const snapshotPath = argOf("snapshot", "");
let search = null;
if (snapshotPath) {
  search = JSON.parse(readFileSync(snapshotPath, "utf8"));
  console.log(`  （用快照 ${snapshotPath}）`);
} else if (!process.argv.includes("--no-cache")) {
  try {
    search = JSON.parse(readFileSync(snapFile, "utf8"));
    console.log(`  （用本地快照 ${path.relative(ROOT_DIR, snapFile)}）`);
  } catch { search = null; }
}
if (!search) search = await getJson(`/api/posts/search?q=${encodeURIComponent(query)}&limit=10`);
const posts = (search.posts || []).map(normalize).filter((p) => p.contentId && p.summary);
console.log(`  命中 ${posts.length} 篇`);
if (search.meta && search.meta.fallbackReason) console.log(`  ⚠️ 上游降级：${search.meta.fallbackReason}（知乎检索额度可能用光了）`);
if (posts.length >= 2 && !snapshotPath) {
  try {
    mkdirSync(snapDir, { recursive: true });
    writeFileSync(snapFile, `${JSON.stringify(search, null, 2)}\n`, "utf8");
  } catch { /* 存不上就算了，不影响截图 */ }
}
if (posts.length < 2) { console.error("❌ 不足 2 篇"); process.exit(1); }

// --source majority：把「回答最集中的那道题」里的一篇当帖主。
// 真实 App 里帖主是用户点开的那一篇；这里只是为了截一张「同题 4 人」的图。
function pickSource() {
  if (sourceMode !== "majority") return posts[0];
  const key = (s) => String(s || "").replace(/[\s？?！!。，,、；;：:（）()【】\[\]《》"]+/gu, "");
  const tally = new Map();
  posts.forEach((p) => tally.set(key(p.title), (tally.get(key(p.title)) || 0) + 1));
  const top = [...tally.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  return posts.find((p) => key(p.title) === top) || posts[0];
}
const source = pickSource();
console.log(`  帖主：${source.title.slice(0, 40)}｜${source.authorName}`);

console.log(`\n===== ② 开局 =====`);
const started = await postJson("/api/debate/start", { posts, sourceContentId: source.contentId, maxGroups: 4 });
let debate = started.data;
console.log(`  ${started.ms}ms ok=${debate.stance?.ok} camps=${(debate.stance?.camps || []).length} personas=${debate.personas.length}`);
console.log(`  主问题：《${debate.stance?.proposition?.question || debate.topicQuery}》`);
(debate.stance?.camps || []).forEach((c, i) => console.log(`  ${i + 1}. ${c.label}（${c.size} 人）`));
if (!debate.stance?.ok) {
  console.log(`  熔断：${(debate.stance?.fuse?.messages || []).join(" / ")}`);
  console.log("  （这场吵不起来，仍然把散场卡的样子截下来）");
}

let refined = null;
if (debate.stance?.ok) {
  console.log(`\n===== ③ 模型归纳立场（1 次调用）=====`);
  const step = await postJson("/api/debate/refine", { debate });
  debate = step.data.debate;
  refined = { ok: step.data.refined, ms: step.ms, raw: debate.stance?.refineRaw || "" };
  console.log(`  ${step.ms}ms refined=${step.data.refined}`);
  (debate.stance.camps || []).forEach((c, i) => console.log(`  ${i + 1}. ${c.label}｜${c.headline}`));
  console.log(`  轴条：${debate.stance.axis}`);
  if (refined.raw) console.log(`  原始回包：${refined.raw.replace(/\s+/g, " ").slice(0, 200)}`);
}

const rounds = [];
if (debate.stance?.ok) {
  console.log(`\n===== ④ ${roundsWanted} 轮对轰 =====`);
  for (let index = 1; index <= roundsWanted; index += 1) {
    const step = await postJson("/api/debate/round", { debate, index });
    debate = step.data.debate;
    const round = step.data.round;
    rounds.push(round);
    const who = debate.personas.find((p) => p.personaId === round.attacker)?.name || "?";
    console.log(`  轮 ${index}｜${step.ms}ms｜${who}｜${String(round.utterance?.text || "").slice(0, 46)}`);
  }
}

const payload = {
  generatedAt: new Date().toISOString(),
  query,
  source: { contentId: source.contentId, title: source.title, authorName: source.authorName, url: source.url },
  refined,
  debate,
  rounds,
};
writeFileSync(outFile, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
console.log(`\n💾 已写出 ${outFile}`);
console.log(`   截图：http://127.0.0.1:4321/stage-real.html?freeze=1&theme=arcade`);
