// LLM 客户端与成本防线（零依赖 · ESM）
//
// 从 debate.js 拆出来的原因：成本防线有六层开关，和辩驳逻辑混在一起时两者都读不清，
// 而且 debate.js 已经顶到 ~900 行的可读上限。辩驳引擎只依赖「一个 async 函数」这个形状，
// 换模型 / 换供应商 / 接看山算力都只改这一个文件。
//
// 契约：调用方拿到的是 `async ({ system, user }) => string | null`，
// **永不抛错**；任何一层防线触发、超时、网络失败都返回 null，由上层降级到模板。

// LLM 调用计数器：给运营看，防止被脚本刷爆额度。只在进程内累计，不落盘、不含任何密钥。
export const llmStats = { calls: 0, failures: 0, truncated: 0, rejected: 0, queued: 0, lastStatus: "idle" };

// 从环境变量读正整数，非法值退回兜底（不允许 0 或负数把功能意外关死）
function positiveInt(value, fallback) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? Math.floor(number) : fallback;
}

// 把 .env 里的 LLM_* 变成一个可注入的 llm 函数；没有 key 就返回 null（走模板降级）。
// OpenAI 兼容：POST {baseUrl}/chat/completions。
// 成本防线（任何一层触发都直接返回 null → 上层静默降级到模板，绝不抛错）：
//   ① 总闸      LLM_ENABLED=false            一键关掉所有模型调用
//   ② 单次输出  LLM_MAX_TOKENS        默认 200
//   ③ 输入上限  LLM_MAX_PROMPT_CHARS  默认 4000（超长正文截断，防超大 prompt 烧 token）
//   ④ 每分钟    LLM_MAX_CALLS_PER_MINUTE 默认 30
//   ⑤ 进程总量  LLM_MAX_CALLS         默认 300
//   ⑥ 单次超时  LLM_TIMEOUT_MS        默认 8000，abort 后重试 1 次
// 注意：⑥ 只管「单次调用」，一轮的总时间是 debate.js 里的 ROUND_BUDGET_MS 负责的。
export function createLlmFromEnv(env = process.env, { zhihuKey = "" } = {}) {
  const explicit = [env.LLM_API_KEY, env.LLM_BASE_URL, env.LLM_MODEL].some(value => value?.trim());
  const official = !explicit && Boolean(zhihuKey);
  const apiKey = official ? zhihuKey : (env.LLM_API_KEY || "").trim();
  const baseUrl = official ? "https://developer.zhihu.com/v1" : (env.LLM_BASE_URL || "").trim().replace(/\/+$/u, "");
  const model = official ? "zhida-fast-1p5" : (env.LLM_MODEL || "").trim();
  if (!apiKey || !baseUrl || !model) return null;
  if ((env.LLM_ENABLED || "true").trim().toLowerCase() === "false") return null; // ① 总闸
  const timeoutMs = positiveInt(env.LLM_TIMEOUT_MS, 8000);
  const maxTokens = positiveInt(env.LLM_MAX_TOKENS, 200);
  const maxPromptChars = positiveInt(env.LLM_MAX_PROMPT_CHARS, 4000);
  // 官方接口实测有更紧的上游限流（连续几次就 429），所以自己先收一档。
  // 20/分是拍板后的值：一局 16 轮约 24 次调用（主发言 16 + 盟友插话 4 + 批量裁判 4），
  // 压到 10/分必然中途掉模板；20/分配合下面的「排队等位」刚好够一局跑完。
  const maxCallsPerMinute = positiveInt(env.LLM_MAX_CALLS_PER_MINUTE, official ? 20 : 30);
  // 撞限流时最多排队等多久（毫秒）。等太久说明该拒绝，但不能「秒拒」——秒拒会让整轮掉回模板句。
  const queueWaitMs = positiveInt(env.LLM_QUEUE_WAIT_MS, 8000);
  const maxCalls = positiveInt(env.LLM_MAX_CALLS, 300);
  const recent = []; // 最近一分钟的调用时间戳，用于限流

  return async function callLlm({ system, user, temperature = null }) {
    // ⑤ 进程总量上限
    if (llmStats.calls >= maxCalls) {
      llmStats.lastStatus = "budget_exhausted";
      llmStats.rejected += 1;
      return null;
    }
    // ④ 每分钟限流：先排队等位，等太久才拒绝。
    // 为什么排队：一场辩驳是连续调用的，秒拒会让第 11 句开始全部变成模板句（机械感就是这么来的）。
    let waited = 0;
    for (;;) {
      const tick = Date.now();
      while (recent.length > 0 && tick - recent[0] > 60000) recent.shift();
      if (recent.length < maxCallsPerMinute) break;
      const wait = Math.max(50, recent[0] + 60000 - tick);
      if (waited + wait > queueWaitMs) {
        llmStats.lastStatus = "rate_limited";
        llmStats.rejected += 1;
        return null;
      }
      llmStats.queued += 1;
      llmStats.lastStatus = "queued";
      await new Promise((resolve) => setTimeout(resolve, wait));
      waited += wait;
    }
    const now = Date.now();
    // ③ 输入截断：真实帖子正文可达上千字，若被塞进超长文本会放大 token 消耗
    const safeSystem = String(system || "").slice(0, 1200);
    let safeUser = String(user || "");
    if (safeUser.length > maxPromptChars) {
      safeUser = safeUser.slice(0, maxPromptChars);
      llmStats.truncated += 1;
    }
    llmStats.calls += 1;
    recent.push(now);

    // 3 次尝试：首次 + 两次退避重试（429 用 1.5s / 3s，其它错误立刻重试）
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetch(`${baseUrl}/chat/completions`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
            ...(official && { "X-Request-Timestamp": String(Math.floor(Date.now() / 1000)) }),
          },
          ...(official && { redirect: "error" }),
          body: JSON.stringify({
            model,
            ...(official
              ? { stream: false, temperature: Number.isFinite(temperature) ? temperature : 1.05, top_p: 0.9 }
              : { temperature: Number.isFinite(temperature) ? temperature : 0.9, max_tokens: maxTokens }),
            messages: [
              { role: "system", content: safeSystem },
              { role: "user", content: safeUser },
            ],
          }),
          signal: controller.signal,
        });
        if (!response.ok) {
          llmStats.lastStatus = `http_${response.status}`;
          await response.body?.cancel();
          if (official && response.status === 429) {
            // 上游限流是按分钟的：等一会儿再给机会，别让整轮直接掉回模板句。
            // 实测（2026-11）：连续 6 次调用里第 5 次就吃 429，所以这里给两次退避（1.5s / 3s），
            // 总等待 4.5s 仍在单轮 9s 预算内；外层 withDeadline 兜住，等太久那轮会自己降级。
            const waits = [1500, 3000];
            const wait = waits[attempt] ?? 0;
            if (wait > 0) {
              await new Promise((r) => setTimeout(r, wait));
              continue;
            }
            return failClosed();
          }
          if (official && [401, 403].includes(response.status)) return failClosed();
          continue; // 4xx/5xx 重试一次
        }
        const payload = await response.json();
        const text = payload?.choices?.[0]?.message?.content;
        if (typeof text === "string" && text.trim()) {
          llmStats.lastStatus = "ok";
          return text.trim();
        }
      } catch {
        // 超时或网络异常：重试一次后放弃，由调用方降级到模板；不吞掉上层逻辑
      } finally {
        clearTimeout(timer);
      }
    }
    return failClosed();
  };
}

// 调用彻底失败时收尾：记失败数，并把状态标成可读的原因（不抛错，交给上层降级模板）
function failClosed() {
  llmStats.failures += 1;
  if (llmStats.lastStatus === "idle" || llmStats.lastStatus === "ok") llmStats.lastStatus = "call_failed";
  return null;
}

// 进程级共享实例：对话等按需场景用它，保证限流/总量闸门的状态是连续的
let sharedLlm = null;
export function configureZhihuLlm(zhihuKey) {
  sharedLlm = createLlmFromEnv(process.env, { zhihuKey });
}

export function getSharedLlm(env = process.env) {
  if (!sharedLlm) sharedLlm = createLlmFromEnv(env);
  return sharedLlm;
}
