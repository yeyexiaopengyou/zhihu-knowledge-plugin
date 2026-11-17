# TOKEN 安全：调用限额与成本防线

> 目的：**保证任何脚本/恶意调用都无法把模型额度刷爆**。所有防线触发时都静默降级到模板，不报错、不崩、不产生费用。

---

## 一、你只需要改一行

切 DeepSeek，`.env` 只改 `LLM_API_KEY` 这一行：

```bash
LLM_API_KEY=sk-你新申请的DeepSeek密钥
LLM_BASE_URL=https://api.deepseek.com/v1      ← 不用动
LLM_MODEL=deepseek-chat                        ← 不用动
```

然后验证：

```cmd
node D:\OneDrive\zhihu-knowledge-plugin\backend\tools\probe-llm.mjs
```

看到 `✅ 通了` 就成。DeepSeek 充 10 元够跑很久（一场 3 人 4 轮约 12 次调用，每次几十 token）。

---

## 二、内置的 6 道成本防线

全部通过环境变量控制，**不配也有安全默认值**。

| # | 防线 | 变量 | 默认 | 作用 |
|---|---|---|---:|---|
| ① | **总闸** | `LLM_ENABLED` | `true` | 设 `false` → 一条模型调用都不发，全部走模板 |
| ② | 单次输出上限 | `LLM_MAX_TOKENS` | 200 | 一次回复最多 200 token，模型无法长篇大论烧钱 |
| ③ | 输入长度上限 | `LLM_MAX_PROMPT_CHARS` | 4000 | 超长 prompt 自动截断，防"塞一万字进上下文"刷 token |
| ④ | 每分钟限流 | `LLM_MAX_CALLS_PER_MINUTE` | 30 | 一分钟最多 30 次，防脚本并发刷 |
| ⑤ | 进程总量上限 | `LLM_MAX_CALLS` | 300 | 后端进程活多久，总共最多 300 次 |
| ⑥ | 单次超时 | `LLM_TIMEOUT_MS` | 8000 | 8 秒没回就 abort，重试 1 次后放弃 |

**任意一层触发 → 直接返回 `null` → 上层降级到模板发言，功能照常可用。**

### 建议的演示期配置（更保守）

```bash
LLM_ENABLED=true
LLM_MAX_TOKENS=150
LLM_MAX_PROMPT_CHARS=2500
LLM_MAX_CALLS_PER_MINUTE=15
LLM_MAX_CALLS=120
LLM_TIMEOUT_MS=8000
```

### 应急：立刻掐断

```bash
LLM_ENABLED=false
```
重启后端即可。**不需要改代码、不需要换 key。**

---

## 三、入参侧的限制（防止用接口本身刷）

| 位置 | 限制 | 为什么 |
|---|---|---|
| `POST /api/debate/round` 的 `index` | **必须是 1–20 的整数** | 每轮都可能触发模型调用，不限制等于开放无限刷 |
| `POST /api/debate/start` 的 `maxGroups` | **夹在 2–6** | 传 1000 会把聚类和后续轮次撑爆 |
| 请求体总大小 | **≤ 256KB** | 超了直接 413，不解析 |
| 单条 prompt | **≤ 4000 字** | 见防线 ③ |
| 分身体发言 | **≤ 200 token** | 见防线 ② |

**这些都是服务端硬校验，前端改不了。**

---

## 四、怎么观察有没有被刷

```cmd
curl.exe -s http://127.0.0.1:3210/api/debate/health
```

返回里多了 `llm` 字段：

```json
{
  "status": "ok",
  "mode": "llm",
  "llm": { "calls": 3, "failures": 0, "truncated": 0, "rejected": 0, "lastStatus": "ok" }
}
```

| 字段 | 含义 |
|---|---|
| `calls` | 本进程累计真实发出的调用数 |
| `failures` | 调用失败次数（超时/网络/HTTP 错误） |
| `truncated` | 输入被截断的次数（说明有人塞超长文本） |
| `rejected` | **被防线拦下的次数**（超限/限流） |
| `lastStatus` | `ok` / `http_401` / `rate_limited` / `budget_exhausted` / `call_failed` |

**判断被刷的信号**：`rejected` 快速增长，或 `lastStatus` 长期是 `rate_limited` / `budget_exhausted`。

---

## 五、实测验证（已跑过）

```
把 LLM_MAX_CALLS 设成 2，连续调用 4 次：

第1次: 状态=http_401        累计calls=1  rejected=0
第2次: 状态=http_401        累计calls=2  rejected=0
第3次: 状态=budget_exhausted 累计calls=2  rejected=1   ← 被拦，没有发出请求
第4次: 状态=budget_exhausted 累计calls=2  rejected=2   ← 被拦，没有发出请求

LLM_ENABLED=false → createLlmFromEnv() 返回 null（一条都不会发）
```

---

## 六、还有哪些地方会产生费用（目前都没有）

| 潜在消耗点 | 现状 |
|---|---|
| 知乎开放接口 | 走比赛额度，不是钱；且已缓存（TTL 300 秒 / 最多 200 条） |
| 模型调用 | **6 道防线**覆盖 |
| 前端 | 零调用，所有请求经后端 |
| 启动时预生成 | 无。引擎延迟初始化，只在真正请求时才建 |

**一句话：除了 `POST /api/debate/round` 会按防线消耗额度，其它地方都不烧钱。**
