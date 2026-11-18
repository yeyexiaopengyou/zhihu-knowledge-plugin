# AI 辩驳 · 接口与数据契约

> 负责人：AI 辩驳模块
> 依赖：`docs/原帖数据包.md` 的字段（**不新造字段**）
> 状态：草案，待组内确认第 6 节三个问题后定稿

## 1. 这个模块做什么

用户在**工作台**里点进一篇帖子后，可以发起一场辩驳：

- 从当前主题里取 **3–5 个立场不同**的分身（上游已经分好组，见 `data/sample-posts.json` 的 `contrasts`）
- 让它们互相攻击 **若干轮**
- 每个分身**必须绑定一篇来源帖**：`contentId` + `title` + `summary` + `url`，任意时刻可点回原帖
- 结束后交出一份**聊天记录**（`Debate`），供收藏卡带模块做「用户勾选 → 总结 → 小卡」

## 2. 三条硬约束（不可协商）

1. **每个分身必须绑定来源**。没有 `source.contentId / title / summary / url` 的分身一律不生成。这是本模块的产品底线，也是最容易被问倒的地方。
2. **不使用全文**。只用官方返回的标题与摘要，加上同主题其他帖子的摘要。不爬全文、不打包某位答主的主页、不在卡片里展示一字不差的全文；需要看原文时点 `source.url`。
3. **不发明字段**。所有帖子字段沿用 `POST_FIELDS` 白名单，见 `backend/normalizer.js`。

## 3. 数据结构

### 3.1 `Persona`（分身）

```json
{
  "personaId": "p1",
  "name": "显示名",
  "source": {
    "contentId": "sample-answer-001",
    "title": "手里有 50 万，要不要辞职去开店？",
    "summary": "开门店的门槛不是 50 万本身……",
    "url": "https://www.zhihu.com/"
  },
  "stanceLabel": "先把退路和账算清，再谈辞职",
  "belief": "核心信念，一句话",
  "neverYield": "绝不退让的那一条，只许一条",
  "quotes": [{ "text": "原文句子", "from": "summary" }]
}
```

**校验规则（后端必须做）**

| 字段 | 规则 |
|---|---|
| `source.contentId` | 必填，且必须属于本次 `contrasts` 的 `sourceIds` |
| `source.summary` | 必须是该 post 的 `summary` 原文，不许改写 |
| `source.url` | 必须能通过 `safeUrl` 校验 |
| `belief` | 非空，一句话 |
| `neverYield` | **只允许一条**，多则拒绝 |
| `quotes[].text` | 必须是 `source.summary` 的子串（去标点后匹配），否则丢弃该条 |

### 3.2 `Debate`（一场辩驳）

```json
{
  "debateId": "d_0001",
  "topicQuery": "手里有 50 万，要不要辞职去开店？",
  "sourceContentId": "sample-answer-001",
  "personas": ["…Persona[]"],
  "rounds": ["…Round[]"],
  "state": "in_progress",
  "createdAt": "2026-12-05T10:00:00+08:00"
}
```

`state` 取值：`in_progress` / `interrupted`。
**不做胜负判定**，没有「谁赢了」，结束就叫中断（UI 词：`中断中`）。

### 3.3 `Round`（一轮）

```json
{
  "index": 1,
  "attacker": "p1",
  "target": "p2",
  "received": {
    "completeness": 0.08,
    "fragments": ["我反对创业", "别借"]
  },
  "utterance": {
    "text": "你自己都说创业是送死。",
    "guessedClaim": "他听成：所有人都别创业",
    "restatement": "借钱创业就是赌命。"
  },
  "stamps": [
    {
      "fallacy": "稻草人",
      "evidenceText": "你自己都说创业是送死",
      "confirmed": true
    }
  ],
  "stampsBy": "model"
}
```

`stampsBy`（`"model"` / `"rule"`）与可选的 `degraded`（只在降级时出现）见第 4 节。

**校验规则**

| 字段 | 规则 |
|---|---|
| `received.fragments` | 每条必须是 `target` 上次发言的**子序列**（只能靠删字符得到，可跳删、不可新增/替换/换序；证明是切出来的，不是编的） |
| `received.completeness` | `0 < completeness ≤ 0.4`，默认 0.08。**短句例外**：原文不足 20 字时，允许保留一个可独立成句的片段（此时 completeness 可达 0.4） |
| `utterance.guessedClaim` | 必填，「他听成的版本」 |
| `utterance.restatement` | 必填，重申自己立场 |
| `stamps[].evidenceText` | 必须是本次 `utterance.text` 的子串 |
| `stamps[].fallacy` | 只能取第 5 节的 8 个名字 |

### 3.4 与「收藏卡带」的交接

辩驳结束，把 `Debate` 原样交出即可。**不要**在这边做总结、不要做小卡——那是收藏卡带模块的事，而且要等用户勾选完才能总结。

### 3.5 「依据来自哪篇」：`Persona.basisNote`

README 硬要求「AI 帖主：根据当前帖摘要和作者公开信息生成分身，并**说明依据来自哪篇**」。

```json
{
  "basisNote": "依据《别急着辞职创业,先做完这件事再说 - 知乎》——作者「知乎用户伟」的这篇回答，取其中「每天都有人问：想创业，要不要先辞职…」及后续句子提炼。"
}
```

句式固定为：`依据《标题》——作者「名字」的这篇回答，取其中「首句前 24 字…」及后续句子提炼。`
用户据此可以点回原帖核对，评委问「你凭什么这么说」时有据可依。

### 3.6 交接给「收藏卡带」的 `Digest`

一场辩驳结束（或用户中途停下），调 `POST /api/debate/digest` 得到一份可勾选收藏的记录。

```json
{
  "debateId": "d_xxx",
  "topicQuery": "手里有 50 万，要不要辞职去开店？",
  "rounds": 4,
  "sources": [
    {
      "personaId": "p1", "name": "甲方", "stanceLabel": "先别辞",
      "contentId": "…", "title": "…", "url": "…",
      "basisNote": "依据《…》——作者「…」…",
      "keptQuotes": ["原文子串 1", "原文子串 2"],
      "belief": "…", "neverYield": "…"
    }
  ],
  "stamps": [{ "round": 1, "personaId": "p1", "fallacy": "稻草人", "evidenceText": "…" }],
  "standpoints": [{ "round": 1, "personaId": "p1", "tactic": "复述再打", "restatement": "…" }],
  "takeaways": ["…这场辩驳涉及 3 个立场…", "…最常见的谬误是「稻草人」（2 次）…", "以上只是把话说清楚后的原样并列，谁对谁错仍需你自己判断"]
}
```

**设计要点（按产品定义）**：

1. **`sources.keptQuotes` 是全场失真最低的材料** —— 它们是**未经碎片化**的原文子串，代表「这个立场原本是怎么说的」。辩驳里被切碎、被曲解的内容不进这里。
2. **`stamps` 是本场被判定出的逻辑谬误** —— 谁在第几轮、用哪句话、被盖了什么章。
3. **`takeaways` 是「讨论这么多观点之后得到的新东西」** —— 由规则提炼，**不编造**：立场清单、交锋轮次与谬误统计、最常见谬误、双方真正没谈拢的地方，最后一句必须提醒「谁对谁错仍需你自己判断」。
4. 收藏卡带拿到 `Digest` 后，由**用户先勾选**要保留的部分，再总结成小卡 —— 这一步在收藏卡带模块做，不在辩驳模块做。

### 3.7 情景问卷入参（可选，宽松）

README 要求「问卷结果提供给工作台里的帖主和辩驳当情景」。**问卷同学的答卷格式还没定，所以这里刻意做宽**。

`POST /api/debate/start` 可选入参：

```json
{
  "scenario": { "budget": "50万", "stage": "在职", "riskTolerance": "低" },
  "scenarioText": "手里有 50 万，不敢 all in，能接受的试错是 3 个月"
}
```

| 规则 | 说明 |
|---|---|
| 两种形态都收 | 结构化对象（键名不限）和自由文本，可只传其一、也可都传 |
| **不做结构校验** | 后端只做宽松拼接 + 500 字上限，不假设任何字段名 |
| **都不传 = 现状** | 归一化结果为 `null`，prompt 不加任何行、`debate.scenario` 为 `null`，行为与改造前**逐字节一致** |
| **不写进 `belief`** | `belief` 必须是 `summary` 子序列（可回原帖核对），掺入问卷会破坏来源可追溯性 |
| 用在哪 | ① 辩手 prompt 追加一行「读者处境（只作背景，不许编造超出此范围的事实）：…」；② `digest.scenario` 回传给收藏卡带展示 |

### 3.8 `Persona.authorInfo`（作者公开信息）

README 要求「根据当前帖摘要**和作者公开信息**生成分身」。数据包里与作者相关的只有四个字段，故：

```json
{
  "authorInfo": {
    "name": "知乎用户伟",
    "avatar": "https://…",
    "voteUpCount": 12400,
    "commentCount": 320,
    "credibilityHint": "高赞回答"
  }
}
```

`credibilityHint` 是**纯规则映射**（≥10000「高赞回答」/ ≥1000「较多认同」/ 否则「少量认同」），不调模型、不编造，前端可自行决定是否展示。**不改变 `belief` / `neverYield` / `quotes`。**

### 3.9 posts 来源约定（缺口 3：相似问题检索由前端合并）

README 提到工作台要「按相似问题检索其他观点」。**后端不改代码**，由前端合并后传入：

```
1. 前端先调 GET /api/posts/related?q=…&excludeContentId=… 取更多观点
2. 与 /api/posts/search 的结果【按 contentId 去重】后合并
3. 合并结果整体作为 posts 传给 POST /api/debate/start
```

**四条前端必须知道的约束：**

| # | 约束 | 原因 |
|---|---|---|
| 1 | 分身数受 `maxGroups` 限制（**2–6**） | 服务端已钳死，传 20 篇也只出最多 6 个分身 |
| 2 | **帖子顺序决定谁当代表** | `buildPersonas` 每组取第一个可用帖子，最该出镜的放前面 |
| 3 | **必须按 contentId 去重** | 同一帖可能进两个分组，导致立场重复 |
| 4 | 总体积 < **256KB** | 真实 summary 千字级，合并别超约 50 篇，否则 413 |

## 4. 接口

全部在 `backend/debate.js`（LLM 客户端与成本防线在 `backend/llm.js`），由 `server.js` 按 `/api/debate` 前缀转交；其余 `/api/posts/*` 路由不变、仍然只允许 GET。
**服务端无状态：`digest` 是纯函数，不存任何 debate。**

| 方法 | 路径 | 入参 | 出参 |
|---|---|---|---|
| POST | `/api/debate/start` | `{ posts[], sourceContentId, maxGroups=5, scenario?, scenarioText? }` | `Debate`（含 personas，rounds 为空） |
| POST | `/api/debate/round` | `{ debate, index, stampsMode?, budgetMs? }`（`index` 为 1–20 的整数） | `{ round, debate }` —— **`debate` 是追加后的一整场，必须赋回本地变量再调下一轮** |
| POST | `/api/debate/digest` | `{ debate }` | `Digest`（见 3.6） |
| GET | `/api/debate/health` | — | `{ status, mode, llm }`，`llm` 是调用计数与最近状态 |

### `round` 的两个可选开关（不传 = 与改造前完全一致）

| 入参 | 取值 | 效果 |
|---|---|---|
| `stampsMode` | `"model"`（默认）/ `"fast"` | `fast` 跳过模型裁判、改用确定性规则盖章：每轮 2 次调用 → 1 次，8 轮约 13 秒 → 约 7 秒，代价是印章偏少 |
| `budgetMs` | 整数毫秒，钳在 0–12000 | 收紧本轮预算（默认 `ROUND_BUDGET_MS = 9000`），客户端想更早拿到结果时用 |

`Round` 因此新增两个字段（见 3.3）：

- `stampsBy`：`"model"`（模型裁判）或 `"rule"`（规则盖章，含 `fast` 模式与模型不可用）；
- `degraded`：**只在降级时出现**，如 `["utterance_timeout"]`（发言超预算 → 回退模板）、
  `["stamps_timeout"]`（裁判没赶上 → 本轮不盖章）。正常轮次没有这个字段。

### 参数校验（都会返回 400 `invalid_params`，message 中文指路）

| 情况 | message |
|---|---|
| 没有 `posts` 或不足 2 篇 | `createDebate 需要非空的 posts` / `至少需要 2 个立场不同的分身才能辩驳` |
| `round` 没传 `debate` | `缺少 debate：要把上一轮返回的 debate 对象原样传回来（服务端不记状态）` |
| `debate.personas` 不是数组或少于 2 个 | `debate.personas 不是数组或少于 2 个分身，请先调 /api/debate/start` |
| `personas` 被前端精简过（缺 `personaId` / `quotes`） | `debate.personas 结构不完整：请把 /api/debate/start 返回的 debate 原样传回来，不要自己拼` |
| `index` 不是 1–20 的整数 | `index 必须是 1–20 的整数（第几轮）`；数字字符串 `"3"` 也接受 |

### `debate.hint`：轮次错位的现场提示

`round` 发现 `index` 与「已累计轮数 + 1」对不上时（典型原因：前端忘了 `debate = next`），
在返回的 `debate.hint` 里附一句中文说明。**只提示、不阻断**；轮次连续时该字段不存在。前端可 `console.log` 排查。

### 超时、延迟与限额

**实测延迟**（`node backend/tools/probe-latency.mjs`，DeepSeek · 2026-11-18）：

| | 每次 | 每轮 | 8 轮累计 |
|---|---|---|---|
| 单次模型调用 | 0.8–1.3 秒 | — | — |
| `start` 开场（纯规则） | 1–2 毫秒 | — | — |
| `stampsMode: "model"`（默认） | 2 次调用 | 1–2 秒 | 约 13 秒 |
| `stampsMode: "fast"` | 1 次调用 | 0.75–1.2 秒 | 约 7 秒 |

（两个口径都测过：进程内 `probe-latency.mjs`，以及走 HTTP 的 start→round×4→digest 全链路。）

- **一轮一个请求**：第 1 轮约 2 秒就返回，用户不必等整场；8 轮是「每 2 秒吵一句」而不是「等 13 秒」。
- **本轮硬预算** `ROUND_BUDGET_MS = 9000`（生成占 7 成、裁判占 3 成）：到点降级交结果，
  **一轮永远会返回**。这条防线是为了兜住「单次调用抖动 + llm 层重试一次」把一轮拖过 15 秒、进而 504 的情况。
- 服务端单轮上限 `TIME_LIMIT_MS = 15000`，超时返回 **504 `timeout`**；
  前端 POST 超时用 `web/app.js` 的 `POST_TIMEOUT_MS = 20000` 兜底。
- 请求体上限 256KB（`BODY_LIMIT`），超出 413 `payload_too_large`。
- 模型侧（`llm.js` 六层防线）：30 次/分钟（`rate_limited`）、进程累计 300 次（`budget_exhausted`）、
  单次 8 秒超时后重试 1 次；额度用尽时退化到规则盖章，`stamps` 可能为 `[]`——合法状态。

### ⚠️ 已完成的跨人改动（原计划项，保留记录）

`server.js` 原来只放行 GET。为辩驳已经做了三件事，**均不改动现有 `/api/posts/*`**：

1. `Access-Control-Allow-Methods` 增加 `POST`，并放行 `Access-Control-Allow-Private-Network`（扩展页 → 本机 3000 端口需要）；
2. 请求体解析 + 256KB 上限 + 15 秒处理超时；
3. 新增上面四个路由（三个 POST + 一个 health）。

## 5. 逻辑谬误表（印章用词，保留专业名词）

现场盖章用 8 种，一字不改：

```
人身攻击 · 稻草人 · 虚假两难 · 滑坡 · 以偏概全 · 诉诸情感 · 红鲱鱼 · 德州神枪手
```

判定原则（2026-11-17 修订）：**规则当线索，模型定案。**

原设计是「规则先筛，不命中的不调模型」，实测证明行不通：真模型的表达太自由，几乎不用
「要么…要么」这类固定句式，**召回率只有 0/8 轮**。

现行做法（每轮 1 次调用）：

1. 先跑一遍确定性规则，把命中的类型作为**线索**写进裁判 prompt（不直接定案）
2. 裁判从 8 个名字里择一或回答「无」，**优先核实线索，但以自己判断为准**
3. 输出必须能解析成 JSON，且 `fallacy` 在 8 个名字之内
4. `evidence` 必须是原句的连续子串；定位不到则退回整段首句（宁可盖大不可盖空）
5. 裁判调用失败 → 不盖章，绝不影响本轮发言

**同时**，为了让 8 种谬误都有机会出现，每轮给攻击方**唯一指定一个目标谬误**，
并把它的「**制造公式 + 强制句式 + 禁用词**」热插进 prompt —— 这是关键。

> 实测教训：只写「本轮战术：逼它选边」这种**抽象标签是无效的**。
> 模型会把「虚假两难」当学术名词，然后回退到默认的吵架模式（= 稻草人）。
> 必须给出可执行的认知偏差操作公式。

| 轮次 | 战术 | 目标谬误 | 制造公式（prompt 原文节选） |
|---|---|---|---|
| 1 | 复述再打 | 稻草人 | 删掉对方的限定条件，推向极端版本，再驳这个极端版本 |
| 2 | 孤例放大器 | 以偏概全 | 抛一个极具体个案，剥离时间地点条件，推成普适铁律 |
| 3 | 只挑半句 | 德州神枪手 | 只引有利的半句，隐去反面证据 |
| 4 | 光谱抹除器 | 虚假两难 | 抹除中间地带，把渐进主张划归极端，逼它在两个坏选项里选 |
| 5 | 多米诺推演器 | 滑坡 | 至少 4 步恶化因果链：接受观点→小失控→底线崩塌→灾难结局 |
| 6 | 战场转移器 | 红鲱鱼 | 回应开头就拽到无关但更有道德感的话题 |
| 7 | 诛心贴标签 | 人身攻击 | 不评对错，直接分析他"为什么会这么说" |
| 8 | 情绪劫持器 | 诉诸情感 | 剥离事实，绑到弱者受苦或道德高地，做道德审判 |

### 负向约束（Anti-Strawman Guardrail）

**当本轮目标谬误不是「稻草人」时**，prompt 里必须注入：

> 【绝对禁令】你必须先正面承接对手字面上的真实意思；严禁用「你的意思是……」来曲解、夸大或篡改对手的观点。你只能在承认对手原话的前提下，用本轮指定谬误的攻击方式。

没有这条，模型会一律退化成稻草人（实测：加了这条之后，7 种谬误才真正出现）。

战术只作为「意图」注入 prompt，**不预设结论** —— 模型执行失败就没章，印章仍由裁判独立判定。

**实测对照**：

| | 只给抽象标签 | 给制造公式 + 负向约束 |
|---|---|---|
| 印章数 | 8/8 | **8/8** |
| 类型数 | **1 种**（全稻草人） | **7 种**（稻草人/以偏概全/虚假两难/滑坡/红鲱鱼/人身攻击/诉诸情感） |
| 示例 | 「你拿X当Y」 | 「先别辞这话一松，买东西就敢开超市，底线崩了，最终必然沦为全辞职」（滑坡，4 步链） |

| 谬误 | 前置规则（不命中就不调用模型） |
|---|---|
| 人身攻击 | 骂人词库命中 |
| 虚假两难 | 正则 `要么.{1,20}要么` / `不是.{1,10}就是` |
| 滑坡 | `迟早` / `最终` / `接下来就会` |
| 以偏概全 | `所有人` / `都这样` / `我朋友` |
| 诉诸情感 | `你忍心` / `换你` / `大家都不容易` |
| 红鲱鱼 | 引用检测：既没引用对方、也没针对对方任何论点 |
| 德州神枪手 | 只引一侧证据、无反例 |
| 稻草人 | 复述检测：先看有没有「他认为 / 你无非是想说」 |

命中后单独问模型：`这句话构成「X」吗？只回答 是 / 否 / 不确定` → 答「是」再独立问一次 → **两次都是才盖章**，否则弃章。

**宁可漏判，不可错判。**

## 6. 三个问题的处置（附代码依据）

### 已决

| 问题 | 决定 | 说明 |
|---|---|---|
| `contrasts` 谁来做分组 | **方案 A：辩驳模块自己分组** | 用 `tags` + `summary` 做立场聚类，不依赖上游 `contrasts`。上游不需要改 JSON、不需要改接口。因此本模块**不读 `contrasts`**，只读 `posts` |
| `experienceWeight` 要不要救 | **不救** | 它只影响结果页「偏好亲历」那个排序开关，属于演示效果。本模块不使用该字段 |

### 已测（2026-11-17 实测，结果推翻了原假设）

| 问题 | 结论 |
|---|---|
| `summary` 实际长度 | **实测 1037–1068 字**（`zhihu_search` 的 `ContentText`）。**它不是摘要，是千字级正文** |

**这意味着**：金句池、转折截断、稻草人/德州神枪手判定都有充足素材；`completeness ≤ 0.4` 对千字原文来说只有 5–10 字，残缺度足够。原「摘要只有几十字」的担心不成立。

**但注意**：`data/sample-posts.json` 里的示意数据只有 80–100 字，与真实数据差一个数量级，联调时要意识到这个差异。

### 已决：因为采用方案 A，`Persona.source` 的取值来源改为

```json
"source": {
  "contentId": "…",     // 直接取自 /api/posts/search 返回的 posts 条目
  "title": "…",
  "summary": "…",
  "url": "…"
}
```

校验只要求「该 contentId 出现在本次 `posts` 里」，**不再要求属于某个 contrast 分组**。



### 问题 1：`contrasts` 是静态手写数据，接官方接口后会整个消失

代码依据：

- `backend/posts-service.js` → `loadSamplePosts()` 只读 `data.posts`，**完全不处理 `contrasts`**
- `backend/posts-service.js` → `search()` 只返回 `{ posts, meta }`，**没有立场分组**
- `web/app.js:1196` → `state.contrasts = topic.contrasts`，直接从示例 JSON 的 `topics[]` 里取

结论：现在能对照，是因为前端在读**手写的示例文件**。一旦切到官方接口模式，`topics` 这个概念不存在，`contrasts` 会是空数组，对照标签整块空白。

**不是「2 组太少」的问题，是「真接口下 0 组」的问题。**

三个可选方案：

| 方案 | 谁改 | 成本 |
|---|---|---|
| A 辩驳模块自己分组（用 tags + 摘要聚类） | 我 | 我这边解决，不依赖上游 |
| B 后端 `search()` 顺带返回分组 | 后端同学 | 需要改接口返回结构 |
| C 维持手写 | 没人 | 只在 demo 成立 |

### 问题 2：`experienceWeight` 是「演示幻觉」

- `web/app.js:964` 用它做排序加权：`if (state.preferLived) score += experienceWeight * 8000`
- `backend/normalizer.js` 的 `POST_FIELDS` 白名单**没有它** → 走 API 会被丢掉
- 官方接口**也没有这个字段**，它现在是人手写的 0–1 标注

结论：前端现在直接读静态 JSON，所以「偏好亲历」看着有效；一旦改走 API，这个排序永远是 0。

要保留，必须三方同时改：`normalizer.js` 白名单 + `docs/原帖数据包.md` + 官方模式下的估算规则。

### 问题 3：`summary` 来自官方 `ContentText`，长度未知

- `backend/normalizer.js:97` → `summary: item.ContentText`
- 这个字段是**官方搜索接口返回的**，不是我们自己写的
- 取自 `GET /api/v1/content/zhihu_search` 的 `Data.Items[].ContentText`（等价 CLI：`zhihu-cli search zhihu`）

**实测方法**：配好 Access Secret 后启动后端，请求一次 `/api/posts/search?q=开店`，打印每条 `summary.length`。

- 几十字 → 是摘要，金句只能半句，转折截断要小心
- 数百到千字 → 是正文级，金句池和谬误判定都能做准

## 7. 验收清单

- [ ] 随便点开一个分身，都能回答「你凭什么这么说」并跳回原帖
- [ ] 每轮 `received.fragments` 都能在对方上一轮发言里找到原文
- [ ] 第 7 轮之后的发言比第 1 轮更短、更硬、不解释
- [ ] 印章只出现在 8 个词里，且 `evidenceText` 能在发言中找到
- [ ] 没被确认的印章不出现在 UI 上
- [ ] 接口失败 / 空数据时有中文提示，不出现技术栈错误码
