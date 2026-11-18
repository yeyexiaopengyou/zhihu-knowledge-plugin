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
  ]
}
```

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

## 4. 接口

| 方法 | 路径 | 入参 | 出参 |
|---|---|---|---|
| POST | `/api/debate/start` | `{ "topicQuery": "...", "sourceContentId": "...", "limit": 5 }` | `Debate`（含 personas，rounds 为空） |
| POST | `/api/debate/round` | `{ "debateId": "...", "index": 1 }` | `Round` |
| GET | `/api/debate/:debateId` | — | `Debate`（可恢复） |

### ⚠️ 需要组内同意的改动

`backend/server.js` 目前**只放行 GET**：

```js
if (req.method !== "GET") { ... 405 ... }
```

辩驳要传文本和多轮状态，必须用 POST。所以需要：

1. `server.js` 增加 `POST` 到 `Access-Control-Allow-Methods`（现在只写了 `GET, OPTIONS`）
2. 增加 4KB 请求体解析 + 超时
3. 新增上面三个路由，**不动现有 `/api/posts/*`**

**这是跨人接口变更，需负责后端的组员确认后再改。**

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

**同时**，为了让 8 种谬误都有机会出现，每轮给攻击方一个**战术**（见下），
按「越吵越低级」的曲线推进：前段讲道理 → 中段急了 → 后段撕破脸。

| 轮次 | 战术 | 易产出的谬误 |
|---|---|---|
| 1 | 复述再打 | 稻草人 |
| 2 | 举一个例子 | 以偏概全 |
| 3 | 只挑半句 | 德州神枪手 |
| 4 | 逼它选边 | 虚假两难 |
| 5 | 推到底 | 滑坡 |
| 6 | 换个话题 | 红鲱鱼 |
| 7 | 攻人不攻事 | 人身攻击 |
| 8 | 动之以情 | 诉诸情感 |

战术只作为「意图」注入 prompt，**不预设结论**——模型执行失败就没章，印章仍由裁判独立判定。
实测（真实知乎数据 + DeepSeek）：8 轮出 5 种不同类型。

**实测对照**：

| | 规则先筛（旧） | 规则当线索（现行） |
|---|---|---|
| 印章数 | 0/8 | **8/8** |
| 类型数 | 0 | **5 种**（稻草人/以偏概全/虚假两难/红鲱鱼/人身攻击） |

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
