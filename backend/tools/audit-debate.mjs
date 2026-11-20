// AI 辩驳模块 · 一键审核脚本
// 用法：node backend/tools/audit-debate.mjs
// 退出码：0 = 全部通过；1 = 有失败项
// 说明：不依赖 node --test（某些受限环境不允许 spawn 子进程）。只读，不修改任何文件。

const REPO = new URL("../../", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const fs = await import("node:fs");
const path = await import("node:path");

const results = [];
const record = (name, ok, detail = "") => {
  results.push({ name, ok, detail });
  console.log(`${ok ? "✅" : "❌"} ${name}${detail ? `  —— ${detail}` : ""}`);
};

// 子序列判定：frag 的每个字符能按序在 src 中找到
const isSubseq = (frag, src) => {
  let i = 0;
  for (const ch of src) if (i < frag.length && ch === frag[i]) i += 1;
  return i === frag.length;
};

let D;
try {
  D = await import(new URL("../../backend/debate.js", import.meta.url).href);
} catch (error) {
  record("导入 backend/debate.js", false, error.message);
  process.exit(1);
}

// ---------- 1. 静态检查 ----------
const pkg = JSON.parse(fs.readFileSync(path.join(REPO, "backend/package.json"), "utf8"));
const deps = Object.keys(pkg.dependencies || {});
record("零依赖（dependencies 为空）", deps.length === 0, deps.join(",") || "{}");

const src = fs.readFileSync(path.join(REPO, "backend/debate.js"), "utf8");
record("无 console.log", !/console\.log/.test(src));
record("无 require(", !/\brequire\(/.test(src));
record("无密钥痕迹", !/(sk-[A-Za-z0-9]{10}|ghp_[A-Za-z0-9]{10}|\b[0-9a-f]{40}\b)/.test(src));
const lineCount = src.split("\n").length;
record("文件行数 ≤ 1000", lineCount <= 1000, `${lineCount} 行`);

// ---------- 2. cutFragments ----------
const cutCases = [
  { text: "我反对的不是创业，而是借钱创业", mustContain: "反对" },
  { text: "在没现金流的情况下创业很危险", mustContain: "创业" },
  { text: "如果你没有退路，就别借", mustContain: "别借" },
];
let cutOk = true;
let cutDetail = [];
for (const item of cutCases) {
  const result = D.cutFragments(item.text, {});
  const frags = result.fragments || [];
  const subseq = frags.every((f) => isSubseq(f, item.text));
  const compOk = result.completeness > 0 && result.completeness <= 0.4;
  const nonEmpty = frags.length > 0 && frags.every((f) => f.length >= 2);
  const direction = frags.some((f) => f.includes(item.mustContain));
  if (!(subseq && compOk && nonEmpty && direction)) cutOk = false;
  cutDetail.push(`「${item.text.slice(0, 8)}…」→ ${JSON.stringify(frags)} c=${result.completeness}`);
}
record("cutFragments 三例：子序列 + ≤0.4 + 可读方向", cutOk, cutDetail.join(" | "));

// ---------- 3. polishUtterance ----------
const softInput = "其实我觉得这个方案可能不太行，当然你说的也有道理";
const polished = D.polishUtterance(softInput);
record("polishUtterance 输出是输入的子序列", isSubseq(polished.text, softInput), polished.text);
record("polishUtterance 非空", polished.text.length > 0);
record(
  "polishUtterance 不留残句（尾巴不许挂半句）",
  !/[，,、]\s*[道原理由]{1,2}$/.test(polished.text) && polished.text.length >= 4,
  polished.text,
);

// ---------- 4. detectFallacies ----------
const uttText = "要么辞职开店，要么一辈子打工，你自己选。";
const stamps = D.detectFallacies({ text: uttText }, null, {});
const stampLocatable = stamps.every((s) => uttText.includes(s.evidenceText));
record("detectFallacies 能命中虚假两难", stamps.some((s) => s.fallacy === "虚假两难"));
record("detectFallacies 的 evidenceText 均可定位", stampLocatable);

// ---------- 5. 引擎（llm = null）----------
const sample = JSON.parse(fs.readFileSync(path.join(REPO, "data/sample-posts.json"), "utf8"));
const posts = sample.topics[0].posts;
const engine = D.createDebateEngine({ llm: null });
record("引擎在 llm=null 时可用（template 模式）", engine.mode === "template", engine.mode);

let debate;
try {
  debate = engine.createDebate({ posts, sourceContentId: posts[0].contentId, maxGroups: 3 });
  record("createDebate 产出 ≥2 个分身", debate.personas.length >= 2, `${debate.personas.length} 个`);
  const srcOk = debate.personas.every((p) => p.source?.contentId && p.source?.url && p.source?.title && p.source?.summary);
  record("每个分身绑定完整来源（4 字段）", srcOk);
  // 缺口 1：作者公开信息参与分身（只加字段，不改既有逻辑）
  const authorOk = debate.personas.every((p) => p.authorInfo && typeof p.authorInfo.credibilityHint === "string");
  record("每个分身带作者公开信息（authorInfo）", authorOk);
  // 缺口 2：情景入参缺省时行为与改造前一致
  record("不传情景时 debate.scenario 为 null", debate.scenario === null, String(debate.scenario));
  const legacyPrompt = D.buildLlmPrompt(debate.personas[0], { fragments: ["测试碎片"] }, null);
  const scenePrompt = D.buildLlmPrompt(debate.personas[0], { fragments: ["测试碎片"] }, "手里有50万，不敢all in");
  record("不传情景时 prompt 不含「读者处境」", !legacyPrompt.includes("读者处境"));
  record("传情景时 prompt 含「读者处境」", scenePrompt.includes("读者处境"));
  record("normalizeScenario 空值 → null", D.normalizeScenario(null, "") === null);
  record("normalizeScenario 对象+文本 → 拼接", String(D.normalizeScenario({ budget: "50万" }, "不敢all in")).includes("50万"));
} catch (error) {
  record("createDebate 可运行", false, error.message);
}

if (debate) {
  const rounds = [];
  try {
    for (let i = 1; i <= 8; i += 1) rounds.push(await engine.runRound(debate, i));
    record("连跑 8 轮不崩", rounds.length === 8);
  } catch (error) {
    record("连跑 8 轮不崩", false, error.message);
  }

  const compOk = rounds.every((r) => r.received.completeness > 0 && r.received.completeness <= 0.4);
  record("每轮 completeness ∈ (0, 0.4]", compOk);

  const fragNonEmpty = rounds.every((r) => (r.received.fragments || []).length > 0);
  record("每轮碎片非空", fragNonEmpty);

  const evidenceOk = rounds.every((r) => (r.stamps || []).every((s) => r.utterance.text.includes(s.evidenceText)));
  record("每轮印章 evidenceText 可定位", evidenceOk);

  const firstFive = rounds.slice(0, 5);
  const stampCount = firstFive.reduce((sum, r) => sum + (r.stamps || []).length, 0);
  record("模板模式下 5 轮印章 ≤ 2 个（不许滥盖）", stampCount <= 2, `${stampCount} 个`);

  const kinds = new Set(rounds.flatMap((r) => (r.stamps || []).map((s) => s.fallacy)));
  // 早期 bug 是「模板句式自造大量红鲱鱼」，现在印章由模型判定，单一类型可能是对的；
  // 只拦那条具体的失效路径：模板模式却盖出 ≥3 个红鲱鱼。
  const falseRedHerring = engine.mode === "template" && kinds.size === 1 && kinds.has("红鲱鱼") &&
    rounds.reduce((sum, r) => sum + (r.stamps || []).length, 0) >= 3;
  record("没有「模板自造红鲱鱼」的失效路径", !falseRedHerring, [...kinds].join("/") || "无印章");

  const nested = rounds.some((r) => (r.utterance.text.match(/你无非是想说/g) || []).length > 1);
  record("发言里不许模板句式自我嵌套", !nested);

  const fragNested = rounds.some((r) => (r.received.fragments || []).some((f) => (f.match(/你无非是想说/g) || []).length > 1));
  record("碎片里不许模板句式自我嵌套", !fragNested);

  const shortLater = rounds.length >= 7
    ? rounds.slice(6).every((r) => r.utterance.text.length <= rounds[0].utterance.text.length + 10)
    : true;
  record("第 7 轮起发言不比第 1 轮更长", shortLater);
}

// ---------- 6. debate-sample.json ----------
try {
  const ds = JSON.parse(fs.readFileSync(path.join(REPO, "data/debate-sample.json"), "utf8"));
  const ids = new Set(posts.map((p) => p.contentId));
  const okSrc = (ds.personas || []).length >= 2 && (ds.personas || []).every((p) => ids.has(p.source?.contentId));
  record("debate-sample.json 分身来源真实存在", okSrc, `${(ds.personas || []).length} 个分身`);

  let total = 0;
  let ok = true;
  for (const round of ds.rounds || []) {
    for (const stamp of round.stamps || []) {
      total += 1;
      if (!(round.utterance?.text || "").includes(stamp.evidenceText)) ok = false;
    }
  }
  record("debate-sample.json 印章可定位", ok, `${total} 个印章 / ${(ds.rounds || []).length} 轮`);
} catch (error) {
  record("debate-sample.json 可解析", false, error.message);
}

// ---------- 汇总 ----------
const failed = results.filter((r) => !r.ok);
console.log(`\n=========== ${results.length - failed.length}/${results.length} 通过 ===========`);
if (failed.length) {
  console.log("未通过：");
  for (const item of failed) console.log(`  - ${item.name}${item.detail ? `（${item.detail}）` : ""}`);
}
process.exit(failed.length ? 1 : 0);
