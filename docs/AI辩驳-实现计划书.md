# AI 辩驳 · 实现计划书

> 执行对象：本地 AI 编程助手
> 工作区：`D:\OneDrive\zhihu-knowledge-plugin`
> 配套材料：`docs/AI辩驳-开发工作单.md`（函数级细节）、`docs/AI辩驳-契约.md`（数据结构）
> **本文是阶段级路线，工作单是函数级细节。两份一起看，不要只看一份。**

---

## 0. 你和主 Agent 的分工

| 谁 | 干什么 |
|---|---|
| **你（本地 AI）** | 按本计划书 + 工作单，写代码、写测试、写示例数据 |
| **主 Agent** | 审核你的 diff、接线 `server.js`、跑真实接口验证、提交 git |
| **人类** | 提供密钥、装 node、决定范围 |

**你不需要提交 git。** 改完文件就行，主 Agent 会审核后提交。

---

## 1. 密钥纪律（先读这一节，违反就是事故）

### 1.1 项目里可能有三种密钥，别混

| 变量名 | 干什么 | 谁配 |
|---|---|---|
| `ZHIHU_ACCESS_SECRET` | 读知乎开放平台数据（搜索、回答列表） | 人类 |
| `LLM_API_KEY` | 调大模型（发言、判谬误） | 人类 |
| GitHub PAT | 管仓库 | 人类 |

### 1.2 硬规则

1. **所有密钥只放在 `.env` 文件里**，位置：`D:\OneDrive\zhihu-knowledge-plugin\.env`（后端会自动读，见 `backend/config.js`）
2. **绝对不许**写进：源码、注释、测试、示例 JSON、文档、commit message、`console.log`
3. **绝对不许**把密钥打印出来验证"配好了没有"。要验证就打印 `key.length` 或 `key.slice(0,3) + "***"`
4. **不要向人类索要密钥**。如果 `.env` 不存在或变量为空，**直接走模板降级**，功能照常可用，然后在实现说明里写一句「LLM_API_KEY 未配置，已按降级路径实现」
5. `.gitignore` 已包含 `.env`，不要动它

### 1.3 验证配置是否到位（安全写法）

```js
function llmStatus() {
  const key = process.env.LLM_API_KEY?.trim() || "";
  return key ? { configured: true, hint: `${key.slice(0, 3)}***${key.length}位` } : { configured: false };
}
```

---

## 2. 数据接入：知乎开放接口

### 2.1 读哪些文档

| 文档 | 位置 | 看什么 |
|---|---|---|
| 组内对接说明 | `docs/官方数据接口对接说明.md` | 字段映射 `ContentText → summary` |
| 字段契约 | `docs/原帖数据包.md` | 14 个字段，不许增删 |
| 已有实现 | `backend/official-client.js` | **已经写好了，你直接用，不要重写** |
| 官方原始契约 | `D:\browserdownlord\zhihu-cli-skill\zhihu\references\http-api.md` | 接口签名、错误码（工作区外，能读就读，读不到别猜） |

### 2.2 你能拿到什么

| 想要 | 能不能 | 字段 |
|---|---|---|
| 问题下回答列表 | ✅ | 标题、摘要、作者、赞数、链接 |
| 搜索命中的回答 | ✅ | `ContentText`（可能很长） |
| 别人回答的全文 | ❌ | **没有**。禁止爬取，禁止尝试绕过 |
| 本人全文 | ✅ | 只能自己账号，用不上 |

**结论：你手上的原料就是「标题 + 摘要」。** 一切设计都要按这个前提做。

### 2.3 调用方式

```js
import { createOfficialClient } from "./official-client.js";
import { readConfig } from "./config.js";

const config = readConfig();            // 里面已有 accessSecret
const client = createOfficialClient(config);
const posts = await client.search(query, 10);
```

**不要另写一套 HTTP 请求，也不要改 `official-client.js`。**

---

## 3. 模型接入：OpenAI 兼容

### 3.1 环境变量（在 `readConfig()` 里加 4 个字段）

```bash
LLM_API_KEY=      # 人类负责填，你不问
LLM_BASE_URL=     # 例：https://api.deepseek.com/v1
LLM_MODEL=        # 例：deepseek-chat
LLM_TIMEOUT_MS=8000
```

**没有 `LLM_API_KEY` 时，所有调用点必须直接走模板，不许抛错。**

### 3.2 调用骨架（Node 22 内置 fetch，零依赖）

```js
async function callLlm({ system, user, timeoutMs = 8000 }) {
  const key = process.env.LLM_API_KEY?.trim();
  if (!key) return null;                       // 没配就返回 null，让上层降级
  const base = process.env.LLM_BASE_URL?.trim() || "https://api.deepseek.com/v1";
  const model = process.env.LLM_MODEL?.trim() || "deepseek-chat";

  for (let attempt = 0; attempt < 2; attempt++) {   // 最多 2 次
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), timeoutMs);
    try {
      const res = await fetch(`${base}/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model,
          temperature: 0.9,
          max_tokens: 200,
          messages: [
            { role: "system", content: system },
            { role: "user", content: user },
          ],
        }),
        signal: ac.signal,
      });
      if (!res.ok) continue;                        // 4xx/5xx 重试一次
      const json = await res.json();
      const text = json?.choices?.[0]?.message?.content?.trim();
      if (text) return text;
    } catch {
      // 超时或网络错误：重试一次后放弃
    } finally {
      clearTimeout(timer);
    }
  }
  return null;                                      // 失败一律返回 null
}
```

**注意三点**：

1. `temperature` 高一点（0.8–1.0），因为分身要"吵"，不要平稳
2. `max_tokens` 压到 200，因为发言只有几十字
3. **失败返回 `null`，不抛异常** —— 上层看到 null 就用模板补上

### 3.3 四个 prompt

完整模板在 `docs/AI辩驳-开发工作单.md` 第 9 节，**照抄，不许自己发挥**。要点：

| 编号 | 用途 | 默认 |
|---|---|---|
| P1 | 分身发言 | 开 |
| P2 | 谬误确认 | 开 |
| P3 | 立场分组 | **关**（用规则） |
| P4 | 金句抽取 | **关**（用规则） |

**最重要的一条**：P1 的 prompt 里**只放对方的碎片（fragments），绝不放对方 summary 原文**。
放了就等于让模型理解了对方，误解机制立刻失效。这是产品内核，不是省 token。

---

## 4. 五个里程碑（按顺序做，每个做完停下来等审核）

### M0 · 环境确认（10 分钟）

```bash
node -v          # 必须 ≥ v22
cd backend && node --test    # 现有测试应通过
```

产出：把 node 版本写进实现说明。
**如果 node < 22 或没有 node，停下来，告诉人类装 node。**

### M1 · 纯规则引擎（不联网、不调模型）

产出 `backend/debate.js` 里的这五个函数：

```
clusterPersonas / buildPersona / cutFragments / polishUtterance / detectFallacies
```

验收：

- [ ] 碎片全是原文子串
- [ ] `completeness ≤ 0.2`
- [ ] 「不是A而是B」能被切成「反对A」方向
- [ ] `polishUtterance` 输出是输入的子序列
- [ ] `detectFallacies` 的 `evidenceText` 能在发言里找到
- [ ] **全程没有一次网络请求**

### M2 · 结构组装 + 示例数据

产出：

- `createDebateEngine({ llm = null })`，`llm = null` 时用模板
- `data/debate-sample.json`：3 个 Persona + 4 个 Round + 至少 1 个 stamp

验收：

- [ ] 没 key 也能跑出完整 `Debate`
- [ ] `debate-sample.json` 的 `contentId` 都能在 `sample-posts.json` 里找到
- [ ] 每个 stamp 的 `evidenceText` 真能在该轮发言里找到

### M3 · HTTP 入口（不接线）

产出 `handleDebate(req, res, route, url)`，支持：

```
POST /api/debate/start
POST /api/debate/round
GET  /api/debate/health
```

验收：

- [ ] 请求体超 4KB 返回 413
- [ ] 错误一律 `{ error: { code, message } }`，message 中文
- [ ] **不改 `server.js`**

### M4 · 接真模型（需要人类配好 .env）

产出：把 `callLlm` 挂进 P1、P2，跑一场真实辩论。

验收（把结果写进实现说明）：

- [ ] 一场 3 人 4 轮的调用次数 **≤ 20 次**（超了说明规则筛没做好）
- [ ] 日志里**没有** key、没有完整 prompt
- [ ] 拔掉 `LLM_API_KEY` 再跑一次，仍然出完整结果
- [ ] 把 P1 实际发出的 user 内容打印一次（**隐去 key**），确认里面**只有 fragments，没有对方原文**

### M5 · 接线（主 Agent 做，你不用管）

主 Agent 在 `server.js` 加两行 import + 路由分发。

---

## 5. 文件清单

### 你新建

```
backend/debate.js
backend/test/debate.test.js
data/debate-sample.json
docs/AI辩驳-实现说明.md
```

### 你绝对不许碰

```
backend/server.js      backend/posts-service.js    backend/official-client.js
backend/normalizer.js  backend/config.js           web/ 下所有文件
data/sample-posts.json docs/原帖数据包.md          .env.example  .gitignore
```

`backend/config.js` 是唯一的例外：**需要加 4 个 `LLM_*` 字段**。改的时候只加字段、不动已有逻辑，并在实现说明里单独标出来。

---

## 6. 联调顺序（不要跳）

```
M1 规则引擎（纯本地）
  → M2 结构 + 示例数据（纯本地）
    → M3 HTTP 入口（本地，用 curl 测）
      → M4 真模型（需要 key）
        → M5 接线 → 前端联调
```

**每一层都能单独跑通再做下一层。** 不许"全写完再一起测"。

---

## 7. 常见失败与处理

| 现象 | 原因 | 处理 |
|---|---|---|
| `node: command not found` | 没装 node | 停下来告诉人类 |
| 调用模型一直超时 | base_url 错，或 key 无效 | 检查 `LLM_BASE_URL` 是否以 `/v1` 结尾；打印状态码（不要打印 key） |
| 返回的内容不是 JSON | 模型没守住格式 | `try/catch` 解析，失败就降级；**不要把原始返回直接塞给前端** |
| 碎片不是原文子串 | 用了摘要改写或 `slice` | 改成"只删字符"实现，见工作单 4.3 |
| 两个人越吵越客气 | P1 的 prompt 被加了"请理性讨论"之类 | 删掉，只照抄工作单第 9 节的模板 |
| 调用次数暴涨 | 每个谬误都调 8 次模型 | 规则先筛，没命中直接跳过 |

---

## 8. 提交纪律（给人类和主 Agent 看，你也遵守）

- 你只改文件，**不执行 git**（避免冲突）
- 改完在 `docs/AI辩驳-实现说明.md` 里写清：做了什么、自测哪些过、哪些没跑、需要决策什么
- commit message 格式：`feat(debate): 规则引擎与模板降级`
- **一次只做一层**，做完让别人能跑
