// LLM 客户端与成本防线（零依赖 · ESM）
//
// 从 debate.js 拆出来的原因：成本防线有六层开关，和辩驳逻辑混在一起时两者都读不清，
// 而且 debate.js 已经顶到 ~900 行的可读上限。辩驳引擎只依赖「一个 async 函数」这个形状，
// 换模型 / 换供应商 / 接看山算力都只改这一个文件。
//
// 契约：调用方拿到的是 `async ({ system, user }) => string | null`，
// **永不抛错**；任何一层防线触发、超时、网络失败都返回 null，由上层决定如何呈现失败。

// LLM 调用计数器：给运营看，防止被脚本刷爆额度。只在进程内累计，不落盘、不含任何密钥。
export const llmStats = {
  calls: 0, successes: 0, failures: 0, truncated: 0, rejected: 0, queued: 0,
  lastStatus: "idle", model: "", provider: "none",
};

// 从环境变量读正整数，非法值退回兜底（不允许 0 或负数把功能意外关死）
function positiveInt(value, fallback) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? Math.floor(number) : fallback;
}

function nonNegativeInt(value, fallback) {
  if (value === undefined || value === null || String(value).trim() === "") return fallback;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? Math.floor(number) : fallback;
}

// 把 .env 里的 LLM_* 变成一个可注入的 llm 函数；没有 key 就返回 null（走模板降级）。
// OpenAI 兼容：POST {baseUrl}/chat/completions。
// 支持原生多轮 messages 数组（[{ role, content }]），同时向下兼容 { system, user }。
// 成本防线（任何一层触发都直接返回 null → 上层静默降级，绝不抛错）：
//   ① 总闸      LLM_ENABLED=false            一键关掉所有模型调用
//   ② 单次输出  LLM_MAX_TOKENS        默认 450
//   ③ 输入上限  LLM_MAX_PROMPT_CHARS  默认 10000（system 上限 4000）
//   ④ 每分钟    LLM_MAX_CALLS_PER_MINUTE 默认 20（官方）/ 30（外部）+ 平滑最小间隔 1200ms
//   ⑤ 进程总量  LLM_MAX_CALLS         默认 300
//   ⑥ 单次超时  LLM_TIMEOUT_MS        默认 10000，429 阶梯退避 1.8s / 3.2s
export function createLlmFromEnv(env = process.env, { zhihuKey = "" } = {}) {
  const explicit = [env.LLM_API_KEY, env.LLM_BASE_URL, env.LLM_MODEL].some(value => value?.trim());
  const official = !explicit && Boolean(zhihuKey);
  const apiKey = official ? zhihuKey : (env.LLM_API_KEY || "").trim();
  const baseUrl = official ? "https://developer.zhihu.com/v1" : (env.LLM_BASE_URL || "").trim().replace(/\/+$/u, "");
  const model = official ? "zhida-fast-1p5" : (env.LLM_MODEL || "").trim();
  if (!apiKey || !baseUrl || !model) return null;
  if ((env.LLM_ENABLED || "true").trim().toLowerCase() === "false") return null; // ① 总闸
  llmStats.model = model;
  llmStats.provider = official ? "zhihu_official" : "custom_openai";
  const timeoutMs = positiveInt(env.LLM_TIMEOUT_MS, 10000);
  const maxTokens = positiveInt(env.LLM_MAX_TOKENS, 450);
  const maxSystemChars = positiveInt(env.LLM_MAX_SYSTEM_CHARS, 4000);
  const maxPromptChars = positiveInt(env.LLM_MAX_PROMPT_CHARS, 10000);
  const maxCallsPerMinute = positiveInt(env.LLM_MAX_CALLS_PER_MINUTE, official ? 20 : 30);
  const minIntervalMs = nonNegativeInt(env.LLM_MIN_INTERVAL_MS, official ? 1500 : 0);
  const queueWaitMs = positiveInt(env.LLM_QUEUE_WAIT_MS, 10000);
  const maxCalls = positiveInt(env.LLM_MAX_CALLS, 300);
  const recent = []; // 最近一分钟的调用时间戳，用于限流
  let lastFinishedAt = 0;
  // 官方接口单通道串行锁：避免前端同时发 refine + round + prefetch 并发撞穿分钟限流（429）
  let serialChain = Promise.resolve();

  function buildMessages({ system, user, messages }) {
    if (Array.isArray(messages) && messages.length > 0) {
      const normalized = [];
      let totalChars = 0;
      for (const msg of messages) {
        if (!msg || typeof msg !== "object") continue;
        const role = ["system", "user", "assistant"].includes(msg.role) ? msg.role : "user";
        const limit = role === "system" ? maxSystemChars : Math.max(0, maxPromptChars - totalChars);
        if (role !== "system" && limit <= 0) {
          llmStats.truncated += 1;
          break;
        }
        const raw = String(msg.content || "");
        const content = raw.length > limit ? raw.slice(0, limit) : raw;
        if (raw.length > limit) llmStats.truncated += 1;
        if (role !== "system") totalChars += content.length;
        if (content.trim()) normalized.push({ role, content });
      }
      if (normalized.length > 0) return normalized;
    }
    const rawSystem = String(system || "");
    const safeSystem = rawSystem.slice(0, maxSystemChars);
    if (rawSystem.length > maxSystemChars) llmStats.truncated += 1;
    let safeUser = String(user || "");
    if (safeUser.length > maxPromptChars) {
      safeUser = safeUser.slice(0, maxPromptChars);
      llmStats.truncated += 1;
    }
    return [
      { role: "system", content: safeSystem },
      { role: "user", content: safeUser },
    ];
  }

  async function runSingleCall({
    system, user, messages = null, temperature = null, maxTokens: callMaxTokens = null,
    timeoutMs: callTimeoutMs = null, queueWaitMs: callQueueWaitMs = null,
    maxAttempts: callMaxAttempts = null, signal = null,
  }) {
    if (signal?.aborted) return null;
    const effectiveTimeoutMs = positiveInt(callTimeoutMs, timeoutMs);
    const effectiveQueueWaitMs = nonNegativeInt(callQueueWaitMs, queueWaitMs);
    const effectiveMaxAttempts = Math.min(5, positiveInt(callMaxAttempts, 3));
    // ⑤ 进程总量上限
    if (llmStats.calls >= maxCalls) {
      llmStats.lastStatus = "budget_exhausted";
      llmStats.rejected += 1;
      return null;
    }
    // ④ 平滑最小间隔 + 每分钟限流：先排队等位，避免连发触发上游 429
    let waited = 0;
    for (;;) {
      if (signal?.aborted) return null;
      const tick = Date.now();
      while (recent.length > 0 && tick - recent[0] > 60000) recent.shift();
      const pacingWait = minIntervalMs > 0 && lastFinishedAt > 0
        ? Math.max(0, lastFinishedAt + minIntervalMs - tick) : 0;
      const quotaWait = recent.length >= maxCallsPerMinute
        ? Math.max(50, recent[0] + 60000 - tick) : 0;
      const wait = Math.max(pacingWait, quotaWait);
      if (wait <= 0) break;
      if (waited + wait > effectiveQueueWaitMs) {
        llmStats.lastStatus = "rate_limited";
        llmStats.rejected += 1;
        return null;
      }
      llmStats.queued += 1;
      llmStats.lastStatus = "queued";
      await new Promise((resolve) => {
        const timer = setTimeout(done, wait);
        const onAbort = () => done();
        function done() {
          clearTimeout(timer);
          signal?.removeEventListener("abort", onAbort);
          resolve();
        }
        signal?.addEventListener("abort", onAbort, { once: true });
        if (signal?.aborted) done();
      });
      waited += wait;
    }
    if (signal?.aborted) return null;
    const now = Date.now();
    const payloadMessages = buildMessages({ system, user, messages });
    const effectiveMaxTokens = positiveInt(callMaxTokens, maxTokens);
    llmStats.calls += 1;
    recent.push(now);

    try {
      // 默认最多 3 次尝试；长思考调用可传 maxAttempts 降低慢失败后的重复请求。
      for (let attempt = 0; attempt < effectiveMaxAttempts; attempt += 1) {
        if (signal?.aborted) return null;
        const controller = new AbortController();
        const onAbort = () => controller.abort();
        signal?.addEventListener("abort", onAbort, { once: true });
        const timer = setTimeout(() => controller.abort(), effectiveTimeoutMs);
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
                ? { stream: false, temperature: Number.isFinite(temperature) ? temperature : 0.85, top_p: 0.9 }
                : { temperature: Number.isFinite(temperature) ? temperature : 0.85, max_tokens: effectiveMaxTokens }),
              messages: payloadMessages,
            }),
            signal: controller.signal,
          });
          if (!response.ok) {
            llmStats.lastStatus = `http_${response.status}`;
            await response.body?.cancel();
            if (official && response.status === 429) {
              const waits = [2000, 3500, 5000, 8000];
              const retryAfter = response.headers.get("retry-after") || "";
              const retryAfterSeconds = Number(retryAfter);
              const retryAfterDate = Date.parse(retryAfter);
              const retryAfterMs = Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0
                ? retryAfterSeconds * 1000
                : Number.isFinite(retryAfterDate) ? Math.max(0, retryAfterDate - Date.now()) : 0;
              const wait = Math.min(30000, Math.max(waits[attempt] ?? 0, retryAfterMs));
              if (wait > 0 && attempt < effectiveMaxAttempts - 1) {
                await new Promise((resolve) => {
                  const retryTimer = setTimeout(done, wait);
                  const onRetryAbort = () => done();
                  function done() {
                    clearTimeout(retryTimer);
                    signal?.removeEventListener("abort", onRetryAbort);
                    resolve();
                  }
                  signal?.addEventListener("abort", onRetryAbort, { once: true });
                  if (signal?.aborted) done();
                });
                if (signal?.aborted) return null;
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
            llmStats.successes += 1;
            llmStats.lastStatus = "ok";
            return text.trim();
          }
        } catch {
          if (signal?.aborted) return null;
          // 超时或网络异常：重试一次后放弃，由调用方降级；不吞掉上层逻辑
        } finally {
          clearTimeout(timer);
          signal?.removeEventListener("abort", onAbort);
        }
      }
      return failClosed();
    } finally {
      lastFinishedAt = Date.now();
    }
  }

  return async function callLlm(args) {
    if (args?.signal?.aborted) return null;
    if (!official && minIntervalMs <= 0) return runSingleCall(args);
    const run = serialChain.then(() => runSingleCall(args));
    serialChain = run.catch(() => null);
    if (!args?.signal) return run;
    return Promise.race([
      run,
      new Promise((resolve) => {
        if (args.signal.aborted) return resolve(null);
        const onAbort = () => resolve(null);
        args.signal.addEventListener("abort", onAbort, { once: true });
        run.then(
          () => args.signal.removeEventListener("abort", onAbort),
          () => args.signal.removeEventListener("abort", onAbort),
        );
      }),
    ]);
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
