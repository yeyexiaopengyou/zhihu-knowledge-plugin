# AI 辩驳 · 实现说明

> 对应工作单：`docs/AI辩驳-开发工作单.md`　契约：`docs/AI辩驳-契约.md`
> 实现文件：`backend/debate.js`（唯一主实现）
> 交付日期：2026-11-17

---

## 1. 做了什么

按工作单第 4 节实现了 `backend/debate.js`，导出 7 个函数，全部零依赖、纯 ESM、运行时不联网：

| 导出 | 作用 | 关键点 |
|---|---|---|
| `clusterPersonas(posts, {maxGroups})` | 把帖子按立场分 3–5 组 | 确定性：tags → 摘要首句前缀 → 热度切块 → 合并小组；**不读 `contrasts`**；label 为中文短语，绝无「组N」 |
| `buildPersona(post, label, index)` | 一篇帖 → 一个分身 | `source` 四字段**原样拷贝**；`belief`/`neverYield`/`quotes` 全是 `summary` 子串；`neverYield` 只一条 |
| `cutFragments(text, {maxFragments, completeness})` | 把发言切成残缺碎片 | 三种截断（转折/限定/条件）+ 兜底；碎片恒为**子串**；`completeness` 硬上限 **0.2** |
| `polishUtterance(text)` | 删软化词 | 只删不加；**子序列校验**；删空回退原文并 `ok:false` |
| `detectFallacies(utterance, prev, {confirm})` | 挑逻辑谬误 | 规则先筛；8 个固定谬误名；`evidenceText` 恒为发言子串；无模型时规则命中即 `confirmed:true` |
| `createDebateEngine({llm})` | 组装引擎 | 返回 `{createDebate, runRound, mode}`；**`llm=null` 可跑完整结果**；模板只拼 `quotes` 原句 |
| `handleDebate(req, res, route)` | HTTP 入口 | 4KB 体上限→413；15s 超时→504；错误 `{error:{code,message}}` 中文；health 返回 `mode` |

另外交付：

- `backend/test/debate.test.js`：14 个用例，覆盖工作单第 6 节全部 6 条必测 + 三个自我示例 + HTTP 冒烟。
- `data/debate-sample.json`：开店主题、3 分身（来源均真实）、4 轮、2 条「稻草人」印章。
- 本文档。

### 核心机制的实现要点

- **碎片只靠「删字符」**：三种截断都只做 `slice` / 正则取子串，再用 `source.includes(fragment)` 兜底过滤，确保 100% 是原文子串，绝不改写、合并、加标点。
- **completeness ≤ 0.2**：先算碎片字数和÷原文长度；超标时**保留第一条（承载误读方向）**、丢掉后续最长碎片；单条仍超标则截前缀。入参 `completeness` 仅作语义默认值，实际约束始终按 0.2。
- **模板不编造**：模板发言只从 `persona.quotes`（已验证为 summary 子串）取句，重申句来自 `neverYield`，误读句来自对方碎片——没有任何新事实、数字、经历。
- **后期发言更短更硬**：第 3 轮起改用「你无非是想说…，可…」复述式，既收紧语气，又恰好触发「稻草人」复述检测，符合「人没在听→曲解对方」的产品内核。

---

## 2. 自测结果

**本机受管 Node 运行时（v24.15.0）实际可用，已真实执行 `node --test`，全部通过。**
（工作单假设「没装 node」，但看山工作台的受管 Node 就绪，故我实跑了，不是纸面声明。）

```
cd backend && node --test test/debate.test.js
→ tests 14 / pass 14 / fail 0
cd backend && node --test            # 连同既有 posts-api.test.js
→ tests 46 / pass 46 / fail 0        # 未破坏任何既有测试
```

工作单第 6 节要求的 6 条，逐条对应通过：

| 必测项 | 对应用例 | 结果 |
|---|---|---|
| cutFragments 每条碎片是原文子串 | `cutFragments 的每条碎片都是原文子串` | ✅ |
| cutFragments completeness ≤ 0.2 | `cutFragments 的 completeness 恒 ≤ 0.2` | ✅ |
| 「不是A而是B」能截成「反对A」方向 | `cutFragments 三个自我示例…` | ✅ |
| polishUtterance 输出是输入子序列 | `polishUtterance 的输出是输入的子序列` | ✅ |
| polishUtterance 删完不为空 | `polishUtterance 删完不为空…` | ✅ |
| detectFallacies 的 evidenceText 可定位 | `detectFallacies 的 evidenceText 都能找到` | ✅ |
| llm=null 跑出完整 Debate | `llm = null 时 createDebate + runRound…` | ✅ |

`data/debate-sample.json` 独立校验：3 分身来源全部在 `sample-posts.json` 真实存在；每轮 `received.fragments` 都是对方发言子串、`completeness∈(0,0.2]`；2 条印章 `evidenceText` 均能在该轮发言中找到。

---

## 3. 未实现 / 降级项

1. **有模型（llm≠null）路径未端到端联调**。`makeUtterance` 与 `detectFallacies` 的「两次独立确认」逻辑已实现并有模型故障时的降级，但因运行时不联网、无真实 `llm` 函数，只验证了「模型抛错/空返回 → 回退模板」这条降级分支，未用真实模型跑过正向路径。建议组内接入真实 `llm` 后补一条集成测试。
2. **`summary` 实际长度未实测**（契约第 6 节「待测」项）。本实现对「几十字摘要」和「数百字正文」都能跑，但极短摘要（<15 字）下金句池和碎片会偏小——这是信息量客观限制，非 bug。需有 Access Secret 的同学按契约第 6 节实测后回看阈值。

---

## 4. 需要主 Agent / 组内决策的点

> 以下均**未自行改动**，按工作单第 51 行要求停下来上报。

1. **「500 行以内」与「注释 + 函数拆分」两条质量要求存在张力**。
   `backend/debate.js` 实测 **594 行**，略超工作单第 6 节「文件总长 500 行以内」。原因：第 5 节硬性要求「每个导出函数上方必须有注释」且「函数不许超过 60 行」，为满足 60 行上限做了较多小函数拆分 + 中文注释（注释约 90 行、空行约 60 行，纯代码约 440 行）。
   我的取舍：**优先保证中文注释完整、函数全部 <60 行、零 console.log、无空 catch**（审核会重点看的项），没有为凑行数删注释。
   **请决策**：(A) 接受 594 行；(B) 要求压到 500 行以内（我会合并部分小函数并精简分节注释，但可读性会下降）。

2. **工作单 4.3 表格的「理想碎片」与「子串」硬约束不一致**。
   工作单表格把示例 1 的碎片写成「我反对创业」、示例 3 写成「别借」。但：
   - 契约 3.3 要求 `received.fragments` 每条是**子串**；
   - 工作单第 4.3 第 4 条、第 6 节必测项也写「每条碎片都是原文**子串**」；
   - 「我反对创业」是原句「我反对的不是创业」的**子序列而非连续子串**。
   我的取舍：**以「子串」为准**（契约 + 测试项都是硬约束），示例 1 在 ≤0.2 下取连续子串 `反对`（保住否定方向）、示例 3 取 `别借`（正好等于表格值）、示例 2 取 `创业`。测试断言的是「子串 + 误读方向关键字」，不硬等于表格串。
   **若组内坚持要「我反对创业」这种子序列碎片**，需要同步放宽契约 3.3 的「子串」为「子序列」——这是跨人接口变更，请组内确认，我不自行改契约。

3. **契约第 4 节与工作单 4.7 的接口形态不同**（路径/入参/HTTP 方法白名单）。
   - 契约第 4 节：`/api/debate/:debateId` 用 GET 恢复，入参用 `debateId`；
   - 工作单 4.7：`/api/debate/round` 入参直接传整个 `debate` 对象，无服务端存储。
   我**按工作单 4.7 实现**（无状态、传整个 debate），因为工作单是本次任务书、且无状态更契合「零依赖、不引数据库」。契约里的 `GET /api/debate/:debateId`（需要服务端持久化 debate）**未实现**。
   另外契约第 120 行指出 `server.js` 目前只放行 GET，接 POST 路由、CORS 的 `Access-Control-Allow-Methods` 增加 POST、4KB 体解析——**这是黑名单 `server.js` 的改动，需后端同学确认后由主 Agent 接线**，我只实现了 `handleDebate`，未碰 `server.js`。

---

## 5. 硬约束自查

| 约束 | 状态 |
|---|---|
| 只改白名单 4 个文件 | ✅ `git status` 仅 debate.js / debate.test.js / debate-sample.json 为新增；黑名单零改动 |
| 零依赖、不 npm install | ✅ `backend/package.json` 的 `dependencies` 仍为 `{}` |
| ESM（import/export） | ✅ 全文无 `require` |
| 碎片是原文子串 | ✅ 测试覆盖，`includes` 兜底 |
| completeness ≤ 0.2 | ✅ 测试覆盖，硬上限 0.2 |
| llm=null 可跑完整 Debate | ✅ 测试覆盖 |
| 注释/文档/错误信息全中文 | ✅ |
| 无 console.log、无空 catch、函数 <60 行 | ✅（文件总行数见决策点 1） |

---

## 6. 返工记录（2026-11-17 第二轮）

按 `docs/AI辩驳-返工单.md` 第四节的三条要求重做，另采纳第三节的词表修正。

### 返工 1 · 碎片改为子序列

- **规则变更**：碎片由「连续子串」改为「**子序列**（只删字符，可跳删，不可新增/替换/换序）」
- **原因**：原「子串」约束与原句长度互相打架——原句只有 15 字时，要切出可独立成句的「我反对创业」（5 字）占比必然 33%，超过原 0.2 上限，只能退化成「反对」两个字废片
- **结果**：三个演示例子已能切出可成句片段

| 原句 | 切出碎片 | 误读方向 |
|---|---|---|
| 我反对的不是创业，而是借钱创业 | **我反对创业** | 极端化 |
| 在没现金流的情况下创业很危险 | **创业很危险** | 绝对化 |
| 如果你没有退路，就别借 | **别借** | 去条件化 |

### 返工 2 · 模板句式不再自造谬误

- 移除模板里的「你无非是想说…」句式（它恰好命中稻草人的复述检测，导致 5 轮里盖出 3 个假章）
- 结果：模板模式下印章数为 **0**，不再有假章
- **0 个章是正确的**：模板句式本来就不含真实逻辑谬误，不该盖章

### 返工 3 · 模板句不再被当作「对方原话」

- 模板生成的发言打上 `synthetic` 标记
- 新增 `lastRealUtteranceText()`：切碎片时**只取真实发言**，跳过 synthetic
- 修复了「你无非是想说你无非是想说该问」这类模板自我嵌套

### 词表修正

`polishUtterance` 的软化词表里 `你说的也有` → **`你说的也有道理`**（原写法会删出「…，道理」这种残句）。

### completeness 上限：0.2 → 0.4

| | 值 | 理由 |
|---|---|---|
| 旧 | ≤ 0.2 | 对千字原文太严，对十几字短句又切不出成句片段 |
| **新** | **≤ 0.4** | 短句允许保留一个可独立成句的片段；长句仍按比例（40 字留 5 字 ≈ 12.5%，残缺度足够） |

> 参考实测：真实知乎回答的 `ContentText` 为 **1037–1068 字**（见契约第 6 节），在千字原文下 5 字碎片仅占 0.5%，机制依然成立。

### 示例数据重生成

`data/debate-sample.json` 已重做：3 个分身（来源均为 `sample-posts.json` 中真实存在的 `contentId`）、4 轮、第 3 轮发言含真实「要么…要么」结构 → 命中**真实**的「虚假两难」印章（不是模板自造）。

### 自测结果

```
node test/debate.test.js   → tests 14 / pass 14 / fail 0   exit=0
node backend/tools/audit-debate.mjs  → 25/25 通过
```

断言已同步更新：碎片断言改为 `isSubsequence`、`completeness` 上限改为 0.4、三个例子断言精确碎片。
