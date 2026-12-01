// 多轮真实抽样：问卷 → 用户勾选 → 推出的角度/立场。
// 目的：让用户肉眼判断「角度是否来自问卷、立场是否可读可理解」。
//
// 跑法：node backend/tools/probe-user-stance.mjs
// 每个主题：真生成问卷（1 次模型调用）→ 按固定策略挑选项 → POST /api/debate/user-stance（1 次调用）

const base = "http://127.0.0.1:3000";
let token = "";

async function call(path, method, body) {
  const res = await fetch(`${base}/api/v1/topic-context/${path}`, {
    method,
    headers: {
      "X-Zhitan-Client": "questionnaire",
      ...(token && { Authorization: `Bearer ${token}` }),
      ...(body !== undefined && { "Content-Type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`${path} → ${res.status} ${JSON.stringify(data).slice(0, 200)}`);
  return data;
}

async function post(path, body) {
  const res = await fetch(`${base}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`${path} → ${res.status} ${JSON.stringify(data).slice(0, 200)}`);
  return data;
}

// 模拟一个用户的勾选：每题挑第 1 个非「不确定」选项；个别题挑第 2 个，避免千篇一律
function chooseOptions(questionnaire, strategy = (i) => 0) {
  const answers = [];
  questionnaire.questions.forEach((q, index) => {
    const options = (q.options || []).filter((o) => !o.unknown);
    if (!options.length) return;
    const pick = options[Math.min(strategy(index), options.length - 1)];
    answers.push({ question: String(q.title || q.text || ""), options: [pick.label] });
  });
  return answers;
}

const TOPICS = [
  { query: "手里有 50 万，要不要辞职去开店？", strategy: (i) => (i === 0 ? 0 : 1) },
  { query: "AI 会取代程序员吗？", strategy: (i) => (i === 0 ? 1 : 0) },
  { query: "30 岁该不该考研？", strategy: (i) => (i === 0 ? 1 : 0) },
];

const session = await call("session", "POST", {});
token = session.token;
if (!token) {
  console.error("拿不到问卷 session token，后端是否已启动？");
  process.exit(1);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (const topic of TOPICS) {
  console.log(`\n================ 主题：${topic.query} ================`);
  let result = null;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      result = await call("model/resolve", "POST", { query: topic.query });
      break;
    } catch (error) {
      console.log(`  问卷生成失败（第 ${attempt} 次）：`, error.message);
      if (!/429|频繁/.test(error.message)) break;
      await sleep(20000);
    }
  }
  if (!result) continue;
  if (!result.applicable || !result.questionnaire) {
    console.log("  这道题不适用问卷：", result.explanation || "");
    continue;
  }
  const questionnaire = result.questionnaire;
  const answers = chooseOptions(questionnaire, topic.strategy);
  console.log("  【问卷题目】", questionnaire.title);
  questionnaire.questions.forEach((q, index) => {
    const picked = answers.find((item) => item.question === String(q.title || q.text || ""));
    const labels = (q.options || []).filter((o) => !o.unknown).map((o) => o.label);
    console.log(`    ${index + 1}. ${String(q.title || q.text || "").slice(0, 34)}`);
    console.log(`       选项：${labels.join(" / ")}`);
    console.log(`       → 他选：${picked ? picked.options.join("、") : "（跳过）"}`);
  });

  // 保存答案（和前端一致：selections 的 key 是题目 id、value 是选项 id 数组）
  const selections = {};
  questionnaire.questions.forEach((q, index) => {
    const options = (q.options || []).filter((o) => !o.unknown);
    if (!options.length) return;
    selections[q.id] = [options[Math.min(topic.strategy(index), options.length - 1)].id];
  });
  await call("answers", "PUT", {
    topicKey: result.topic.key,
    questionnaireVersion: questionnaire.version,
    expectedRevision: result.context.revision,
    status: "answered",
    selections,
    custom_angles: [],
    skipped: false,
  });

  // 真实检索 + 开局，拿到这道题的主问题
  const search = await fetch(`${base}/api/posts/search?q=${encodeURIComponent(topic.query)}&limit=10`).then((r) => r.json());
  const posts = (search.posts || []).map((p) => ({
    contentId: String(p.contentId || ""), title: String(p.title || ""), summary: String(p.summary || ""),
    url: String(p.url || ""), authorName: String(p.authorName || ""), voteUpCount: Number(p.voteUpCount) || 0,
  })).filter((p) => p.contentId && p.summary);
  if (posts.length < 2) {
    console.log("  检索不足，跳过立场抽样");
    continue;
  }
  const debate = await post("/api/debate/start", { posts, sourceContentId: posts[0].contentId, maxGroups: 4 });

  const profile = {
    topic: String(result.topic.label || "").slice(0, 40),
    answers,
    customAngles: [],
    facts: [],
  };
  await sleep(3000);
  const stance = await post("/api/debate/user-stance", { debate, profile });
  console.log("  【主问题】", debate.stance?.proposition?.question || debate.topicQuery);
  if (!stance.ok) {
    console.log("  【推出结果】ok=false reason=", stance.reason);
    continue;
  }
  console.log("  【角度】", stance.stance.angle || "（空）");
  console.log("  【候选】", (stance.stance.claims || []).map((c, i) => `${i + 1}. ${c}`).join(" ｜ "));
  console.log("  【采用】", stance.stance.claim);
  console.log("  【凭什么】", stance.stance.why, "｜【条件】", stance.stance.cond || "（无）");
  await sleep(6000);
}
