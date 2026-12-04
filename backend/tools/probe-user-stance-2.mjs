// 只验「立场抽取」这一步：用**真实生成过的问卷**（题目 + 我们勾的选项）直接喂给 user-stance，
// 不再重复调问卷生成，避开模型限流。
//
// 用法：node backend/tools/probe-user-stance-2.mjs

import { readFileSync, existsSync } from "node:fs";

const base = "http://127.0.0.1:3000";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function postJson(path, body) {
  const res = await fetch(`${base}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`${path} → ${res.status} ${JSON.stringify(data).slice(0, 200)}`);
  return data;
}

async function searchPosts(query) {
  const res = await fetch(`${base}/api/posts/search?q=${encodeURIComponent(query)}&limit=10`);
  const data = await res.json();
  return (data.posts || []).map((p) => ({
    contentId: String(p.contentId || ""), title: String(p.title || ""), summary: String(p.summary || ""),
    url: String(p.url || ""), authorName: String(p.authorName || ""), voteUpCount: Number(p.voteUpCount) || 0,
  })).filter((p) => p.contentId && p.summary);
}

// 三道题用的问卷，都是后端真实生成过的（原样抄下来，只换勾选）
const CASES = [
  {
    query: "手里有 50 万，要不要辞职去开店？",
    topic: "50万辞职开店",
    answers: [
      { question: "关注重点", options: ["资金安全与回本周期"] },
      { question: "核心议题", options: ["辞职前副业试水与验证方式"] },
      { question: "信源对比视角", options: ["行业经营与财务测算资料"] },
    ],
  },
  {
    query: "AI 会取代程序员吗？",
    topic: "AI取代程序员",
    debateFile: "web/real-debate.json",
    answers: [
      { question: "关注重点", options: ["职业岗位数量变化"] },
      { question: "核心议题", options: ["初级与资深程序员差异"] },
      { question: "信源对比视角", options: ["招聘数据与行业统计"] },
    ],
  },
  {
    query: "30 岁该不该考研？",
    topic: "30岁考研",
    snapshot: "backend/tools/.snapshots/30岁该不该考研？.json",
    answers: [
      { question: "关注重点", options: ["时间与机会成本"] },
      { question: "核心议题", options: ["脱产或在职备考的现实约束"] },
      { question: "信源对比视角", options: ["在读或毕业研究生经历分享"] },
    ],
  },
];

for (const item of CASES) {
  console.log(`\n================ ${item.topic} ================`);
  let debate = null;
  if (item.debateFile && existsSync(item.debateFile)) {
    debate = JSON.parse(readFileSync(item.debateFile, "utf8")).debate;
  } else if (item.snapshot && existsSync(item.snapshot)) {
    const snap = JSON.parse(readFileSync(item.snapshot, "utf8"));
    const posts = (snap.posts || []).map((p) => ({
      contentId: String(p.contentId || ""), title: String(p.title || ""), summary: String(p.summary || ""),
      url: String(p.url || ""), authorName: String(p.authorName || ""), voteUpCount: Number(p.voteUpCount) || 0,
    })).filter((p) => p.contentId && p.summary);
    debate = await postJson("/api/debate/start", { posts, sourceContentId: posts[0].contentId, maxGroups: 4 });
  } else {
    const posts = await searchPosts(item.query);
    if (posts.length < 2) { console.log("  检索不足，跳过"); continue; }
    debate = await postJson("/api/debate/start", { posts, sourceContentId: posts[0].contentId, maxGroups: 4 });
  }
  const question = (debate.stance && debate.stance.proposition && debate.stance.proposition.question) || debate.topicQuery;
  console.log("  【主问题】", question);
  item.answers.forEach((a) => console.log(`  【问卷】${a.question} → 他选：${a.options.join("、")}`));

  let stance = null;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    stance = await postJson("/api/debate/user-stance", { debate, profile: { topic: item.topic, answers: item.answers, customAngles: [], facts: [] } });
    if (stance.ok) break;
    console.log(`  第 ${attempt} 次未成：${stance.reason}，等 25s 重试`);
    await sleep(25000);
  }
  if (!stance || !stance.ok) {
    console.log("  【结果】未推出：", stance && stance.reason);
    continue;
  }
  console.log("  【角度】", stance.stance.angle || "（空）");
  console.log("  【候选】", (stance.stance.claims || []).map((c, i) => `${i + 1}. ${c}`).join(" ｜ "));
  console.log("  【采用】", stance.stance.claim);
  console.log("  【凭什么】", stance.stance.why || "（无）", "｜【条件】", stance.stance.cond || "（无）");
  await sleep(20000);
}
