/* ==========================================================================
   收藏卡带：数据层 + 全屏旋转木马
   存储沿用 zhitan-saved-tapes，旧结构 {id,title,entries,summary} 会被归一化。
   ========================================================================== */
(() => {
  const STORAGE_KEY = "zhitan-saved-tapes";
  const CAPACITY = 10;
  const STEP = 360 / CAPACITY;
  const DRAG_THRESHOLD = 6;
  const TAPE_LABEL = { owner: "AI 帖主", debate: "AI 辩驳" };

  /* ---------------- 小工具 ---------------- */
  const pad2 = n => String(n).padStart(2, "0");

  function today() {
    const d = new Date();
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  const str = value => (typeof value === "string" ? value : "");

  /* 内容总结的上限。辩论卡会把用户勾选的聊天记录尽量都收进来，
     单条 200 字、最多 12 条，卡面文本框内滚动查看。
     存储层也要按这个上限留，不然写一次就被截断回 4 条。 */
  const SUMMARY_LINES = 12;
  const SUMMARY_CHARS = 200;

  function clipSummaryLine(value) {
    const line = String(value == null ? "" : value);
    return line.length > SUMMARY_CHARS ? line.slice(0, SUMMARY_CHARS) + "…" : line;
  }

  /* ---------------- 存储层 ---------------- */
  function inferTape(raw) {
    if (raw.tape === "owner" || raw.tape === "debate") return raw.tape;
    // 旧数据没有 tape 字段：带「第 N 轮 / 立场 / 谬误」标签的来自辩驳
    const entries = Array.isArray(raw.entries) ? raw.entries : [];
    const fromDebate = entries.some(entry => /轮|立场|谬误/.test(str(entry?.label)));
    return fromDebate ? "debate" : "owner";
  }

  function normalize(raw) {
    if (!raw || typeof raw !== "object") return null;
    const title = str(raw.title).trim();
    if (!title) return null;
    const entries = Array.isArray(raw.entries)
      ? raw.entries
          .filter(entry => entry && typeof entry.text === "string")
          .map(entry => ({ text: entry.text, label: str(entry.label), url: str(entry.url) }))
      : [];
    const summary = Array.isArray(raw.summary)
      ? raw.summary.filter(line => typeof line === "string" && line.trim())
      : [];
    return {
      id: str(raw.id) || title.normalize("NFKC").replace(/[\p{P}\s]+/gu, "").toLowerCase(),
      title,
      tape: inferTape(raw),
      date: str(raw.date),
      clash: str(raw.clash),
      note: str(raw.note),
      summary: summary.length ? summary.slice(0, SUMMARY_LINES) : entries.slice(0, 3).map(entry => entry.text),
      entries,
      savedAt: Number(raw.savedAt) || 0,
    };
  }

  function readAll() {
    let raw;
    try {
      raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    } catch {
      return [];
    }
    if (!Array.isArray(raw)) return [];
    return raw.map(normalize).filter(Boolean);
  }

  function writeAll(cards) {
    const payload = cards.map(card => ({
      id: card.id,
      title: card.title,
      tape: card.tape,
      date: card.date,
      clash: card.clash,
      note: card.note,
      summary: card.summary,
      entries: card.entries,
      savedAt: card.savedAt,
    }));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  }

  function list(tape) {
    const cards = readAll();
    const sorted = cards.slice().sort((a, b) => b.savedAt - a.savedAt);
    return tape ? sorted.filter(card => card.tape === tape) : sorted;
  }

  function counts() {
    const all = readAll();
    return {
      owner: all.filter(card => card.tape === "owner").length,
      debate: all.filter(card => card.tape === "debate").length,
      total: all.length,
    };
  }

  function upsert(card) {
    const cards = readAll();
    const id = str(card.id) || str(card.title).normalize("NFKC").replace(/[\p{P}\s]+/gu, "").toLowerCase();
    const next = {
      id,
      title: str(card.title).trim() || "未命名卡带",
      tape: card.tape === "debate" ? "debate" : "owner",
      date: str(card.date) || today(),
      clash: str(card.clash),
      note: str(card.note),
      summary: Array.isArray(card.summary)
        ? card.summary.filter(Boolean).slice(0, SUMMARY_LINES).map(line => clipSummaryLine(line))
        : [],
      entries: Array.isArray(card.entries) ? card.entries : [],
      savedAt: Date.now(),
    };
    writeAll([next, ...cards.filter(item => item.id !== id)]);
    return next;
  }

  function update(id, patch) {
    const cards = readAll();
    const index = cards.findIndex(card => card.id === id);
    if (index < 0) return null;
    cards[index] = { ...cards[index], ...patch, id };
    writeAll(cards);
    return cards[index];
  }

  function remove(id) {
    writeAll(readAll().filter(card => card.id !== id));
  }

  /* ---------------- 视图 ---------------- */
  let layer;
  let ring;
  let stage;
  let picker;
  let nameEl;
  let hitEl;
  let emptyEl;
  let editEl;
  let searchInput;
  let goBtn;
  /* 「鼠标离开卡片 → 0.5s 后恢复自转」的定时器句柄，0 表示没有待恢复的 */
  let hoverResumeTimer = 0;

  const state = {
    open: false,
    tape: "owner",
    cards: [],
    angle: 0,
    focus: -1,
    flipped: false,
    query: "",
    hits: [],
    /* 搜索命中里的第几张（state.hits 的下标）。-1 = 还没跳转过，
       ← / → 这时走普通的一格旋转；>= 0 时改成在命中的卡片之间跳。 */
    hitCursor: -1,
    editingId: "",
    dragging: false,
    dragStartX: 0,
    dragStartAngle: 0,
    moved: 0,
    clickTimer: 0,
    deleting: false,
    /* 自动旋转：spin 是 rAF 句柄，spinAllowed 是「这场允不允许自转」，
       搜索跳转之后置 false，直到重新打开卡带。 */
    spin: 0,
    spinLast: 0,
    spinAllowed: false,
    /* hoverPaused：这次停下是「鼠标压在卡片上」造成的，鼠标一离开卡片就要
       0.5s 后接着转；箭头 / 拖拽 / 聚焦造成的停不算。 */
    hoverPaused: false,
    hoverX: 0,
    hoverY: 0,
    hoverSet: false,
  };

  function cardSize() {
    const raw = getComputedStyle(layer).getPropertyValue("--ct-card-size").trim();
    const size = parseFloat(raw);
    return Number.isFinite(size) && size > 0 ? size : 272;
  }

  function radius() {
    return (cardSize() / 2) / Math.tan(Math.PI / CAPACITY) * 1.32;
  }

  function applyAngle() {
    ring.style.transform = `rotateY(${state.angle}deg)`;
    updateVisibility();
  }

  // 只显示正前方扇区，身后座位的卡片直接隐藏。
  // 单靠 backface-visibility 不够：.ct-face 有 overflow:hidden，Chrome 下会让背面藏不住。
  function updateVisibility() {
    const seats = ring.querySelectorAll(".ct-seat");
    seats.forEach((seat, i) => {
      const world = (i * STEP + state.angle) % 360;
      const norm = ((world + 540) % 360) - 180;
      seat.classList.toggle("is-behind", Math.abs(norm) > 92);
    });
  }

  function rotateTo(index) {
    const target = -index * STEP;
    const delta = ((target - state.angle) % 360 + 540) % 360 - 180;
    state.angle += delta;
    /* 累加浮点残差会留下 3.4e-14 这种角度，DOM 里就成了 rotateY(3.37508e-14deg)。
       差得极小就直接贴到目标值，视觉上完全一致，但读出来是干净的整数。 */
    if (Math.abs(state.angle - target) < 1e-6) state.angle = target;
    applyAngle();
  }

  function nearestIndex() {
    const raw = Math.round(-state.angle / STEP) % CAPACITY;
    return (raw + CAPACITY) % CAPACITY;
  }

  /* ---------------- 自动旋转 ---------------- */
  /* 进卡带后转盘绕圆心慢慢转：6°/s，一圈 60 秒，慢到能看清卡面。
     鼠标压在卡片上 → 跳到那张卡 + 停住；鼠标离开卡片（往上往下都算）→ 0.5s 后接着转。
     搜索跳转之后 spinAllowed 置 false，这一场就不再自转了。 */
  const SPIN_DEG_PER_SEC = 6;
  /* 离开卡片多久恢复自转。太短会抖，太长就是用户说的「停顿时间太久」 */
  const HOVER_RESUME_MS = 500;

  function canSpin() {
    if (!state.open) return false;
    if (!state.spinAllowed) return false;
    if (prefersMotionReduce()) return false;
    if (state.dragging) return false;
    if (state.focus >= 0 || state.flipped) return false;
    if (editEl && editEl.classList.contains("is-on")) return false;
    return true;
  }

  function startSpin() {
    if (state.spin) return;
    if (!canSpin()) return;
    cancelSpinResume();
    state.hoverPaused = false;
    state.spinLast = 0;
    state.spin = window.requestAnimationFrame(tickSpin);
  }

  function stopSpin() {
    if (state.spin) {
      window.cancelAnimationFrame(state.spin);
      state.spin = 0;
      state.spinLast = 0;
    }
    state.hoverPaused = false;
    cancelSpinResume();
  }

  function cancelSpinResume() {
    if (!hoverResumeTimer) return;
    window.clearTimeout(hoverResumeTimer);
    hoverResumeTimer = 0;
  }

  function scheduleSpinResume() {
    if (hoverResumeTimer) return;
    hoverResumeTimer = window.setTimeout(function () {
      hoverResumeTimer = 0;
      startSpin();
    }, HOVER_RESUME_MS);
  }

  function tickSpin(now) {
    if (!canSpin()) { state.spin = 0; return; }
    if (!state.spinLast) state.spinLast = now;
    const dt = Math.min(0.1, (now - state.spinLast) / 1000);
    state.spinLast = now;
    state.angle -= SPIN_DEG_PER_SEC * dt;
    applyAngle();
    state.spin = window.requestAnimationFrame(tickSpin);
  }

  /* 光标底下是哪张卡：取「没被隐藏、包围盒包含该点、离正前方最近」的那张。
     3D 下卡片会互相压叠，包围盒可能同时命中好几张，所以用角度挑最靠前的。 */
  function seatAtPoint(x, y) {
    if (!ring) return -1;
    let best = -1;
    let bestAngle = Infinity;
    ring.querySelectorAll(".ct-seat").forEach((seat, i) => {
      if (seat.classList.contains("is-behind")) return;
      const box = seat.getBoundingClientRect();
      if (!box.width || !box.height) return;
      if (x < box.left || x > box.right || y < box.top || y > box.bottom) return;
      const world = (i * STEP + state.angle) % 360;
      const norm = Math.abs(((world + 540) % 360) - 180);
      if (norm < bestAngle) { bestAngle = norm; best = i; }
    });
    return best;
  }

  /* 鼠标落到某张卡上：跳到那张卡 + 暂停自转；离开卡片 0.5s 后接着转。
     只在「正在自转」或「刚被鼠标压停」时接管，且跳转要求指针真的移动过 28px ——
     跳转会把卡片挪走，光标底下可能瞬间换成另一张，不加阈值会连锁跳个不停。 */
  const HOVER_JUMP_MIN_MOVE = 28;

  function hoverJump(event) {
    /* 已经停下来（拖过、点过、搜过、聚焦）就不再跟着鼠标跳 ——
       否则用户想点卡面按钮，鼠标一挪转盘就跟着转，按钮永远点不到。 */
    if (!state.spin && !state.hoverPaused) return;
    if (!state.spinAllowed) return;
    if (state.focus >= 0 || state.flipped) return;
    if (editEl && editEl.classList.contains("is-on")) return;
    const index = seatAtPoint(event.clientX, event.clientY);
    if (index < 0) {
      /* 光标已经不在任何卡片上了（从上边、下边、侧面离开都算）→ 0.5s 后接着转。
         这里就是「停顿时间太久」的修复点：以前只有离开整个舞台才恢复。 */
      if (state.hoverPaused) scheduleSpinResume();
      return;
    }
    /* 还压在卡片上：保持停住，撤掉待恢复的定时器 */
    if (state.hoverPaused) {
      cancelSpinResume();
      return;
    }
    if (state.hoverSet) {
      const moved = Math.hypot(event.clientX - state.hoverX, event.clientY - state.hoverY);
      if (moved < HOVER_JUMP_MIN_MOVE) return;
    }
    stopSpin();
    clearFocus();
    rotateTo(index);
    paintSeats();
    /* stopSpin 会把 hoverPaused 清掉，这里重新标上：这次的停是「鼠标压着卡」造成的，
       鼠标一离开就该接着转 */
    state.hoverPaused = true;
    state.hoverX = event.clientX;
    state.hoverY = event.clientY;
    state.hoverSet = true;
  }

  /* ---------------- 卡片节点 ---------------- */
  function buildFront(card, index, total) {
    const face = el("div", "ct-face ct-front");

    const meta = el("div", "ct-meta");
    meta.append(
      el("span", "", card.date || "未记日期"),
      el("span", "", `${pad2(index + 1)} / ${pad2(total)}`),
    );
    face.append(meta);

    face.append(el("h3", "ct-title", card.title));

    const summary = el("div", "ct-summary");
    /* 内容总结整段都渲染出来，靠 CSS 的 max-height + overflow-y 在框内滚。
       以前这里只放前 3 行，后面的行数永远看不到。 */
    const lines = card.summary.length ? card.summary : ["这张卡还没有内容总结，双击卡片可以补充。"];
    for (const line of lines) {
      summary.append(el("div", "ct-summary-line", line));
    }
    /* 框内滚轮上下翻，不要把事件冒泡给舞台（舞台的 wheel 是转盘旋转） */
    summary.addEventListener("wheel", event => {
      if (summary.scrollHeight <= summary.clientHeight + 1) return;
      event.stopPropagation();
    }, { passive: true });
    face.append(summary);

    const clash = el("p", "ct-clash" + (card.clash ? "" : " is-empty"));
    clash.append(el("b", "", "冲突点"));
    clash.append(document.createTextNode("　" + (card.clash || "待补充")));
    face.append(clash);

    const note = el("div", "ct-note");
    note.append(document.createTextNode("备注　"));
    note.append(el("span", "", card.note || "（空，双击可写）"));
    face.append(note);

    /* 卡面底部按钮区。
       「用这张的关键词再探一次」——收藏不是终点，把卡里的精华带回下一次过滤。
       抽词规则不在这里重写，统一走 app.js 的 ZhitanCardBridge.extract。
       按钮带 data-ct-action，点击由舞台的坐标判定统一分发（见 actionAt）。 */
    const words = cardKeywords(card);
    const actions = el("div", "ct-actions");
    const openPost = el("button", "ct-retry");
    openPost.type = "button";
    openPost.dataset.ctAction = "open-workbench";
    openPost.append(el("span", "ct-retry-label", "进工作台 · 辩驳 / 帖主"));
    openPost.title = "若卡带片段带有原帖链接，则取官方原帖后打开 AI 辩驳与 AI 帖主";
    actions.append(openPost);
    const retry = el("button", "ct-retry");
    retry.type = "button";
    retry.dataset.ctAction = "retry";
    retry.append(el("span", "ct-retry-label", "用这张的关键词再探一次"));
    if (!words.length) {
      retry.disabled = true;
      retry.classList.add("is-off");
      retry.title = "这张还没有可提取的关键词";
      retry.append(el("span", "ct-retry-hint", "这张还没有可提取的关键词"));
    } else {
      retry.title = "把这张卡的关键词（" + words.join(" / ") + "）带回搜索";
      /* 卡片本身有单击聚焦 / 双击编辑，舞台还有拖拽旋转，都要挡住 */
      retry.addEventListener("pointerdown", event => event.stopPropagation());
      retry.addEventListener("click", event => {
        event.preventDefault();
        event.stopPropagation();
        retryFromCard(card, words);
      });
    }
    actions.append(retry);

    face.classList.add("has-retry");
    face.append(actions);

    return face;
  }

  /* 从一张卡再探一次：先关掉卡带，再把 title + 关键词交给主程序。
     主程序负责换搜索词、走问卷入口、把词置顶关键词条、在结果页挂来源芯片。 */
  function cardKeywords(card) {
    const bridge = window.ZhitanCardBridge;
    if (!bridge || typeof bridge.extract !== "function") return [];
    try {
      return bridge.extract(card) || [];
    } catch {
      return [];
    }
  }

  function retryFromCard(card, words) {
    close();
    const bridge = window.ZhitanCardBridge;
    if (bridge && typeof bridge.replay === "function") {
      bridge.replay({ title: card.title, keywords: words });
    }
  }

  function openWorkbenchFromCard(card) {
    close();
    const bridge = window.ZhitanCardBridge;
    if (bridge && typeof bridge.openWorkbench === "function") {
      bridge.openWorkbench(card);
    }
  }

  /* 找出「最接近正前方」的那个座位。
     ★ 为什么要自己算：转盘是 preserve-3d，Chrome 做命中测试时会把正面的 .ct-face
     判在它自己的按钮/文本上面（elementsFromPoint 能看到按钮，elementFromPoint 和
     真实点击、真实滚轮都只落到 face），于是卡面按钮看得见点不到、总结框滚不动。
     正前方那个座位没有旋转，包围盒就等于实际绘制区域，按坐标判最可靠。 */
  function frontSeat() {
    if (!ring) return null;
    let front = null;
    let best = 999;
    ring.querySelectorAll(".ct-seat").forEach(seat => {
      const index = Number(seat.dataset.index);
      if (!state.cards[index]) return;
      if (seat.classList.contains("is-behind") || seat.classList.contains("is-gone")) return;
      if (seat.classList.contains("is-flipped")) return;
      const world = (index * STEP + state.angle) % 360;
      const norm = Math.abs(((world + 540) % 360) - 180);
      if (norm < best) {
        best = norm;
        front = seat;
      }
    });
    return front && best <= 8 ? front : null;
  }

  function actionAt(x, y) {
    const front = frontSeat();
    if (!front) return null;
    const card = state.cards[Number(front.dataset.index)];
    if (!card) return null;
    for (const btn of front.querySelectorAll("[data-ct-action]")) {
      if (btn.disabled) continue;
      const r = btn.getBoundingClientRect();
      if (x < r.left || x > r.right || y < r.top || y > r.bottom) continue;
      if (btn.dataset.ctAction === "retry") return () => retryFromCard(card, cardKeywords(card));
      if (btn.dataset.ctAction === "open-workbench") return () => openWorkbenchFromCard(card);
    }
    return null;
  }

  /* 滚轮落在正前方卡片的总结框里，就把滚动交给框，别让它去转转盘。
     同上：真实滚轮的事件目标是 .ct-face，不是 .ct-summary，所以按坐标判。 */
  function summaryAt(x, y) {
    const front = frontSeat();
    if (!front) return null;
    const box = front.querySelector(".ct-summary");
    if (!box) return null;
    const r = box.getBoundingClientRect();
    if (x < r.left || x > r.right || y < r.top || y > r.bottom) return null;
    return box.scrollHeight > box.clientHeight + 1 ? box : null;
  }

  function buildBack(card) {
    const face = el("div", "ct-face ct-back");

    const meta = el("div", "ct-meta");
    meta.append(
      el("span", "", card.date || "未记日期"),
      el("span", "", TAPE_LABEL[card.tape] || "卡带"),
    );
    face.append(meta);

    const mark = el("div", "ct-mark");
    mark.append(el("div", "ct-mark-big", "知探"), el("div", "ct-mark-sub", "SAVED CARD"));
    face.append(mark);

    const foot = el("div", "ct-foot");
    foot.append(document.createTextNode(card.title));
    foot.append(el("br"));
    foot.append(document.createTextNode("再点一下翻回正面"));
    face.append(foot);

    return face;
  }

  function buildGhost() {
    const face = el("div", "ct-face");
    return face;
  }

  function renderRing() {
    const r = radius();
    ring.replaceChildren();
    const total = state.cards.length;

    for (let i = 0; i < CAPACITY; i++) {
      const seat = el("div", "ct-seat");
      seat.dataset.index = String(i);
      seat.style.transform = `rotateY(${i * STEP}deg) translateZ(${r}px)`;

      const cardNode = el("div", "ct-card");
      const card = state.cards[i];

      if (!card) {
        seat.classList.add("is-ghost");
        cardNode.append(buildGhost());
      } else {
        cardNode.append(buildFront(card, i, total), buildBack(card));
        cardNode.addEventListener("click", () => onCardClick(i));
        cardNode.addEventListener("dblclick", event => {
          event.preventDefault();
          onCardDoubleClick(i);
        });
      }

      seat.append(cardNode);
      ring.append(seat);
    }
  }

  function paintSeats() {
    const seats = ring.querySelectorAll(".ct-seat");
    seats.forEach((seat, i) => {
      seat.classList.remove("is-focus", "is-dim", "is-hit", "is-flipped");
      if (state.focus === i) {
        seat.classList.add("is-focus");
        if (state.flipped) seat.classList.add("is-flipped");
      }
    });

    if (state.hits.length) {
      seats.forEach((seat, i) => {
        if (state.hits.includes(i)) seat.classList.add("is-hit");
        else if (state.cards[i]) seat.classList.add("is-dim");
      });
    } else if (state.focus >= 0) {
      seats.forEach((seat, i) => {
        if (i !== state.focus && state.cards[i]) seat.classList.add("is-dim");
      });
    }
  }

  function updateEmpty() {
    const empty = state.cards.length === 0;
    emptyEl.classList.toggle("is-on", empty);
    // 空态文案会压在正前方那张空卡上，给层打个标记让空卡收掉自己的角标
    if (layer) layer.classList.toggle("is-empty", empty);
    if (!empty) return;
    const title = emptyEl.querySelector("h3");
    const desc = emptyEl.querySelector("p");
    if (title) title.textContent = `${TAPE_LABEL[state.tape]}卡带还是空的`;
    if (desc) {
      desc.textContent = state.tape === "debate"
        ? "在工作台保存一段辩驳片段，就会落成一张卡。卡片由系统按官方 Title / Summary 自动总结，你可以自己改。"
        : "在工作台保存一段帖主对话，就会落成一张卡。卡片由系统按官方 Title / Summary 自动总结，你可以自己改。";
    }
  }

  function updatePicker() {
    if (!picker) return;
    picker.querySelectorAll(".ct-cell").forEach(cell => {
      const key = cell.dataset.tape;
      const size = state.cards.length && key === state.tape
        ? state.cards.length
        : counts()[key] || 0;
      const small = cell.querySelector("small");
      if (small) small.textContent = `${size} 张`;
      cell.classList.toggle("is-active", key === state.tape);
      cell.setAttribute("aria-pressed", String(key === state.tape));
    });
    if (nameEl) nameEl.textContent = `收藏卡带 · ${TAPE_LABEL[state.tape]}`;
  }

  /* ---------------- 交互 ---------------- */
  function clearFocus() {
    state.focus = -1;
    state.flipped = false;
  }

  function step(direction) {
    stopSpin();
    clearFocus();
    /* 自转时角度是任意值（比如 -12.3°），直接 -36 会一直歪着。
       先把角度吸附到最近的座位上再走一格。 */
    const base = Math.round(state.angle / STEP) * STEP;
    state.angle = base - direction * STEP;
    applyAngle();
    paintSeats();
  }

  function onCardClick(index) {
    if (state.moved > DRAG_THRESHOLD) return;
    if (!state.cards[index]) return;
    stopSpin();
    window.clearTimeout(state.clickTimer);
    state.clickTimer = window.setTimeout(() => {
      if (state.focus === index) {
        // 已聚焦：翻面
        state.flipped = !state.flipped;
        paintSeats();
        return;
      }
      state.focus = index;
      state.flipped = false;
      rotateTo(index);
      paintSeats();
    }, 180);
  }

  function onCardDoubleClick(index) {
    window.clearTimeout(state.clickTimer);
    if (!state.cards[index]) return;
    state.focus = index;
    state.flipped = false;
    rotateTo(index);
    paintSeats();
    openEdit(index);
  }

  /* ---------------- 编辑 ---------------- */
  function openEdit(index) {
    const card = state.cards[index];
    if (!card) return;
    stopSpin();
    state.editingId = card.id;
    editEl.classList.remove("is-compact");
    editEl.classList.add("is-on");

    const head = editEl.querySelector(".ct-edit-head h4");
    if (head) head.textContent = "编辑这张卡（系统已自动总结，可自行修改）";

    const actions = editEl.querySelector(".ct-edit-actions");
    if (actions) {
      actions.replaceChildren();
      const del = el("button", "ct-btn is-danger", "删除这张卡");
      del.type = "button";
      del.dataset.action = "delete";
      const cancel = el("button", "ct-btn", "取消");
      cancel.type = "button";
      cancel.dataset.action = "cancel";
      const save = el("button", "ct-btn is-primary", "保存修改");
      save.type = "button";
      save.dataset.action = "save";
      actions.append(del, cancel, save);
    }

    const map = {
      "ct-edit-title": card.title,
      "ct-edit-date": card.date,
      "ct-edit-summary": card.summary.join("\n"),
      "ct-edit-clash": card.clash,
      "ct-edit-note": card.note,
    };
    for (const [id, value] of Object.entries(map)) {
      const field = document.getElementById(id);
      if (field) field.value = value;
    }
    const first = document.getElementById("ct-edit-title");
    if (first) first.focus();
  }

  function closeEdit() {
    if (!editEl) return;
    editEl.classList.remove("is-on", "is-compact");
    state.editingId = "";
  }

  function saveEdit() {
    const card = state.cards.find(item => item.id === state.editingId);
    if (!card) {
      closeEdit();
      return;
    }
    const read = id => {
      const field = document.getElementById(id);
      return field ? field.value.trim() : "";
    };
    const summary = read("ct-edit-summary").split(/\n+/).map(line => line.trim()).filter(Boolean).slice(0, SUMMARY_LINES);
    update(card.id, {
      title: read("ct-edit-title") || card.title,
      date: read("ct-edit-date"),
      clash: read("ct-edit-clash"),
      note: read("ct-edit-note"),
      summary,
    });
    closeEdit();
    reload();
    refreshEntry();
  }

  /* 第一步：只切到确认态，把舞台让出来，先不播动画 */
  function startDelete() {
    const card = state.cards.find(item => item.id === state.editingId);
    if (!card || state.deleting) return;
    state.deleting = true;

    editEl.classList.add("is-compact");
    const head = editEl.querySelector(".ct-edit-head h4");
    if (head) head.textContent = "删除这张卡？卡片会上下分开后消失";
    const actions = editEl.querySelector(".ct-edit-actions");
    if (actions) {
      actions.replaceChildren();
      const confirm = el("button", "ct-btn is-danger", "确认删除");
      confirm.type = "button";
      confirm.dataset.action = "confirm-delete";
      const cancel = el("button", "ct-btn", "取消");
      cancel.type = "button";
      cancel.dataset.action = "cancel-delete";
      actions.append(confirm, cancel);
    }
  }

  /* 第二步：播分离动画，落幕后真正删掉 */
  function finishDelete() {
    const card = state.cards.find(item => item.id === state.editingId);
    if (!card) return;
    const id = card.id;
    const seat = ring.querySelector(`.ct-seat[data-index="${state.focus}"]`);
    if (seat) seat.classList.add("is-gone");

    const split = el("div", "ct-split");
    const front = buildFront(card, Math.max(0, state.focus), state.cards.length);
    const makeHalf = position => {
      const half = el("div", "ct-split-half " + position);
      const inner = el("div", "ct-split-inner");
      for (const child of Array.from(front.childNodes)) inner.append(child.cloneNode(true));
      half.append(inner);
      return half;
    };
    split.append(makeHalf("top"), makeHalf("bottom"));
    for (const cls of ["d1", "d2", "d3", "d4"]) split.append(el("span", "ct-dust " + cls));
    layer.append(split);

    window.setTimeout(() => {
      if (seat) seat.classList.remove("is-gone");
      const node = layer.querySelector(".ct-split");
      if (node) node.remove();
      remove(id);
      state.deleting = false;
      closeEdit();
      reload();
      refreshEntry();
    }, 900);
  }

  /* 取消删除：把动画和隐藏都收回去 */
  function cancelDelete() {
    state.deleting = false;
    const seat = ring.querySelector(`.ct-seat[data-index="${state.focus}"]`);
    if (seat) seat.classList.remove("is-gone");
    const split = layer.querySelector(".ct-split");
    if (split) split.remove();
    closeEdit();
  }

  /* ---------------- 搜索 ---------------- */
  function matches(card, query) {
    const haystack = [card.date, card.title, card.clash, card.note, ...card.summary].join(" ").toLowerCase();
    return haystack.includes(query);
  }

  function applySearch(jump) {
    const query = state.query.trim().toLowerCase();
    if (!query) {
      state.hits = [];
      state.hitCursor = -1;
      hitEl.classList.remove("is-on");
      /* 清空搜索框 = 这一场的「搜索跳转」结束，把自转还回去。
         否则用户搜过一次、把内容删掉以后转盘就再也不转了。
         聚焦 / 翻面 / 拖拽时 canSpin() 仍会拦住，不会误转。 */
      if (!state.spinAllowed) {
        state.spinAllowed = true;
        state.hoverSet = false;
        state.hoverPaused = false;
        cancelSpinResume();
        startSpin();
      }
      paintSeats();
      return;
    }
    state.hits = state.cards.map((card, index) => (matches(card, query) ? index : -1)).filter(index => index >= 0);
    state.hitCursor = -1;
    if (!state.hits.length) {
      hitEl.textContent = `没有卡片命中「${state.query.trim()}」`;
    } else if (jump) {
      state.hitCursor = 0;
      updateHitLabel();
    } else {
      hitEl.textContent = `命中 ${state.hits.length} 张 · 回车跳转${hintArrows()}`;
    }
    hitEl.classList.add("is-on");
    if (jump && state.hits.length) {
      clearFocus();
      rotateTo(state.hits[0]);
      /* 搜索跳转之后这一场不再自转，否则刚转到的卡片会被慢慢转走 */
      stopSpin();
      state.spinAllowed = false;
    }
    paintSeats();
  }

  function hintArrows() {
    /* 只有「已经跳转过」才提箭头 —— 光敲字还没回车时，← → 走的是普通的一格旋转 */
    return state.hits.length > 1 && state.hitCursor >= 0 ? " · ← → 逐张切换" : "";
  }

  /* 「命中 N 张 · 已转到第 k 张 · ← → 逐张切换」 */
  function updateHitLabel() {
    if (!hitEl || !state.hits.length) return;
    const total = state.hits.length;
    const cur = state.hitCursor >= 0 ? state.hitCursor + 1 : 1;
    hitEl.textContent = `命中 ${total} 张 · 已转到第 ${cur} 张${hintArrows()}`;
  }

  /* 命中里前后跳：右箭头 1→2→…→N→1，左箭头 N→…→2→1→N。
     返回 false 表示当前没有「搜索跳转」上下文，调用方退回普通的一格旋转。 */
  function stepHit(direction) {
    const total = state.hits.length;
    if (total < 2) return false;
    if (state.hitCursor < 0) return false;
    const next = (state.hitCursor + direction + total) % total;
    state.hitCursor = next;
    stopSpin();
    clearFocus();
    rotateTo(state.hits[next]);
    paintSeats();
    updateHitLabel();
    return true;
  }

  function navStep(direction) {
    if (stepHit(direction)) return;
    step(direction);
  }

  /* ---------------- 打开 / 关闭 ---------------- */
  function reload() {
    state.cards = list(state.tape);
    if (state.focus >= state.cards.length) clearFocus();
    renderRing();
    paintSeats();
    updateEmpty();
    updatePicker();
  }

  /* 原位展开：从点击按钮圆心揭示，关闭时收回到同一点。时长/缓动与小屋、账户同一套。 */
  const REVEAL_MS = 560;
  const REVEAL_EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
  let tapeReveal = null;

  function prefersMotionReduce() {
    return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function revealRadius(x, y) {
    const w = window.innerWidth || 0;
    const h = window.innerHeight || 0;
    return Math.ceil(Math.max(
      Math.hypot(x, y),
      Math.hypot(w - x, y),
      Math.hypot(x, h - y),
      Math.hypot(w - x, h - y),
    )) + 2;
  }

  function originFromEl(el) {
    if (!el || typeof el.getBoundingClientRect !== "function") return null;
    const box = el.getBoundingClientRect();
    if (!box.width || !box.height) return null;
    return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  }

  function currentClipRadius(el, fallback) {
    const raw = (el && getComputedStyle(el).clipPath) || "";
    const match = raw.match(/circle\(([-0-9.]+)px/i);
    return match ? Number(match[1]) : fallback;
  }

  function applyClip(el, x, y, r) {
    el.style.clipPath = "circle(" + r + "px at " + x + "px " + y + "px)";
  }

  function clearTapeClip() {
    if (!layer) return;
    layer.style.clipPath = "";
    layer.classList.remove("is-reveal", "is-reveal-out");
  }

  function cancelTapeReveal(keepClip) {
    if (tapeReveal && tapeReveal.anim) {
      if (keepClip) {
        try { tapeReveal.anim.commitStyles(); } catch (err) {}
      }
      try { tapeReveal.anim.cancel(); } catch (err) {}
    }
    if (!keepClip) {
      clearTapeClip();
      tapeReveal = null;
    } else if (tapeReveal) {
      tapeReveal.anim = null;
    }
  }

  function finishTapeClose() {
    if (!layer) return;
    state.open = false;
    stopSpin();
    cancelTapeReveal(false);
    layer.classList.remove("is-on");
    document.body.classList.remove("ct-locked");
    const split = layer.querySelector(".ct-split");
    if (split) split.remove();
    if (ring) ring.querySelectorAll(".ct-seat").forEach(seat => seat.classList.remove("is-gone"));
    state.deleting = false;
  }

  function resolveOpenOrigin(originEl) {
    const fromEl = originFromEl(originEl);
    if (fromEl) return fromEl;
    if (tapeReveal && tapeReveal.x != null) return { x: tapeReveal.x, y: tapeReveal.y };
    return null;
  }

  /* 街机模式下给展开的圆边描一圈电流 —— 和「切到街机模式」的转场是同一套观感。
     半径每帧从 layer 的 computed clip-path 读，天然跟裁切同步，不用自己复算缓动。 */
  function arcHash(a, b) {
    let x = (Math.imul((a | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b | 0) + 0x165667b1, 0xc2b2ae35)) >>> 0;
    x = Math.imul(x ^ (x >>> 16), 0x7feb9d19) >>> 0;
    return (x >>> 0) / 4294967296;
  }

  function playTapeArc(x, y, radius) {
    if (document.documentElement.getAttribute("data-theme") !== "arcade") return;
    if (prefersMotionReduce()) return;
    const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    const seed = Math.floor(Math.random() * 99991) + 1;
    const canvas = document.createElement("canvas");
    canvas.className = "ct-arc";
    canvas.setAttribute("aria-hidden", "true");
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:240;";
    document.body.append(canvas);
    const ctx = canvas.getContext("2d");
    if (!ctx) { canvas.remove(); return; }
    let raf = 0;
    const stop = () => {
      if (raf) window.cancelAnimationFrame(raf);
      raf = 0;
      canvas.remove();
    };
    const paint = (r) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const p = radius ? Math.min(1, r / radius) : 1;
      const flicker = 0.82 + arcHash(seed, Math.floor(p * 48)) * 0.18;
      const ring = (rr, width, color, alpha, additive) => {
        ctx.globalCompositeOperation = additive ? "lighter" : "source-over";
        ctx.beginPath();
        ctx.arc(x, y, Math.max(0.5, rr), 0, Math.PI * 2);
        ctx.lineWidth = width;
        ctx.strokeStyle = color;
        ctx.globalAlpha = alpha;
        ctx.stroke();
      };
      /* 亮侧（米白）用不透明青打底，暗侧靠 additive 辉光，两边都看得见 */
      ring(r, 18, "rgba(0,132,198,0.40)", 1, false);
      ring(r, 9, "rgba(0,200,238,0.90)", 1, false);
      ring(r, 3, "rgba(232,255,255,0.98)", 1, false);
      ring(r, 54, "rgba(0,240,255,1)", 0.09 * flicker, true);
      ring(r, 26, "rgba(0,240,255,1)", 0.18 * flicker, true);
      ring(r, 12, "rgba(120,250,255,1)", 0.38 * flicker, true);
      /* 圆是按整像素裁的，暗底上边界有锯齿；内侧补一圈柔光糊过去 */
      ring(r - 4, 14, "rgba(0,240,255,1)", 0.26 * flicker, true);
      ring(r - 8, 30, "rgba(0,240,255,1)", 0.12 * flicker, true);
      /* 抖动电弧：贴着分界线内外跳，光靠几个同心圆会像「一圈光带」而不是电流 */
      const segs = 72;
      ctx.beginPath();
      for (let i = 0; i <= segs; i += 1) {
        const a = (i / segs) * Math.PI * 2;
        const j = (arcHash(seed + i, Math.floor(p * 30) + i) - 0.5) * 18;
        const rr = Math.max(0.5, r + j);
        const px = x + Math.cos(a) * rr;
        const py = y + Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.globalCompositeOperation = "source-over";
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = "rgba(0,240,255,1)";
      ctx.globalAlpha = 0.45 * flicker;
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    };
    const tick = () => {
      const raw = (layer && getComputedStyle(layer).clipPath) || "";
      const match = raw.match(/circle\(([-0-9.]+)px/i);
      const r = match ? Number(match[1]) : radius;
      paint(r);
      /* clip 收满后行内样式被清掉，computed 变 none，r 兜到 radius，这里自然收尾 */
      if (r >= radius - 0.5) { stop(); return; }
      raf = window.requestAnimationFrame(tick);
    };
    paint(0);
    raf = window.requestAnimationFrame(tick);
    /* 兜底：后台标签页 rAF 会停，别把 canvas 永久留在页面上 */
    window.setTimeout(stop, REVEAL_MS + 600);
  }

  function playTapeReveal(origin, opening, fromZero) {
    if (!layer || !origin) return;
    const radius = origin.r != null ? origin.r : revealRadius(origin.x, origin.y);
    cancelTapeReveal(true);
    /* fromZero：换带时上一次展开的终值已经被 commitStyles 写成行内样式，
       照 currentClipRadius 读会从满圆接着长，几乎看不出动。强制从 0 起。 */
    const startR = fromZero ? 0 : currentClipRadius(layer, opening ? 0 : radius);
    const endR = opening ? radius : 0;
    layer.classList.toggle("is-reveal", opening);
    layer.classList.toggle("is-reveal-out", !opening);
    applyClip(layer, origin.x, origin.y, startR);
    void layer.offsetWidth;
    const anim = layer.animate(
      [
        { clipPath: "circle(" + startR + "px at " + origin.x + "px " + origin.y + "px)" },
        { clipPath: "circle(" + endR + "px at " + origin.x + "px " + origin.y + "px)" },
      ],
      { duration: REVEAL_MS, easing: REVEAL_EASE, fill: "forwards" },
    );
    if (opening) playTapeArc(origin.x, origin.y, radius);
    tapeReveal = { x: origin.x, y: origin.y, r: radius, anim, closing: !opening };
    const done = function () {
      if (!tapeReveal || tapeReveal.anim !== anim) return;
      if (opening) {
        layer.style.clipPath = "";
        layer.classList.add("is-reveal");
        layer.classList.remove("is-reveal-out");
        tapeReveal.anim = null;
        /* fill:forwards 会让动画终值一直挂着，computed 永远停在 circle(满圆)：
           既让下一次展开从满圆接着长（看不出动），也让电弧一上来就判定「已收满」立刻消失。
           收尾必须 cancel 掉，行内样式被清空后 computed 才是 none。 */
        try { anim.cancel(); } catch (err) {}
      } else {
        finishTapeClose();
      }
    };
    anim.finished.then(done, done);
  }

  function fillLayer(tape) {
    state.tape = tape === "debate" ? "debate" : "owner";
    state.angle = 0;
    clearFocus();
    state.query = "";
    state.hits = [];
    state.hitCursor = -1;
    state.deleting = false;
    state.hoverSet = false;
    if (searchInput) searchInput.value = "";
    if (hitEl) hitEl.classList.remove("is-on");
    if (picker) picker.classList.remove("is-open");
    closeEdit();
    reload();
    applyAngle();
    if (goBtn) goBtn.disabled = true;
    /* 每次进卡带都重新允许自转（上一场的搜索跳转不该影响这一场） */
    state.spinAllowed = true;
    startSpin();
  }

  function open(tape, originEl) {
    if (!layer) return;
    if (tape === "auto") {
      const stats = counts();
      tape = stats.debate > stats.owner ? "debate" : "owner";
    }
    const midClose = !!(tapeReveal && tapeReveal.closing && layer.classList.contains("is-on"));
    const alreadyOpen = state.open && layer.classList.contains("is-on") && !midClose;
    if (alreadyOpen) {
      fillLayer(tape);
      return;
    }
    state.open = true;
    document.body.classList.add("ct-locked");
    const origin = resolveOpenOrigin(originEl);
    if (prefersMotionReduce() || !origin) {
      cancelTapeReveal(false);
      layer.classList.add("is-on");
      fillLayer(tape);
      return;
    }
    if (!midClose) {
      applyClip(layer, origin.x, origin.y, 0);
    }
    layer.classList.add("is-on");
    fillLayer(tape);
    playTapeReveal(origin, true);
  }

  function close() {
    if (!layer) return;
    if (!state.open && !(tapeReveal && layer.classList.contains("is-on"))) return;
    state.open = false;
    stopSpin();
    closeEdit();
    const saved = tapeReveal;
    const origin = saved && saved.x != null
      ? { x: saved.x, y: saved.y, r: saved.r }
      : null;
    if (prefersMotionReduce() || !origin) {
      finishTapeClose();
      return;
    }
    playTapeReveal(origin, false);
  }

  /* ---------------- 账户页入口 ---------------- */
  function refreshEntry() {
    const stats = counts();
    document.querySelectorAll("[data-tape-count]").forEach(node => {
      const key = node.dataset.tapeCount;
      node.textContent = `${stats[key] || 0} 张`;
    });
    document.querySelectorAll("[data-tape-last]").forEach(node => {
      const key = node.dataset.tapeLast;
      const cards = list(key);
      node.textContent = cards.length ? cards[0].title : "还没有卡片";
    });
    document.querySelectorAll("[data-tape-entry]").forEach(node => {
      const key = node.dataset.tapeEntry;
      const count = stats[key] || 0;
      node.classList.toggle("is-empty", count === 0);
      const badge = node.querySelector("[data-tape-count]");
      if (badge) badge.textContent = `${count} 张`;
    });
    const total = document.getElementById("tape-total");
    if (total) total.textContent = String(stats.total);
  }

  /* ---------------- 绑定 ---------------- */
  function bind() {
    layer = document.getElementById("ct-layer");
    if (!layer) return;
    ring = document.getElementById("ct-ring");
    stage = layer.querySelector(".ct-stage");
    picker = document.getElementById("ct-picker");
    nameEl = document.getElementById("ct-name");
    hitEl = document.getElementById("ct-hit");
    emptyEl = document.getElementById("ct-empty");
    editEl = document.getElementById("ct-edit");
    searchInput = document.getElementById("ct-search-input");
    goBtn = document.getElementById("ct-go");

    document.getElementById("ct-toggle").addEventListener("click", () => {
      picker.classList.toggle("is-open");
      const open = picker.classList.contains("is-open");
      document.getElementById("ct-toggle").setAttribute("aria-expanded", String(open));
    });

    picker.querySelectorAll(".ct-cell").forEach(cell => {
      cell.addEventListener("click", () => {
        /* 菜单一收单元格就不可见了，先把中心点量下来当展开原点 */
        const box = cell.getBoundingClientRect();
        const origin = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
        state.tape = cell.dataset.tape === "debate" ? "debate" : "owner";
        state.angle = 0;
        clearFocus();
        state.hits = [];
        state.query = "";
        if (searchInput) searchInput.value = "";
        if (hitEl) hitEl.classList.remove("is-on");
        picker.classList.remove("is-open");
        reload();
        applyAngle();
        /* 换带也走一次原位展开：从刚点的单元格圆着长出来，和打开卡带同一套曲线 */
        if (box.width && box.height && !prefersMotionReduce()) playTapeReveal(origin, true, true);
      });
    });

    const closeBtn = document.getElementById("ct-close");
    closeBtn.addEventListener("click", close);
    let closeInner = closeBtn.querySelector(".zhtan-magnet__inner");
    if (!closeInner) {
      closeInner = document.createElement("span");
      closeInner.className = "zhtan-magnet__inner";
      while (closeBtn.firstChild) closeInner.appendChild(closeBtn.firstChild);
      closeBtn.appendChild(closeInner);
    }
    if (window.ZhtanCover && typeof window.ZhtanCover.bindMagnet === "function") {
      window.ZhtanCover.bindMagnet(closeBtn, closeInner, {
        padding: 80,
        magnetStrength: 3.4,
        maxOffset: 8,
        scale: 1.015,
        tilt: 1.5,
      });
    }
    document.getElementById("ct-arrow-prev").addEventListener("click", () => navStep(-1));
    document.getElementById("ct-arrow-next").addEventListener("click", () => navStep(1));

    // 点击舞台空白处取消聚焦
    stage.addEventListener("click", event => {
      if (event.target === stage || event.target === ring) {
        clearFocus();
        paintSeats();
      }
    });

    // 滚轮旋转（落在总结框里时改成框内滚动）
    stage.addEventListener("wheel", event => {
      if (Math.abs(event.deltaY) < 4) return;
      const box = summaryAt(event.clientX, event.clientY);
      if (box) {
        event.preventDefault();
        box.scrollTop += event.deltaY;
        return;
      }
      event.preventDefault();
      navStep(event.deltaY > 0 ? 1 : -1);
    }, { passive: false });

    // 拖拽旋转
    stage.addEventListener("pointerdown", event => {
      if (event.button !== 0) return;
      stopSpin();
      state.dragging = true;
      state.moved = 0;
      state.dragStartX = event.clientX;
      state.dragStartAngle = state.angle;
      ring.classList.add("is-dragging");
    });

    stage.addEventListener("pointermove", event => {
      if (!state.dragging) {
        hoverJump(event);
        return;
      }
      const dx = event.clientX - state.dragStartX;
      state.moved = Math.max(state.moved, Math.abs(dx));
      state.angle = state.dragStartAngle + dx * 0.22;
      applyAngle();
    });

    const endDrag = () => {
      if (!state.dragging) return;
      state.dragging = false;
      ring.classList.remove("is-dragging");
      // 吸附到最近座位
      const snapped = Math.round(state.angle / STEP) * STEP;
      state.angle = snapped;
      applyAngle();
      /* 单击（不是拖拽）也会把自转停掉；松手后 0.5s 接着转。
         如果这一下把卡片聚焦了，canSpin() 会拦住，不会误转。 */
      if (state.moved <= DRAG_THRESHOLD && state.spinAllowed) scheduleSpinResume();
      window.setTimeout(() => { state.moved = 0; }, 40);
    };
    /* ★ 卡面按钮的点，必须在这里自己按坐标判，不能指望 DOM 冒泡。
       转盘是 preserve-3d，Chrome 命中测试会把正面的 .ct-face 判在它自己的
       按钮上面：按钮看得见、真实鼠标点不到（elementFromPoint 只返回 face）。
       所以「没拖动过」就在坐标上判一次，命中就吃掉这次点击，顺手把
       state.moved 顶高，压掉随后卡片自身的 click（否则会把卡片翻面）。 */
    stage.addEventListener("pointerup", event => {
      if (state.dragging && state.moved <= DRAG_THRESHOLD) {
        const run = actionAt(event.clientX, event.clientY);
        if (run) {
          endDrag();
          state.moved = 999;
          run();
          return;
        }
      }
      endDrag();
    });
    stage.addEventListener("pointercancel", endDrag);
    stage.addEventListener("pointerleave", () => {
      endDrag();
      /* 鼠标离开舞台 = 不在看某张卡了，自转立刻接着走（搜索跳转后 spinAllowed
         已经是 false，这里自然不会再转）。hoverSet 也清掉，下次进来重新判位置。 */
      state.hoverSet = false;
      state.hoverPaused = false;
      cancelSpinResume();
      startSpin();
    });

    // 搜索
    searchInput.addEventListener("input", () => {
      state.query = searchInput.value;
      if (goBtn) goBtn.disabled = !state.query.trim();
      applySearch(false);
    });
    searchInput.addEventListener("keydown", event => {
      if (event.key === "Enter") {
        event.preventDefault();
        applySearch(true);
      }
    });
    if (goBtn) {
      goBtn.addEventListener("click", () => applySearch(true));
    }

    // 编辑气泡
    editEl.addEventListener("click", event => {
      const button = event.target.closest("[data-action]");
      if (!button) return;
      const action = button.dataset.action;
      if (action === "cancel") closeEdit();
      else if (action === "save") saveEdit();
      else if (action === "delete") startDelete();
      else if (action === "cancel-delete") cancelDelete(); else if (action === "confirm-delete") {
        finishDelete();
      }
    });

    // 键盘
    document.addEventListener("keydown", event => {
      if (!state.open) return;
      if (event.key === "Escape") {
        if (editEl.classList.contains("is-on")) {
          if (state.deleting) cancelDelete();
          else closeEdit();
        } else {
          close();
        }
        return;
      }
      if (editEl.classList.contains("is-on")) return;
      if (event.key === "ArrowLeft") { event.preventDefault(); navStep(-1); }
      else if (event.key === "ArrowRight") { event.preventDefault(); navStep(1); }
    });

    // 尺寸变化重建
    let resizeTimer = 0;
    window.addEventListener("resize", () => {
      if (!state.open) return;
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        renderRing();
        paintSeats();
      }, 160);
    });

    // 账户页 / 工作台入口：从按钮原位圆形展开
    document.querySelectorAll("[data-open-tape]").forEach(node => {
      node.addEventListener("click", () => open(node.dataset.openTape, node));
    });

    window.addEventListener("storage", event => {
      if (event.key !== STORAGE_KEY) return;
      refreshEntry();
      if (state.open) reload();
    });
  }

  /* ---------------- 对外接口 ---------------- */
  window.ZhitanCardtape = {
    open,
    close,
    refresh: refreshEntry,
    list,
    counts,
    save(card) {
      const saved = upsert(card);
      refreshEntry();
      if (state.open) reload();
      return saved;
    },
    remove(id) {
      remove(id);
      refreshEntry();
      if (state.open) reload();
    },
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      bind();
      refreshEntry();
    });
  } else {
    bind();
    refreshEntry();
  }
})();
