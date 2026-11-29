// 真实链路检查：大模型立场归纳（/api/debate/refine）到底起出什么名字
//
// 用法（先起后端 3000）：
//   node backend/tools/check-refine.mjs --q "手里有50万，要不要辞职去开店？"
//   node backend/tools/check-refine.mjs --snapshot docs/真实检索快照-50万.json
//
// 做的事（和前端一模一样的三步）：
//   ① GET  /api/posts/search  取真实知乎回答
//   ② POST /api/debate/start  开局（规则先给一版标签）
//   ③ POST /api/debate/refine 模型归纳（1 次调用，直接回答主问题）
// 然后并排打印「规则标签 → 模型标签」，并把模型原始回包打出来，方便判断是格式崩了还是内容崩了。
// 只花 1 次模型调用。

import { readFileSync } from "node:fs";

function argOf(name, fallback = "") {
  const index = process.argv.indexOf(`--${name}`);
  return index > -1 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

const base = argOf("base", "http://127.0.0.1:3000").replace(/\/+$/, "");
const query = argOf("q", "手里有 50 万，要不要辞职去开店？");
const snapshotPath = argOf("snapshot", "");

async function getJson(pathAndQuery) {
  const res = await fetch(`${base}${pathAndQuery}`);
  if (!res.ok) throw new Error(`GET ${pathAndQuery} → HTTP ${res.status}`);
  return res.json();
}

async function postJson(pathName, body) {
  const started = Date.now();
  const res = await fetch(`${base}${pathName}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`POST ${pathName} → HTTP ${res.status} ${JSON.stringify(data).slice(0, 300)}`);
  return { data, ms: Date.now() - started };
}

const cleanUrl = (raw) => {
  try {
    const url = new URL(String(raw || ""));
    [...url.searchParams.keys()].filter((k) => k.startsWith("utm_")).forEach((k) => url.searchParams.delete(k));
    return url.toString();
  } catch {
    return String(raw || "");
  }
};

const normalize = (raw) => ({
  contentId: String(raw.contentId || ""),
  title: String(raw.title || ""),
  summary: String(raw.summary || ""),
  url: cleanUrl(raw.url),
  authorName: String(raw.authorName || ""),
  voteUpCount: Number(raw.voteUpCount) || 0,
});

console.log(`\n===== ① 真实检索：${query} =====`);
const search = snapshotPath
  ? JSON.parse(readFileSync(snapshotPath, "utf8"))
  : await getJson(`/api/posts/search?q=${encodeURIComponent(query)}&limit=10`);
const posts = (search.posts || []).map(normalize).filter((p) => p.contentId && p.summary);
console.log(`  命中 ${posts.length} 篇（dataMode=${search.dataMode || "?"}）`);
posts.forEach((p, i) => {
  console.log(`  [${i + 1}] ${p.title.slice(0, 46)}｜${p.summary.length} 字｜${p.authorName || "?"}`);
});
if (posts.length < 2) {
  console.error("\n❌ 真实检索不足 2 篇，无法开局");
  process.exit(1);
}

console.log(`\n===== ② 开局（规则先给标签）=====`);
const started = await postJson("/api/debate/start", {
  posts,
  sourceContentId: posts[0].contentId,
  maxGroups: Number(argOf("groups", "4")) || 4,
});
const before = started.data;
const stance = before.stance || {};
console.log(`  ${started.ms}ms · topicQuery「${before.topicQuery}」`);
console.log(`  主轴：${stance.axis?.left || "?"} ←→ ${stance.axis?.right || "?"}`);
console.log(`  命题：${stance.proposition?.question || "?"}`);
(stance.camps || []).forEach((c, i) => {
  const names = (c.members || []).map((m) => `${m.name || "?"}(${Number(m.voteUpCount) || 0})`).join("、");
  console.log(`  ${String.fromCharCode(65 + i)}｜${c.label}｜成员 ${names}`);
  (c.members || []).slice(0, 2).forEach((m) => {
    console.log(`      原话：${String(m.text || "").replace(/\s+/gu, " ").slice(0, 60)}`);
  });
});

console.log(`\n===== ③ 模型归纳（1 次调用，预算 10s）=====`);
const refined = await postJson("/api/debate/refine", { debate: before });
const after = refined.data.debate || {};
const st2 = after.stance || {};
console.log(`  ${refined.ms}ms · refined=${refined.data.refined}`);

const beforeByCamp = new Map((stance.camps || []).map((c) => [c.campId, c]));
console.log("\n  规则标签  →  模型标签（headline）");
(st2.camps || []).forEach((c, i) => {
  const old = beforeByCamp.get(c.campId);
  const changed = old && old.label !== c.label ? "★" : " ";
  console.log(`  ${changed}${String.fromCharCode(65 + i)} ${String(old?.label || "?").padEnd(14, " ")} → ${c.label}｜${c.headline || c.claim || ""}`);
});
console.log(`\n  主轴：${st2.axis?.left || "?"} ←→ ${st2.axis?.right || "?"}`);
console.log(`  refined=${Boolean(st2.refined)}  ${st2.refined ? "✅ 模型名字已生效" : "⚠️ 模型这轮没给出可用的名字（前端会保留规则标签）"}`);
if (st2.refineRaw) {
  console.log("\n  模型原始回包（前 800 字）：");
  console.log(String(st2.refineRaw).split("\n").map((line) => `    │ ${line}`).join("\n"));
} else {
  console.log("\n  （没有拿到模型回包：超时或调用失败）");
}
