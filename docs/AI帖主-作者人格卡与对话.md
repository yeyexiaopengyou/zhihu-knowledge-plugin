# AI 帖主 · 作者人格卡与对话（交接说明）

> 这一版把「AI 帖主」从"单帖分身卡"升级成**能对话的角色**：读完帖主那篇的正文、再读同一作者的其他回答摘要，
> 拼出一张人格卡，然后以这个人的身份回答用户问题、和用户辩论。
> 后端两个接口都已在 main 上；前端是附加层，不改你们的既有代码。

---

## 1. 为什么"其他回答"只取本次检索里的

**先看事实**（仓库文档 + 官方接口能力）：

| 想要 | 官方能给什么 | 结论 |
|---|---|---|
| 帖子全文 | `zhihu_search` 的 `ContentText`，**实测 500–1021 字**，就是回答正文（我们字段名叫 `summary`，不是几十字摘要） | ✅ 直接当全文用 |
| 按作者取回答 / 答主主页 | **没有这个接口**；`官方数据接口对接说明.md` 明确「不提供全文、答主主页」，`原帖数据包.md` 写明「没有打包主页的接口」 | ❌ 请求不到 |
| 爬 zhihu.com 补 | `README.md` 第 11 条明令禁止；`答辩问答准备.md` Q5 已对外承诺「没有，一次都没有」 | ❌ 不做 |

所以「同一作者的其他回答」只从**本次搜索已经返回的结果**里按 `authorName` 聚合（真实数据里「熙榆」一次出现 3 篇）。
取不到就只有 1 篇，接口会在 `limits.othersFrom` 里如实写明来源，不给假数据。

---

## 2. 两个接口

### ① `POST /api/debate/author` —— 作者人格卡（0 次模型调用，约 2ms）

```json
{ "post": { "contentId": "...", "title": "...", "summary": "全文", "url": "...",
            "authorName": "...", "authorAvatar": "", "voteUpCount": 0, "commentCount": 0 },
  "siblings": [ /* 本次检索里同一作者的其他回答，最多取 3 篇 */ ] }
```

返回：

```json
{
  "personaId": "author",
  "identity": { "name": "熙榆", "avatar": "", "voteUpCount": 1, "commentCount": 0,
                "credibilityHint": "少量认同", "answerCount": 3 },
  "source": { "contentId": "...", "title": "...", "url": "..." },
  "knowledge": { "fullText": "...", "textLength": 811, "truncated": false,
                 "usedText": "...", "quotes": [{ "text": "…" }],
                 "others": [{ "title": "...", "line": "..." }], "othersCount": 2 },
  "stance": { "stable": ["…"], "firstLine": "…", "scope": ["问题标题"] },
  "limits": { "answerCount": 3, "othersFrom": "本次检索同一作者的其他结果" },
  "prompt": { "system": "…" }
}
```

- `knowledge.fullText` **原样等于**官方返回的正文，一个字不改
- `knowledge.quotes` 每句都是正文字串（已在测试里锁死）
- `limits.othersFrom` 只有两种值：`本次检索同一作者的其他结果` / `本次检索未出现该作者其他回答`
- 没有正文（`summary` 为空）→ 抛错，接口 400，**不会造一张空卡**

### ② `POST /api/debate/author/chat` —— 和这个角色对话（1 次模型调用）

```json
{ "persona": { …上一步的返回… },
  "question": "我到底该考研还是直接工作？",
  "history": [{ "role": "user", "text": "…" }, { "role": "author", "text": "…" }] }
```

返回：

```json
{ "ok": true, "reply": "…", "cited": ["…"], "unverified": [], "grounded": true }
```

- **引文校验**：回复里每个「」括起来的内容都会去 `knowledge.usedText` 里查；
  查不到就进 `unverified`，并且 `grounded: false`（前端会在气泡下面挂一行提示）。
- 没有模型 / 空问题 → `ok: false` + `code`（`llm_off` / `empty_question` / `call_failed` / `empty_reply`）。

**角色的硬约束**（写进 system prompt，不给模型自由发挥）：

1. 只能用给定原文作事实来源，不许编造数字/经历/机构/时间/案例
2. 先正面回答，再引用原文一句作依据（「」括起来，逐字来自原文）
3. 超出原文范围 → 直接说「这篇里没写」
4. 被质疑时用原文理由回应；原文没理由就承认「这一点我没有展开」
5. 不说自己是 AI

---

## 3. 前端接入（附加层，不改既有代码）

`web/owner-card.js` + `web/owner-card.css`，在 `index.html` 里各加一行 `<link>` / `<script>`。

- 点进任意一篇 → 自动调 `/api/debate/author` → 工作台右侧「AI 帖主」那格换成**人格卡**
- 卡片内容：芯片 + 名字 +「本次检索到 N 篇 · 正文 X 字」→ 帖主原话（可点回原帖）→ 同一作者其他回答 → 反复出现的态度 →「和这个答主对话」
- 对话：输入框 + 气泡流，用户/答主分色；引文校验不通过时气泡下挂玫红小字提示
- 换帖会有 `seq` 保护，旧请求回来不会画到新帖上

**回滚**：删 `index.html` 里那两行 + 两个新文件，其余不受影响。

---

## 4. 验收

```cmd
:: 后端自测（含人格卡、对话引文校验）
node backend/test/debate.test.js        :: 32/32

:: 离线审计
node backend/tools/audit-debate.mjs     :: 31/31

:: 起服务
cd backend && node server.js
```

- [ ] 点进任意一篇 → 右侧「AI 帖主」2 秒内出现人格卡，显示正文长度
- [ ] 该作者在本次检索里有多篇时，「同一作者的其他回答」有内容；只有 1 篇时显示如实说明
- [ ] 卡片上的原话都能在原帖里找到（点「打开原帖」核对）
- [ ] 在输入框问一个问题，回复里「」引用的内容确实来自正文
- [ ] 问一个原文没覆盖的问题（例如"你收入多少"），回复应当说「这篇里没写」而不是编
- [ ] 换一篇帖，人格卡跟着换，不残留

---

## 5. 已知取舍

1. **对话每问一句 = 1 次模型调用**，目前没有轮数上限（建议演示时控制在 10 问内）。
2. **「反复出现的态度」是 n-gram 抽的**，已经过滤掉无意义碎片，但严格质量要靠模型再提炼（+1 次调用，卡会从 2ms 变 2s）。默认不做。
3. **其他回答最多 3 篇**（`MAX_SIBLINGS`），避免 prompt 膨胀；正文进 prompt 上限 4000 字（`MAX_FULLTEXT`）。
4. 角色**只代表这一篇里的他**，不代表他全部观点——卡片上写的是「本次检索到 N 篇」，不是"全部回答"。
