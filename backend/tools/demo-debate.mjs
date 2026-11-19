// 真实辩驳演示：拿一个**真实知乎提问**跑完整 8 轮，并导出 markdown 记录
//
// 用法（先起后端）：
//   node backend/tools/demo-debate.mjs --q "毕业该去大厂还是考公"
//   node backend/tools/demo-debate.mjs --q "要不要辞职去创业" --groups 4 --base http://127.0.0.1:3000
//
// 会做三件事：① 走我们自己的 /api/posts/search 取真实帖（标题/摘要/原帖链接）
//            ② start + 8 轮 round + digest，逐轮打印
//            ③ 把整场写成 markdown（默认 docs/辩驳-真实演示记录.md）
// 注意：这是真实模型调用，一场 8 轮约 16 次调用（约 30 秒、几毛钱以内），别反复刷。

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT_DIR = path.dirname(path.dirname(path.dirname(fileURLToPath(import.meta.url))));

function argOf(name, fallback = "") {
  const index = process.argv.indexOf(`--${name}`);
  return index > -1 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

const base = argOf("base", "http://127.0.0.1:3000").replace(/\/+$/, "");
const query = argOf("q", "毕业该去大厂还是考公");
const maxGroups = Math.min(Math.max(Number(argOf("groups", "4")) || 4, 2), 6);
const roundCount = Math.min(Math.max(Number(argOf("rounds", "8")) || 8, 1), 8);
const outFile = argOf("out", path.join(ROOT_DIR, "docs", "辩驳-真实演示记录.md"));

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
  const data = await res.json();
  if (!res.ok) throw new Error(`POST ${pathName} → HTTP ${res.status} ${JSON.stringify(data).slice(0, 200)}`);
  return { data, ms: Date.now() - started };
}

// 原帖链接去掉 utm 追踪参数：不影响打开，只让导出的文档干净一点
const cleanUrl = (raw) => {
  try {
    const url = new URL(String(raw || ""));
    [...url.searchParams.keys()].filter((key) => key.startsWith("utm_")).forEach((key) => url.searchParams.delete(key));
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

// ① 真实检索（--snapshot 时改用已保存的快照，省检索额度、也不再依赖网络）
console.log(`\n===== ① 检索真实知乎帖：${query} =====`);
const snapshotPath = argOf("snapshot", "");
const search = snapshotPath
  ? JSON.parse(readFileSync(snapshotPath, "utf8"))
  : await getJson(`/api/posts/search?q=${encodeURIComponent(query)}&limit=10`);
if (snapshotPath) console.log(`  （用快照：${snapshotPath}）`);
const posts = (search.posts || []).map(normalize).filter((p) => p.contentId && p.summary);
const rawTags = (search.posts || []).map((p) => (Array.isArray(p.tags) ? p.tags : []));
console.log(`  命中 ${posts.length} 篇（dataMode=${search.dataMode || "?"}）`);
posts.slice(0, 6).forEach((p, i) => {
  console.log(`  [${i + 1}] ${p.title.slice(0, 40)}  —— ${p.authorName || "?"}  摘要 ${p.summary.length} 字  标签[${rawTags[i].join("/") || "无"}]`);
  console.log(`      ${p.url}`);
});
if (posts.length < 2) {
  console.error("\n❌ 真实检索结果不足 2 篇，无法开辩（多半是额度或网络问题）");
  process.exit(1);
}
// --search-only：只看看能搜到什么，不花模型调用
if (process.argv.includes("--search-only")) {
  // --dump：把这次真实检索结果存下来，方便离线调样式（不用反复消耗检索额度）
  const dumpPath = argOf("dump", "");
  if (dumpPath) {
    writeFileSync(dumpPath, `${JSON.stringify({ query, posts }, null, 2)}\n`, "utf8");
    console.log(`\n💾 已保存检索快照：${dumpPath}`);
  }
  console.log("\n（--search-only：到此为止，未调用模型）");
  process.exit(0);
}

// ② 开一场
console.log(`\n===== ② 开场（maxGroups=${maxGroups}）=====`);
const started = await postJson("/api/debate/start", {
  posts,
  sourceContentId: posts[0].contentId,
  maxGroups,
});
let debate = started.data;
console.log(`  ${started.ms}ms · 主题「${debate.topicQuery}」· 分身 ${debate.personas.length} 个`);
debate.personas.forEach((p) => {
  console.log(`  ${p.personaId} ${p.name}｜${p.stanceLabel}｜依据：${p.source.title.slice(0, 30)}`);
  console.log(`     立场句：${p.belief.slice(0, 60)}`);
  console.log(`     不退让：${p.neverYield.slice(0, 40)}  作者：${p.authorInfo?.name || "?"}`);
  console.log(`     原帖：${p.source.url}`);
});
// --start-only：只看到分身和来源，不跑轮次（0 次模型调用，用来先检查长相）
if (process.argv.includes("--start-only")) {
  console.log("\n（--start-only：到此为止，未调用模型）");
  process.exit(0);
}

// ③ 逐轮
console.log(`\n===== ③ 八轮 =====`);
const rounds = [];
for (let index = 1; index <= roundCount; index += 1) {
  const step = await postJson("/api/debate/round", { debate, index });
  const round = step.data.round;
  debate = step.data.debate;
  rounds.push(round);
  const attacker = debate.personas.find((p) => p.personaId === round.attacker);
  const target = debate.personas.find((p) => p.personaId === round.target);
  console.log(`\n  轮 ${index}｜${round.utterance.tactic}｜${step.ms}ms｜印章 ${round.stamps.length}（${round.stampsBy}）`);
  console.log(`    ${attacker?.name} 攻击 ${target?.name}`);
  console.log(`    残缺度 ${round.received.completeness}｜听到的碎片：${round.received.fragments.join(" / ")}`);
  console.log(`    发言：${round.utterance.text}`);
  console.log(`    听成：${round.utterance.guessedClaim}`);
  round.stamps.forEach((s) => console.log(`    印章【${s.fallacy}】${s.evidenceText}`));
  if (round.degraded) console.log(`    ⚠ 降级：${round.degraded.join(" / ")}`);
}

// ④ 收尾
const digest = await postJson("/api/debate/digest", { debate });
console.log(`\n===== ④ 收尾（${digest.ms}ms）=====`);
console.log(`  可收藏记录：${digest.data.sources.length} 个来源 / ${digest.data.stamps.length} 个印章 / ${digest.data.rounds} 轮`);
digest.data.takeaways.forEach((t) => console.log(`  · ${t}`));

// ⑤ 导出 markdown
const lines = [];
lines.push(`# 真实知乎提问 · 一场完整辩驳记录`);
lines.push("");
lines.push(`> 提问：**${debate.topicQuery}**  `);
lines.push(`> 检索词：\`${query}\` · 分身 ${debate.personas.length} 个 · ${rounds.length} 轮  `);
lines.push(`> 生成时间：${new Date().toLocaleString("zh-CN")} · 模型：真实调用（DeepSeek）`);
lines.push("");
lines.push("## 分身与来源帖（每个分身绑定一篇真实帖）");
lines.push("");
for (const p of debate.personas) {
  lines.push(`### ${p.name}｜${p.stanceLabel}`);
  lines.push("");
  lines.push(`- 立场句：${p.belief}`);
  lines.push(`- 绝不退让：${p.neverYield}`);
  lines.push(`- 来源帖：[${p.source.title}](${p.source.url})`);
  lines.push(`- 作者：${p.authorInfo?.name || "未知"}${p.authorInfo?.credibilityHint ? `（${p.authorInfo.credibilityHint}）` : ""}`);
  lines.push(`- 依据：${p.basisNote}`);
  lines.push("");
}
lines.push("## 八轮记录");
lines.push("");
for (const round of rounds) {
  const attacker = debate.personas.find((p) => p.personaId === round.attacker);
  const target = debate.personas.find((p) => p.personaId === round.target);
  lines.push(`### 第 ${round.index} 轮｜${round.utterance.tactic}｜${attacker?.name} → ${target?.name}`);
  lines.push("");
  lines.push(`- 碎片残缺度：**${round.received.completeness}**（只听到 ${round.received.fragments.length} 段碎片）`);
  lines.push(`- 听到的碎片：${round.received.fragments.map((f) => `「${f}」`).join(" ")}`);
  lines.push(`- 重申自己的立场（没退让）：${round.utterance.restatement}`);
  lines.push(`- **发言**：${round.utterance.text}`);
  lines.push(`- 实际听成：${String(round.utterance.guessedClaim || "").replace(/^他听成：/u, "")}`);
  if (round.stamps.length > 0) {
    lines.push(`- 印章：${round.stamps.map((s) => `**【${s.fallacy}】** ${s.evidenceText}`).join("；")}`);
  } else {
    lines.push(`- 印章：无（本轮没抓到明显谬误，合法）`);
  }
  lines.push(`- 盖章方式：${round.stampsBy}${round.degraded ? ` · 降级：${round.degraded.join("/")}` : ""}`);
  lines.push("");
}
lines.push("## 收尾：可收藏记录（给「收藏卡带」）");
lines.push("");
lines.push("### 立场与来源（没被碎片化的原话）");
lines.push("");
for (const s of digest.data.sources) {
  lines.push(`- **${s.name}**｜${s.stanceLabel}：${s.belief}`);
  lines.push(`  - 来源：[${s.sourceTitle || s.source?.title || ""}](${s.sourceUrl || s.source?.url || ""})`);
}
lines.push("");
lines.push("### 抓到的问题");
lines.push("");
if (digest.data.stamps.length === 0) lines.push("- 本场没有盖章");
for (const s of digest.data.stamps) {
  lines.push(`- 第 ${s.round} 轮 **${s.fallacy}**：${s.evidenceText}`);
}
lines.push("");
lines.push("###  Takeaways");
lines.push("");
digest.data.takeaways.forEach((t) => lines.push(`- ${t}`));

writeFileSync(outFile, `${lines.join("\n")}\n`, "utf8");
console.log(`\n📄 已导出：${outFile}`);
