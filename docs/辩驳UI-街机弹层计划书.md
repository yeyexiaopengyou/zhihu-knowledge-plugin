# 辩驳 UI · 街机弹层版（给前端同学）

> 变更点：辩驳从「内联在工作台右侧一格里逐轮往下长」改成**全屏弹层**，一进来就是
> 「4 个答主卡 + 对话框一条条砸下来 + 裁判盖章」，街机对战感，比内联版激烈得多。
>
> 色盘与工艺沿用 `docs/辩驳UI-像素硬件风落地计划书.md`（深紫 `#09002C` / 主角紫 `#9C31FF` / 雾紫缓冲 `#262044`），
> 本文只讲**这个弹层怎么搭**。

---

## 1. 为什么改成弹层

内联版的三个硬伤：

1. **宽度只有 ~380px**，4 张分身卡只能挤成 2×2，气泡一行 18 字，读不出"对打"；
2. **没有"进入对战"的仪式感**，用户是在填表，不是在打街机；
3. 弹层才能做**打斗节奏**：气泡一条条砸、印章砸下去、屏幕抖一下。

代价：多一次"关闭弹层"的心智负担 → 用 `ESC` 和右上 `×` 解决，关掉后结果仍在（不丢）。

---

## 2. 层级与 DOM 骨架

```html
<div id="debate-modal" class="dm" hidden>          <!-- position:fixed; inset:0; z-index:45 -->
  <div class="dm-mask"></div>                       <!-- 纯色遮罩，禁毛玻璃 -->
  <section class="dm-panel" role="dialog" aria-modal="true" aria-label="AI 辩驳">
    <header class="dm-bar">                          <!-- 9px 像素字 -->
      <span>DEBATE</span><span>CH-02</span><span>CROSS 03/08</span>
      <button class="dm-close" aria-label="关闭">×</button>
    </header>
    <div class="dm-cards">…4 张答主卡…</div>          <!-- 上方：谁在场 -->
    <div class="dm-stage">…气泡流…</div>              <!-- 中间：对战区，自滚动 -->
    <footer class="dm-ctl">                           <!-- 底部：下一轮 / 自动 / 收尾 -->
      <button class="dm-next">下一轮</button>
      <button class="dm-auto">自动播放</button>
      <span class="dm-hint">ESC 关闭</span>
    </footer>
  </section>
</div>
```

- `z-index: 45`：高于工作台（36/40），低于"被抓起的桌宠"（50）——**刘看山在弹层之上仍然可见可拖**，
  正好当那个"法官"待在场边，不用额外做角色。
- 弹层挂在 `document.body` 末尾，**不要塞进 `#debate-slot`**：工作台那一格只留入口按钮。
- 遮罩用 `rgba(9,0,44,0.92)`；**禁 `backdrop-filter`**（美术红线）。

---

## 3. 布局

| 屏宽 | 弹层宽 | 答主卡 | 气泡字号 |
|---|---|---|---|
| ≥900px | `min(920px, 92vw)` | 4 列 | 16px |
| 560–900px | `min(92vw, 720px)` | 2×2 | 15px |
| <560px | `94vw` | 2×2 | 15px |

- 弹层：直角、`1px solid #3A3366`、`box-shadow: 4px 4px 0 #040014`、`max-height: 86vh`
- 内部三段：`dm-bar` 定高 26px、`dm-cards` 自适应、`dm-stage` `flex:1; overflow-y:auto`
- **所有元素零圆角**，一切 `border-radius: 999px` 删掉（现有 `.debate-tactic` / `.debate-stamp` / `.debate-fragment` 都是药丸，必须改）

---

## 4. 四张答主卡（芯片风 + ACTIVE 状态）

每张卡 = 芯片 + 名字 + 身份色 + 来源帖。**身份色固定**（黄绿/紫/玫红/绿，与落地计划书一致）。

```
┌─────────────────────────┐
│ ▮▮▮▮                    │ ← 4 根 1px #5A557A 引脚
│ ██ 44×28 芯             │ ← 中心实色块 + 2px #262044 缓冲
│ ▮▮▮▮                    │
│ 甲方   #9C31FF          │ ← 13px + 9px 像素 Hex
│ 偏扩展知识边界           │ ← 11px --muted 单行省略
│ 依据《…》 ↗             │ ← 10px, 链接 #98E63C
└─────────────────────────┘
```

**"谁在打"不能靠发光**（美术禁令），用三个非发光信号：

1. **攻击方**：卡片外框从 `1px #3A3366` 变成 `2px <身份色>`，左上角出现 `9px` 像素角标 `ATK`
2. **被攻击方**：右下角出现角标 `HIT`，外框保持 1px，但内侧再描 `1px #262044` 双线
3. 气泡同屏出现时，两者**同时闪 2 帧**（`@keyframes flash { 50% { border-color: #EBE9F4 } }`，`steps(2, end)`，120ms，只跑一次）

> 这是"激烈"的主要来源：**不发光，但边框和角标每一轮都在跳。**

---

## 5. 气泡对战流（核心）

每条气泡的结构（自上而下）：

```
CROSS 03  甲方 → 乙方              ← 9px 像素字：#98E63C / #A6A2BC
▏照你这么说，饭碗都不用管了？        ← 16px --text，左侧 3px <攻击方身份色>
▏他听成 · 毕业了只想搞纯学术不管饭碗  ← 12px --muted，引号内 #FF25F5
▏裂口 · 临近毕业         ▁▂▁▁     ← 9px 等宽 + 1px 断线波形
▏〔稻草人〕                        ← 印章，见第 6 节
```

规则：

- 气泡本体：`1px solid #3A3366` 直角矩形、底 `#15083B`、左内边距 12px，
  **左侧 3px 竖线用攻击方身份色**（身份色只在"芯片块 + 竖线 + 角标"三处出现）
- 气泡间距 `10px`；**最新一条在底部**，插入后 `stage.scrollTop = stage.scrollHeight`
- 历史气泡**不做降级淡出**（禁 opacity 分层），保持同样清晰——这是"庭审记录"，不是聊天软件

### 出场动画（一顿一顿，禁平滑）

```css
@keyframes dm-pop {
  0%   { transform: translateY(8px) scale(0.985); }
  100% { transform: none; }
}
.dm-bubble { animation: dm-pop 160ms steps(3, end) both; }
```

- 时长 120–180ms，`steps(3)`，**不许 `ease` / `ease-in-out`**
- 不许打字机效果（会拖慢 8 轮节奏）；不许骨架屏

### 像素阶梯尾巴（可选但推荐）

用 `clip-path` 做 4 级阶梯，不要圆角三角：

```css
.dm-bubble::before {
  content: ""; position: absolute; left: -10px; top: 12px;
  width: 10px; height: 14px;
  clip-path: polygon(100% 0, 100% 100%, 60% 100%, 60% 75%, 30% 75%, 30% 50%, 0 50%, 0 25%, 30% 25%);
  background: #15083B;
  border-left: 1px solid #3A3366;
}
```

---

## 6. 印章：砸下来

- 直角矩形、`rotate(-6deg)`、`96×24px`、无阴影
- 颜色：`人身攻击` / `诉诸情感` → `#FF25F5`；其余 6 种 → `#9C31FF`；文字 `#040014` 9px 像素字
- **面积规则**：只有**最新一轮**印章是实色块；历史轮次改 `1px solid` 描边 + 透明底
- 出现动画：从 1.35 倍缩到 1，`steps(3, end)`，140ms，同时整块面板抖 1px（`@keyframes dm-shake` 只作用 `.dm-panel`，120ms，每轮最多 1 次）
- `stamps` 为空：不画印章，原位写 9px `#A6A2BC` 的 `本轮无判定`

---

## 7. 背景层：飘字（替代原方案里的词云）

原方案用 `wordcloud2.js` 出词云。我们**零依赖、不引库、不用 canvas**，改用纯 CSS 飘字：

- 数据来源：每轮的 `received.fragments` + 战术名，取 2–4 个 2–4 字的词
- 8–6 个绝对定位的 `span`，9–11px 像素字，颜色 **`#262044`**（用色值压暗，**不要用 opacity**）
- 位置固定（用 seed 算，别随机飘），`animation: dm-drift 6s steps(6, end) infinite alternate`，位移 ≤8px
- `pointer-events: none`，`z-index: 0`，在气泡之下

> "浓烈但不抢戏"：背景是暗紫灰的，一眼看过去是纹理，不是内容。

---

## 8. 播放控制

| 控件 | 行为 |
|---|---|
| `下一轮` | 调一次 `/api/debate/round`，出下一条气泡；请求中 `disabled` + 文案 `推理中`（**无 spinner**） |
| `自动播放` | 开启后每轮结束自动预取下一轮，间隔 900ms 推入；再点变 `暂停` |
| `CROSS 03/08` | 顶部角标随轮次跳变（像素字，`steps(2)` 跳一下） |
| `×` / `ESC` | 关闭弹层，**已跑完的轮次保留**，重开时恢复（不重新请求） |
| 第 8 轮后 | 底部出现 `生成可收藏记录` → 调 `/api/debate/digest`，成功后交给收藏卡带；按钮变 `已生成` |

预取实现要点：**第 N 轮渲染完立刻发 N+1 的请求**（`debate` 用刚返回的），结果挂起来等用户点。
失败就丢弃预取，用户点的时候再真请求一次。

---

## 9. 状态与降级

| 情况 | 表现 |
|---|---|
| 点击 `发起辩驳` 后 | 弹层立刻出现，4 张卡已就位，气泡区显示一条 `9px` `#A6A2BC` 的 `信号接入中` |
| 单轮失败 | 气泡区插一条 `1px solid #FF25F5` 的直角行 + `重试这一轮` 小按钮；**不清空前面的轮次** |
| `round.degraded` 存在 | 该气泡右上角一个 9px 描边角标 `DEGRADED`（不用 opacity 压暗） |
| `stampsBy === "rule"` | 印章描边版 + 9px `#A6A2BC` 的 `规则判` |
| 后端没起 | 弹层内居中一段：`连不上本地中转站` + 11px `node backend/server.js` |
| 分身不足 4 个 | 卡片区按 `personas.length` 排，别留空位、别补假卡 |

---

## 10. 性能与红线

- **不许引第三方库**：词云、动画、拖拽全部用 CSS/原生。项目是零依赖的前端（普通 script）
- 动画只用 `transform` / `border-color`，时长 ≤200ms，`steps()`，禁 `ease`
- 禁 `blur` / `gradient` / `backdrop-filter` / `border-radius > 0` / `opacity` 做分层
- 一次只跑一条气泡动画；8 条气泡不要同帧插入
- `dm-stage` 滚动用原生，不拦截滚轮

---

## 11. 数据映射（`round` → DOM）

| DOM | 数据 |
|---|---|
| 顶部 `CROSS 03/08` | `round.index` |
| `甲方 → 乙方` | `attacker` / `target` 去 `debate.personas` 查名字与身份色 |
| 气泡竖线颜色 | 攻击方身份色 |
| 发言 | `utterance.text` |
| 他听成 | `utterance.guessedClaim`（`他听成：` 前缀已有，去掉重复后再拼） |
| 裂口 | `received.fragments`，用 `·` 连接，不补省略号 |
| 波形 | `received.completeness` → 8/6/4/2 段断线 |
| 战术 | `utterance.tactic`（9px 像素字，放 CROSS 行右侧） |
| 印章 | `stamps[0].fallacy` + `stamps[0].evidenceText`（在 `utterance.text` 里定位高亮为实色块 `#9C31FF` + `#040014` 字） |

---

## 12. 验收清单

- [ ] 点「发起辩驳」弹层立即出现（<100ms），4 张卡已就位
- [ ] 气泡一条条出现，动画是"一顿一顿"的（`steps`），不是平滑滑入
- [ ] 每轮有：CROSS 角标、攻防双方、战术、发言、他听成、裂口、波形、印章（或"本轮无判定"）
- [ ] 印章看起来像"砸下去"的，且只有最新一轮是实色块
- [ ] 攻击方卡片高亮靠**边框 + ATK 角标**，没有任何发光
- [ ] `grep -n "999px\|blur\|gradient\|backdrop\|opacity" web/styles.css`（新增部分）为空
- [ ] 320px 宽下弹层不横向滚动，气泡一行仍能读
- [ ] ESC 关闭后重开，已有轮次还在
- [ ] 自动播放连跑 8 轮不卡、不重复插入
- [ ] 其它四块 UI 与结果页视觉无变化

---

## 13. 落地顺序（建议）

1. **先只换壳**：把现有内联 `.debate-*` 搬进弹层，样式沿用旧的，逻辑不动 → 确认数据都对
2. **再换皮**：套本文第 4–7 节（芯片卡、气泡、印章、飘字）
3. **最后加动效**：出场 `steps`、印章砸、面板抖、自动播放

每步单独提交，出问题能精准回滚。
