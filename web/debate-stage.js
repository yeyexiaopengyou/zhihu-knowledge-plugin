/* ==========================================================================
   像素街机辩驳舞台 · 渲染与时间轴
   - 只用 DOM + CSS steps 动画，不引任何库
   - 与后端数据解耦：接一个 { personas, rounds } 就能跑
   - 交互时序按美术规格：四框依次上屏(340ms) → 停 1100ms → 按句刷屏(1300ms)
             → 被点名亮白环 + 拉线 → 有谬误的发言 1000ms 后砸章
   ========================================================================== */
(function () {
  "use strict";

  var CH = ["甲", "乙", "丙", "丁"];
  var ID = ["#9C31FF", "#98E63C", "#FF25F5", "#5DCA62"];
  var HARD = { 人身攻击: 1 }; // 人身攻击用玫红（最重的那类），其余紫色

  var T = {
    winIn: 340,      // 四框间隔
    afterWindows: 1100,
    betweenMsgs: 1300,
    hitRing: 500,
    stampDelay: 1000,
    punchFly: 280,   // 小人飞身出招（steps 6 帧）
    counter: 220,    // 挨打后回敬的间隔
    windup: 120,     // 前摇：先蹲一下、窗口闪一帧，再飞出去
    hitStop: 80,     // 命中定格：整场 animation 暂停 80ms
    shakeMs: 120,    // 震屏时长
    shakeAmp: 2,     // 震屏幅度（px）
    push: 3,         // 被打窗口往反方向推几 px
    numberMs: 760,   // 命中数字停留
    crtOn: 420,      // CRT 开机时长（CSS 里同值，改两边一起改）
    crtOff: 340,     // CRT 关机时长
  };

  function el(tag, cls) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    return node;
  }

  function text(node, value) {
    node.textContent = value == null ? "" : String(value);
    return node;
  }

  // ===================== 滚动：智能自动跟随 =====================
  // 用户要求：鼠标滚轮能往上翻历史；用户往上翻的时候**绝对不许**把视角拽回底部；
  // 只有「贴着底部（50px 内）」时才跟随新消息。所有消息容器都走这一套。
  var SCROLL_PIN_GAP = 50;
  function nearBottom(node, gap) {
    if (!node) return true;
    var limit = gap == null ? SCROLL_PIN_GAP : gap;
    return node.scrollHeight - node.scrollTop - node.clientHeight <= limit;
  }
  function bindAutoScroll(node, stage) {
    if (!node || node.dataset.scrollBound === "1") return node;
    node.dataset.scrollBound = "1";
    node.dataset.pinned = "1";
    node.addEventListener("scroll", function () {
      var pinned = nearBottom(node) ? "1" : "0";
      if (node.dataset.pinned !== pinned) {
        node.dataset.pinned = pinned;
        // 用户自己滑回底部 → 清掉「有新发言」标记
        if (pinned === "1" && stage) stage.pendingNew = false;
        if (stage) stage.updateJumpLatest();
      }
    }, { passive: true });
    return node;
  }
  // 贴底就跟随（平滑），用户往上翻过就一动不动
  function stickToLatest(node, smooth) {
    if (!node) return;
    // 用户主动往上翻（离底超过 50px）→ 一动不动，这是「不抢视角」的核心
    if (node.dataset.pinned === "0" && !nearBottom(node)) return;
    node.dataset.pinned = "1";
    // 自动跟随用瞬时贴底：平滑滚动会让「到底了没有」有几百毫秒不确定，
    // 真机上还会和用户滚轮抢；只有点「回到底部」按钮才走平滑。
    if (smooth) {
      try { node.scrollTo({ top: node.scrollHeight, behavior: "smooth" }); return; } catch (err) { /* 退回瞬时 */ }
    }
    node.scrollTop = node.scrollHeight;
  }

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  // 卡面不再截成半句：优先用「一句话观点」，没有就退回原标签
  function stanceText(persona) {
    return String(persona.headline || persona.stanceLabel || persona.belief || "").trim();
  }

  function campLabel(persona) {
    return String(persona.camp || "").trim();
  }

  // 静态波形：完整度越低缺口越多（8/6/4/2 段）
  function waveSvg(completeness) {
    var value = Number(completeness);
    if (!Number.isFinite(value)) value = 0.3;
    var segments = value <= 0.15 ? 8 : value <= 0.25 ? 6 : value <= 0.32 ? 4 : 2;
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "ds-wave");
    svg.setAttribute("viewBox", "0 0 120 16");
    svg.setAttribute("preserveAspectRatio", "none");
    var tick = document.createElementNS("http://www.w3.org/2000/svg", "line");
    tick.setAttribute("x1", "0"); tick.setAttribute("x2", "120");
    tick.setAttribute("y1", "15.5"); tick.setAttribute("y2", "15.5");
    svg.appendChild(tick);
    var step = 120 / segments;
    for (var i = 0; i < segments; i += 1) {
      var x1 = i * step + 1;
      var x2 = (i + 1) * step - 2;
      if (x2 <= x1) continue;
      var line = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
      var y1 = 4 + (i % 3) * 3;
      var y2 = 4 + ((i + 1) % 3) * 3;
      line.setAttribute("points", x1 + "," + y1 + " " + x2 + "," + y2);
      svg.appendChild(line);
    }
    return svg;
  }

  // 芯片卡：44×28 外壳 + 上下各 4 根 1px 引脚 + 中心 30×16 身份色实块（外 2px 缓冲）
  function chipEl() {
    var chip = el("div", "ds-chip");
    for (var i = 0; i < 4; i += 1) {
      var top = el("i", "ds-pin");
      top.style.left = 6 + i * 10 + "px";
      top.style.top = "1px";
      var bottom = el("i", "ds-pin");
      bottom.style.left = 6 + i * 10 + "px";
      bottom.style.bottom = "1px";
      chip.appendChild(top);
      chip.appendChild(bottom);
    }
    chip.appendChild(el("i", "ds-core"));
    return chip;
  }

  // 像素小人（街机模式专属）：16×16 的小人本体在 pixel-hero.js 里
  // （像素坊 pixfang.online 图库，CC0；压成 4 档明暗后按身份色重新上色）
  function fighterCanvas(color, frame, cell) {
    var canvas = document.createElement("canvas");
    canvas.className = "ds-fighter";
    canvas.dataset.color = color || "#9C31FF";
    canvas.dataset.frame = frame || "idle";
    var paint = window.PixelHero && window.PixelHero.paint;
    if (paint) {
      paint(canvas, canvas.dataset.color, canvas.dataset.frame, cell || 2);
    } else {
      // 兜底：pixel-hero.js 没加载时给一个方块，别让舞台空掉
      var px = 12;
      canvas.width = px;
      canvas.height = px;
      var ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = canvas.dataset.color;
        ctx.fillRect(0, 0, px, px);
      }
    }
    return canvas;
  }

  // 换帧（前摇举剑 → 挥砍 → 回到站着），颜色沿用 canvas 上记着的身份色
  function setFighterFrame(canvas, frame, cell) {
    if (!canvas) return;
    var paint = window.PixelHero && window.PixelHero.paint;
    if (!paint) return;
    canvas.dataset.frame = frame;
    paint(canvas, canvas.dataset.color || "#9C31FF", frame, cell || 2);
  }

  function isArcade() {
    return document.documentElement.getAttribute("data-theme") === "arcade";
  }

  // 简约 / 深色 = 微信群聊（头像 + 左右气泡 + 自己靠右）；街机 = 像素舞台。
  // 两条路共用同一套数据（personas / rounds / extras / retroStamps），只换呈现方式。
  function isChatTheme() {
    var theme = document.documentElement.getAttribute("data-theme");
    return theme === "warm" || theme === "dark";
  }

  // 群聊头像：取名字首字，背景色按甲乙丙丁的身份色来
  function avatarNode(persona, index) {
    var node = el("span", "ds-chat-avatar");
    node.dataset.ch = CH[index] || "甲";
    node.dataset.tone = String((index % 4) + 1);
    var initial = String((persona && (persona.name || "")) || CH[index] || "?").trim().slice(0, 1);
    text(node, initial || "?");
    return node;
  }

  function reducedMotion() {
    try {
      return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    } catch (e) {
      return false;
    }
  }

  // 动效总开关：只在这个函数返回 true 时才加定格/震屏/数字/CRT。
  // 手动关：window.DebateFx.enabled = false（美术截图、录屏时会用）
  function fxOn() {
    if (!isArcade()) return false;
    if (reducedMotion()) return false;
    var api = window.DebateFx;
    if (api && api.enabled === false) return false;
    return true;
  }

  function DebateStage(root) {
    this.root = root;
    this.debate = null;
    this.timers = [];
    this.sideMap = {};
    this.msgCount = {};
    this.queue = [];
    this.cursor = 0;
    this.playing = false;
  }

  DebateStage.prototype.clearTimers = function () {
    this.timers.forEach(function (id) { clearTimeout(id); });
    this.timers = [];
  };

  DebateStage.prototype.later = function (delay, fn) {
    var self = this;
    var id = setTimeout(function () {
      self.timers = self.timers.filter(function (x) { return x !== id; });
      fn();
    }, delay);
    this.timers.push(id);
    return id;
  };

  DebateStage.prototype.build = function (debate) {
    var self = this;
    this.clearTimers();
    this.debate = debate || { personas: [], rounds: [] };
    this.root.innerHTML = "";
    this.root.classList.add("ds-stage");
    this.sideMap = {};
    this.msgCount = {};
    this.cursor = 0;
    this.playing = false;
    this.entered = false;
    this.pushed = false;
    this.enteredAt = 0;
    // 血条状态：后端每轮把 hp 一起带回来，前端只负责画
    this.hp = Object.assign({}, this.debate.hp || {});
    this.hpMax = Number(this.debate.hpMax) > 0 ? Number(this.debate.hpMax) : 100;
    // 本局每章基础伤害（2 营 42 / 3 营 34 / 4 营 26）：飘字没拿到 delta 时用它
    this.stampDamage = Number(this.debate.stampDamage) > 0 ? Number(this.debate.stampDamage) : 42;
    this.hpEls = {};

    var personas = (this.debate.personas || []).slice(0, 4);
    // 舞台按「几个人」切布局：2/3 人各有一套摆位，4 人沿用原来那套（一个字都没动）
    this.root.dataset.n = String(personas.length || 0);

    // ---------- 阶段 5：数据不支持开打 → 散场卡（不再显示一个空舞台） ----------
    var stance = this.debate.stance || null;
    if (stance && stance.ok === false) {
      this.chat = isChatTheme();
      this.buildFuse(stance);
      return this;
    }

    // ---------- 简约 / 深色：微信群聊 ----------
    if (isChatTheme()) {
      this.chat = true;
      this.buildChat(personas);
      this.youBar = this.buildYouBar();
      this.root.appendChild(this.youBar);
      this.waitEl = this.buildWaitBar();
      this.root.appendChild(this.waitEl);
    this.root.appendChild(this.buildJumpLatest());
      return this;
    }

    // ---------- 街机：像素舞台 ----------
    this.chat = false;
    var wins = el("div", "ds-wins");
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "ds-lines");
    this.root.appendChild(wins);
    this.root.appendChild(this.petEl());
    this.root.appendChild(svg);
    // 顶部轴条：命题 + 争点 + 阵营人数（几个人的场子一抬头就看清）
    this.axisEl = this.buildAxis();
    this.root.appendChild(this.axisEl);
    // 蒸汽波叠加层：透视网格 / 扫描线 / VHS 带（只在街机主题展开）
    this.mountFxLayer();
    this.youBar = this.buildYouBar();
    this.root.appendChild(this.youBar);
    this.waitEl = this.buildWaitBar();
    this.root.appendChild(this.waitEl);
    this.root.appendChild(this.buildJumpLatest());
    this.svg = svg;

    personas.forEach(function (persona, i) {
      var win = self.winEl(persona, i);
      wins.appendChild(win);
      self.sideMap[persona.personaId] = { index: i, ch: CH[i], color: ID[i], el: win, count: 0 };
    });
    this.wins = wins;
    return this;
  };

  // ===================== 共识页（数据不支持开打 / 立场太接近） =====================
  // 设计原则（用户 2026-11-30 拍板，参考另一版 UI 方案）：
  //   把「报错感/失败感」换成「爽快的共识结论 + 下场找茬的机会」。
  // 所以这一页不是辩论场：没有甲乙丙丁、没有血条、没有 VS 轴条。
  // 它是一条「裁判休战宣判」：印章 → 大白话判词 → 共识度 → 高赞金句 → 两个行动按钮。
  var FUSE_KINDS = {
    one_sided: {
      seal: "一致通过 · 毫无悬念",
      en: "UNANIMOUS",
      bar: true,
      verdict: function (ctx) {
        var pct = ctx.pct;
        var gist = ctx.gist ? `：${ctx.gist}` : "";
        return (pct >= 50 ? `全网 ${pct}% 的答主都站在同一边` : "全网答主基本都站在同一边") + gist;
      },
      caption: "缺乏有效反对派，休战",
    },
    lopsided: {
      seal: "碾压局 · 无需开战",
      en: "NO CONTEST",
      bar: true,
      verdict: function (ctx) {
        return `${ctx.big} 个人一个声音，对面只剩 ${ctx.small} 个，这局没得打`;
      },
      caption: "人数悬殊，算围观不算辩论",
    },
    too_few: {
      seal: "人数不足 · 暂未开战",
      en: "NOT ENOUGH",
      bar: false,
      verdict: function (ctx) {
        return `只有 ${ctx.usable} 篇回答说得上话，凑不齐两派`;
      },
      caption: "换个更热的问题，或者等回答多一些",
    },
    mixed_topic: {
      seal: "跑题了 · 不是一道题",
      en: "MIXED TOPICS",
      bar: false,
      verdict: function (ctx) {
        return "这几篇在回答不同的题，硬凑一桌就是跨服聊天";
      },
      caption: "挑同一道问题下的回答，才吵得起来",
    },
    experience_only: {
      seal: "干货局 · 纯经验分享",
      en: "STORIES ONLY",
      bar: false,
      verdict: function (ctx) {
        return "大家都在讲自己的经历，没人下判断，没有可辩的立场";
      },
      caption: "找那些明确表态的回答，经历帖留着当旁证",
    },
  };

  // 共识度 = 同一侧的人数占比（后端算好的 directionShare）；没有就按最大营估算
  function consensusPct(stance) {
    var stats = stance.stats || {};
    var share = Number(stats.directionShare);
    if (!(share > 0)) {
      var camps = stance.camps || [];
      var total = camps.reduce(function (sum, camp) { return sum + (camp.size || 0); }, 0);
      share = total ? (Math.max.apply(null, camps.map(function (c) { return c.size || 0; })) / total) : 0;
    }
    var pct = Math.round(share * 100);
    return pct > 0 && pct <= 100 ? pct : 0;
  }

  // 判词里那句「大家都说了啥」：取共识派标签 + 最有代表性的一句原话（真原句，不改写）
  function consensusGist(stance) {
    var camps = (stance.camps || []).slice().sort(function (a, b) { return (b.size || 0) - (a.size || 0); });
    var camp = camps[0];
    if (!camp) return "";
    var head = String(camp.headline || camp.label || "").replace(/[。\s]+$/u, "");
    var quote = "";
    (camp.members || []).some(function (member) {
      var body = String((member && member.text) || "").replace(/\s+/gu, " ").trim();
      if (body.length >= 10) { quote = body; return true; }
      return false;
    });
    // 判词里只要一件东西：大家都说了啥。标签够清楚就用标签（「反对辞职开店」），
    // 标签太抽象（「小规模试试」这类）才补一句真实原话，避免拼成一句绕口令。
    if (head && head.length <= 16) return head;
    if (quote) return clampQuote(quote, 34);
    return head || "";
  }

  function clampQuote(body, max) {
    var value = String(body || "").replace(/\s+/gu, " ").trim();
    if (value.length <= max) return value;
    return `${value.slice(0, max)}…`;
  }

  // 共识度进度条：暖色满格 + 右侧留白，直观说明「这不是 AI 偷懒，是评论区真铁板一块」
  DebateStage.prototype.buildConsensusBar = function (pct, caption) {
    var box = el("div", "ds-cbar");
    var head = el("div", "ds-cbar-head");
    head.appendChild(text(el("span", "ds-cbar-label"), "共识度"));
    head.appendChild(text(el("b", "ds-cbar-pct"), `${pct}%`));
    head.appendChild(text(el("span", "ds-cbar-caption"), caption || ""));
    box.appendChild(head);

    var track = el("div", "ds-cbar-track");
    var fill = el("div", "ds-cbar-fill");
    fill.style.width = `${Math.max(6, Math.min(100, pct))}%`;
    track.appendChild(fill);
    track.appendChild(text(el("span", "ds-cbar-rest"), "反对面 0"));
    box.appendChild(track);
    return box;
  };

  // 高赞神评 · 观众席：2–3 条真实原句，带作者与「看原帖」
  DebateStage.prototype.buildFuseQuotes = function (stance) {
    var seen = {};
    var quotes = [];
    var push = function (row, campLabel) {
      var body = String((row && row.text) || "").replace(/\s+/gu, " ").trim();
      if (!body || body.length < 6 || seen[body]) return;
      seen[body] = true;
      quotes.push({
        name: (row && row.authorName) || "匿名用户",
        text: body,
        url: (row && row.url) || "",
        votes: Number(row && row.votes) || 0,
        camp: campLabel || "",
      });
    };
    // 先取共识派成员（有赞数的排前面），再补上观众席里没表态的人
    var camps = (stance.camps || []).slice().sort(function (a, b) { return (b.size || 0) - (a.size || 0); });
    camps.forEach(function (camp) {
      (camp.members || []).slice().sort(function (a, b) { return (b.votes || 0) - (a.votes || 0); }).forEach(function (member) {
        push(member, camp.label);
      });
    });
    (stance.sidelines || []).forEach(function (seat) { push(seat, "观众席"); });
    quotes = quotes.slice(0, 2);
    if (!quotes.length) return null;

    var box = el("div", "ds-quotes");
    box.appendChild(text(el("h3", "ds-quotes-title"), "高赞神评 · 观众席"));
    quotes.forEach(function (quote) {
      var card = el("div", "ds-quote");
      card.appendChild(text(el("span", "ds-quote-mark"), "💬"));
      var body = el("div", "ds-quote-body");
      body.appendChild(text(el("p", "ds-quote-text"), `“${quote.text}”`));
      var foot = el("p", "ds-quote-foot");
      foot.appendChild(text(el("span", "ds-quote-author"), `—— ${quote.name}`));
      if (quote.votes > 0) foot.appendChild(text(el("span", "ds-quote-votes"), `👍 ${quote.votes}`));
      if (quote.url) {
        var link = el("a", "ds-fuse-link");
        link.href = quote.url;
        link.target = "_blank";
        link.rel = "noreferrer";
        text(link, "看原帖 ↗");
        foot.appendChild(link);
      }
      body.appendChild(foot);
      card.appendChild(body);
      box.appendChild(card);
    });
    return box;
  };

  // 底部两个行动按钮：一个让人自己下场开战，一个换一盘更辣的。
  // 两个都只在宿主（app.js）提供了回调时才可点，否则明确告诉用户「预览页没有这个能力」，
  // 不做「点了没反应」的假按钮。
  DebateStage.prototype.buildFuseActions = function (stance) {
    var self = this;
    var box = el("div", "ds-cactions");

    var hasProfile = Boolean(self.options?.hasProfile);
    var challenge = el("button", "ds-cta is-primary");
    challenge.type = "button";
    challenge.appendChild(text(el("span", "ds-cta-emoji"), "🔥"));
    challenge.appendChild(text(el("span", "ds-cta-text"), hasProfile ? "带着我的关注角度下场" : "我来当反方 · 强行开战"));
    box.appendChild(challenge);

    var swap = el("button", "ds-cta");
    swap.type = "button";
    swap.appendChild(text(el("span", "ds-cta-text"), "换个有火药味的话题"));
    swap.appendChild(text(el("span", "ds-cta-arrow"), "→"));
    box.appendChild(swap);

    var note = el("p", "ds-cactions-note");
    box.appendChild(note);

    // 参考反驳 chip 区：默认空，点主按钮时才向宿主要（按需 1 次调用）
    var chips = el("div", "ds-cform-chips");
    chips.hidden = true;
    box.appendChild(chips);

    // 输入区默认收起：点主按钮才展开，免得一进来就是一张表单
    var form = el("form", "ds-cform");
    form.hidden = true;
    var label = el("label", "ds-cform-label");
    label.appendChild(text(el("span"), "你的反驳（一句话就行）"));
    var input = document.createElement("textarea");
    input.className = "ds-cform-input";
    input.rows = 2;
    input.maxLength = 120;
    input.placeholder = "写下你的反驳（至少 4 个字）";
    form.appendChild(label);
    form.appendChild(input);
    var row = el("div", "ds-cform-row");
    var submit = text(el("button", "ds-cbtn"), "开战");
    submit.type = "submit";
    var cancel = text(el("button", "ds-cform-cancel"), "算了");
    cancel.type = "button";
    row.appendChild(submit);
    row.appendChild(cancel);
    form.appendChild(row);
    box.appendChild(form);

    var setNote = function (message, isError) {
      text(note, message || "");
      note.hidden = !message;
      note.classList.toggle("is-error", Boolean(isError));
    };

    challenge.addEventListener("click", function () {
      if (typeof self.options?.onChallenge !== "function") {
        setNote("预览页没有接上「强行开战」，在真实界面里这里会直接开打。", true);
        return;
      }
      form.hidden = false;
      input.focus();
      // 有问卷：先按他填过的情景推出他自己的立场，填进输入框（他自己的立场，不是凭空示例）；
      // 没有问卷才退回「给两个角度让你挑」。两种都允许他改写。
      if (hasProfile && typeof self.options?.onUserStance === "function") {
        setNote("正在看你问卷里关注的角度…");
        Promise.resolve(self.options.onUserStance()).then(function (payload) {
          var options = (payload && Array.isArray(payload.options)) ? payload.options.filter(function (item) { return item && item.claim; }) : [];
          if (!options.length) {
            setNote("问卷里能看出的关注点还不够明确，自己写一句，或者挑一个角度。");
            loadSuggestions();
            return;
          }
          // 只给角度和两个方向，立场由他自己挑/自己写——问卷问的是关注什么，推不出站哪边
          self.userAngle = payload;
          chips.hidden = false;
          chips.replaceChildren();
          chips.appendChild(text(el("span", "ds-cform-chips-hint"), payload.angle ? "你关注的角度：" + payload.angle + "，下面两个方向挑一个：" : "下面两个方向挑一个："));
          options.slice(0, 2).forEach(function (item) {
            var chip = text(el("button", "ds-cform-chip"), String(item.claim));
            chip.type = "button";
            chip.addEventListener("click", function () {
              input.value = String(item.claim);
              input.focus();
              input.setSelectionRange(input.value.length, input.value.length);
              Array.prototype.forEach.call(chips.querySelectorAll(".ds-cform-chip"), function (node) {
                node.classList.toggle("is-on", node === chip);
              });
            });
            chips.appendChild(chip);
          });
          var cons = (payload && Array.isArray(payload.constraints)) ? payload.constraints : [];
          var consText = cons.length ? "（你的约束：" + cons.map(function (c) { return c.text; }).join("；") + "）" : "";
          setNote("立场不是 AI 替你定的：上面是两个方向，点一个或者自己写" + consText + "。");
          self.userConstraints = cons;
        }).catch(function () {
          setNote("AI 找不到反对派，那就你来当：挑一条下面的角度，或者自己写。");
          loadSuggestions();
        });
      } else {
        setNote("AI 找不到反对派，那就你来当：挑一条下面的角度，或者自己写。");
        loadSuggestions();
      }
    });

    cancel.addEventListener("click", function () {
      form.hidden = true;
      setNote("");
    });

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var body = String(input.value || "").replace(/\s+/gu, " ").trim();
      if (body.length < 4) {
        setNote("再写长一点，至少 4 个字，不然对方没法接。", true);
        return;
      }
      if (typeof self.options?.onChallenge !== "function") {
        setNote("预览页没有接上「强行开战」。", true);
        return;
      }
      submit.disabled = true;
      setNote("正在挂上反方席位…");
      Promise.resolve(self.options.onChallenge(body))
        .then(function (result) {
          submit.disabled = false;
          if (result && result.ok === false) {
            setNote((result && result.message) || "开战失败，再试一次。", true);
            return;
          }
          setNote("开战了：你是孤胆反方，共识派会一个个回你。");
        })
        .catch(function () {
          submit.disabled = false;
          setNote("开战失败，再试一次。", true);
        });
    });

    // 参考反驳：只有宿主提供了 onSuggestRebuttals 才会去要；失败就静默（自己写也完全能用）
    var suggestionsLoaded = false;
    function loadSuggestions() {
      if (suggestionsLoaded || typeof self.options?.onSuggestRebuttals !== "function") return;
      suggestionsLoaded = true;
      chips.hidden = false;
      chips.replaceChildren(text(el("span", "ds-cform-chips-hint"), "正在想两个角度…"));
      Promise.resolve(self.options.onSuggestRebuttals())
        .then(function (list) {
          var items = Array.isArray(list) ? list.filter(Boolean).slice(0, 2) : [];
          chips.replaceChildren();
          if (!items.length) { chips.hidden = true; return; }
          chips.appendChild(text(el("span", "ds-cform-chips-hint"), "挑一个角度："));
          items.forEach(function (item) {
            var chip = text(el("button", "ds-cform-chip"), String(item));
            chip.type = "button";
            chip.addEventListener("click", function () {
              // 点 chip 才填入，填完仍可改
              input.value = String(item);
              input.focus();
              input.setSelectionRange(input.value.length, input.value.length);
              Array.prototype.forEach.call(chips.querySelectorAll(".ds-cform-chip"), function (node) {
                node.classList.toggle("is-on", node === chip);
              });
            });
            chips.appendChild(chip);
          });
        })
        .catch(function () { chips.hidden = true; });
    }

    swap.addEventListener("click", function () {
      if (typeof self.options?.onSwitchTopic !== "function") {
        setNote("预览页没有接上「换个话题」，在真实界面里这里会去换一盘更辣的。", true);
        return;
      }
      swap.disabled = true;
      setNote("正在找一盘能吵起来的…");
      Promise.resolve(self.options.onSwitchTopic())
        .then(function (result) {
          swap.disabled = false;
          if (result && result.ok === false) {
            setNote((result && result.message) || "没找到能吵起来的选题，再试一次。", true);
            return;
          }
          setNote("");
        })
        .catch(function () {
          swap.disabled = false;
          setNote("换话题失败，再试一次。", true);
        });
    });

    return box;
  };

  // ---------- 回到底部浮标（用户往上翻历史时出现） ----------
  DebateStage.prototype.scrollContainers = function () {
    if (this.chat && this.chatLog) return [this.chatLog];
    var out = [];
    if (this.wins && this.wins.children) {
      Array.prototype.forEach.call(this.wins.children, function (win) {
        var box = win.querySelector && win.querySelector(".ds-msgs");
        if (box) out.push(box);
      });
    }
    return out;
  };

  DebateStage.prototype.buildJumpLatest = function () {
    var self = this;
    var btn = el("button", "ds-jump-latest");
    btn.type = "button";
    btn.hidden = true;
    this.jumpLabel = text(el("span", "ds-jump-text"), "↓ 回到底部");
    btn.appendChild(this.jumpLabel);
    btn.addEventListener("click", function () { self.jumpToLatest(); });
    this.jumpEl = btn;
    return btn;
  };

  // 只要有任意一个消息框被翻上去，新消息就算「用户还没看到」
  DebateStage.prototype.hasScrolledUp = function () {
    return this.scrollContainers().some(function (node) {
      return node.dataset.pinned === "0" && !nearBottom(node);
    });
  };

  // 老轮次里逐条 call（街机是每个窗口各自滚，所以不能只看当前那个窗口）
  DebateStage.prototype.markPendingNew = function () {
    if (!this.hasScrolledUp()) return false;
    this.pendingNew = true;
    this.updateJumpLatest();
    return true;
  };

  DebateStage.prototype.updateJumpLatest = function () {
    if (!this.jumpEl) return this;
    var lists = this.scrollContainers();
    var anyUp = lists.some(function (node) { return node.dataset.pinned === "0" && !nearBottom(node); });
    this.jumpEl.hidden = !anyUp;
    if (this.jumpLabel) {
      this.jumpLabel.textContent = this.pendingNew ? "↓ 回到底部（有新发言）" : "↓ 回到底部";
    }
    this.jumpEl.classList.toggle("has-new", Boolean(this.pendingNew));
    return this;
  };

  DebateStage.prototype.jumpToLatest = function () {
    this.scrollContainers().forEach(function (node) {
      node.dataset.pinned = "1";
      try { node.scrollTo({ top: node.scrollHeight, behavior: "smooth" }); }
      catch (err) { node.scrollTop = node.scrollHeight; }
      // 平滑滚动在部分环境（无头截图 / 减少动效）不推进，兜一层：400ms 后仍没到底就直接跳
      window.setTimeout(function () {
        if (!nearBottom(node, 4)) node.scrollTop = node.scrollHeight;
      }, 400);
    });
    this.pendingNew = false;
    this.updateJumpLatest();
    // 平滑滚动结束/兜底跳转之后的状态再刷一次（避免浮标卡住不收起）
    var self = this;
    window.setTimeout(function () { self.updateJumpLatest(); }, 460);
    return this;
  };

  DebateStage.prototype.buildFuse = function (stance) {
    this.root.classList.add("ds-fuse-stage");
    // 街机主题下把舞台的网格/扫描线一起铺上：一张卡浮在纯黑里，看着像没做完
    this.mountFxLayer();

    var codes = (stance.fuse && stance.fuse.codes) || [];
    var kind = codes.indexOf("lopsided") > -1 ? "lopsided" : (codes[0] || "one_sided");
    var copy = FUSE_KINDS[kind] || FUSE_KINDS.one_sided;
    this.root.dataset.fuse = kind;

    var camps = (stance.camps || []).slice().sort(function (a, b) { return (b.size || 0) - (a.size || 0); });
    var usable = Number(stance.stats && stance.stats.usable) || 0;
    var ctx = {
      useful: usable,
      usable,
      pct: consensusPct(stance),
      gist: consensusGist(stance),
      big: camps[0] ? (camps[0].size || 0) : 0,
      small: camps[1] ? (camps[1].size || 0) : 0,
    };

    var wrap = el("div", "ds-fuse");
    wrap.dataset.fuse = kind;

    // ① 裁判休战印章（替代「这场吵不起来」的生硬标题）
    var seal = el("div", "ds-seal");
    seal.appendChild(text(el("b", "ds-seal-main"), copy.seal));
    seal.appendChild(text(el("span", "ds-seal-en"), copy.en));
    wrap.appendChild(seal);

    // ② 主问题 + 大号大白话判词
    var head = el("div", "ds-fuse-head");
    var question = (stance.proposition && stance.proposition.question) || this.debate.topicQuery || "";
    head.appendChild(text(el("h2", "ds-fuse-title"), question));
    head.appendChild(text(el("p", "ds-verdict"), copy.verdict(ctx)));
    wrap.appendChild(head);

    // ③ 共识度进度条（只有真跟立场有关的两型才画；后端没给占比就不画，
    // 缺了这条 bar 也不能让整页只剩印章和判词）
    const hasBar = Boolean(copy.bar) && ctx.pct > 0;
    if (hasBar) {
      wrap.appendChild(this.buildConsensusBar(ctx.pct, copy.caption));
    } else if (kind === "lopsided") {
      wrap.appendChild(text(el("p", "ds-fuse-caption"), copy.caption));
    }

    // ④ 高赞金句
    var quotes = this.buildFuseQuotes(stance);
    if (quotes) wrap.appendChild(quotes);

    // ⑤ 后端原始理由（保留一句，人话、可核对）
    var messages = ((stance.fuse && stance.fuse.messages) || []).filter(Boolean);
    if (messages.length && !hasBar) {
      var reasons = el("ul", "ds-fuse-reasons");
      messages.slice(0, 1).forEach(function (msg) {
        reasons.appendChild(text(el("li"), msg));
      });
      wrap.appendChild(reasons);
    }

    // ⑥ 两个行动按钮
    wrap.appendChild(this.buildFuseActions(stance));
    if (!copy.bar) {
      wrap.appendChild(text(el("p", "ds-fuse-foot"), copy.caption));
    }

    this.root.appendChild(wrap);
    return this;
  };

  // ===================== 血条（阶段 6） =====================
  // 每阵营一条：被抓到逻辑谬误 = 暴击扣血，血条旁边飘「-12 逻辑漏洞」。
  DebateStage.prototype.buildHpRow = function (camps) {
    var self = this;
    var row = el("div", "ds-hp-row");
    this.hpEls = {};
    camps.forEach(function (camp) {
      var item = el("div", "ds-hp-item");
      item.dataset.camp = camp.campId;
      item.appendChild(text(el("b"), camp.label));
      var track = el("div", "ds-hp-track");
      var fill = el("i", "ds-hp-fill");
      track.appendChild(fill);
      item.appendChild(track);
      var num = text(el("span", "ds-hp-num"), String(self.hpValue(camp.campId)));
      item.appendChild(num);
      row.appendChild(item);
      self.hpEls[camp.campId] = { item: item, fill: fill, num: num };
    });
    return row;
  };

  DebateStage.prototype.hpValue = function (campId) {
    var value = this.hp && Number.isFinite(this.hp[campId]) ? this.hp[campId] : this.hpMax;
    return Math.max(0, Math.round(value));
  };

  // 把某一派的血条画成当前值（宽高比 + 数字 + 出局态）
  DebateStage.prototype.paintHp = function (campId) {
    var slot = this.hpEls && this.hpEls[campId];
    if (!slot) return;
    var value = this.hpValue(campId);
    var pct = Math.max(0, Math.min(100, (value / this.hpMax) * 100));
    slot.fill.style.width = pct + "%";
    slot.num.textContent = value + "/" + this.hpMax;
    slot.item.classList.toggle("is-out", value <= 0);
    slot.item.classList.toggle("is-low", value > 0 && pct <= 30);
  };

  // 飘字：抓到谬误 = 暴击。飘在对应阵营的血条边上，2 秒后自己消失。
  DebateStage.prototype.floatDamage = function (hit) {
    var slot = this.hpEls && this.hpEls[hit.campId];
    if (!slot || !slot.item) return;
    var pop = el("span", "ds-hp-pop");
    // 伤害按本局分档（2 营 -42 / 3 营 -34 / 4 营 -26），尾盘 ×2 由 hit.delta 自己带着
    pop.textContent = (hit.delta || -this.stampDamage || -12) + " 逻辑漏洞";
    slot.item.appendChild(pop);
    requestAnimationFrame(function () { pop.classList.add("is-on"); });
    this.later(1800, function () {
      if (pop.parentNode) pop.parentNode.removeChild(pop);
    });
  };

  // 每轮进来先结算血条，再照常播这一句
  DebateStage.prototype.applyHp = function (round) {
    if (!round) return this;
    if (round.hp) {
      this.hp = round.hp;
      var self = this;
      Object.keys(this.hp).forEach(function (campId) { self.paintHp(campId); });
      // 街机：每张卡标题下的血量槽跟着自己那一派走
      if (this.sideMap) {
        Object.keys(this.sideMap).forEach(function (personaId) {
          var side = self.sideMap[personaId];
          var persona = (self.debate.personas || []).filter(function (p) { return p.personaId === personaId; })[0];
          var campId = persona && persona.campId;
          var fill = side.el && side.el.querySelector && side.el.querySelector(".ds-hp-fill");
          if (!campId || !fill) return;
          var value = self.hpValue(campId);
          fill.style.width = Math.max(0, Math.min(100, (value / self.hpMax) * 100)) + "%";
          if (value <= 0 && side.el) side.el.classList.add("is-out");
        });
      }
    }
    var self2 = this;
    (round.hpDelta || []).forEach(function (hit) {
      if (self2.chat) { self2.floatDamage(hit); return; }
      // 街机：等章砸下来的那一帧再飘「-12 逻辑漏洞」，让「抓到谬误 = 暴击」是同一瞬间的事
      self2.later(T.stampDelay, function () {
        var side = self2.sideMap[hit.personaId];
        if (!side || !side.el || !self2.root.getBoundingClientRect) return;
        var box = self2.root.getBoundingClientRect();
        var rect = side.el.getBoundingClientRect();
        self2.popNumber(
          rect.left - box.left + rect.width / 2,
          rect.top - box.top + 10,
          (hit.delta || -self2.stampDamage || -12) + " 逻辑漏洞",
          "crit",
          true,
        );
      });
    });
    // 被打空 / 终局：卡灰掉 + KO 大字 + 胜方高亮
    (round.hpOut || []).forEach(function (campId) { self2.markCampOut(campId); });
    if (round.hpWinner) self2.markWinner(round.hpWinner);
    // 第 16 轮打满、没人被打空 → 按血量最低判负（D3）：文案是「判负」，不写成「X 赢」
    if (round.hpLoser) self2.markLoser(round.hpLoser, round.hpVerdict);
    return this;
  };

  DebateStage.prototype.campLabelOf = function (campId) {
    var camps = (this.debate.stance && this.debate.stance.camps) || [];
    var camp = camps.filter(function (item) { return item.campId === campId; })[0];
    return camp ? (camp.label || "这一派") : "这一派";
  };

  // 某个阵营被打空：卡灰掉、盖 OUT 标、街机再来一个 KO 大字
  DebateStage.prototype.markCampOut = function (campId) {
    if (!campId) return this;
    this.outSeen = this.outSeen || {};
    if (this.outSeen[campId]) return this;
    this.outSeen[campId] = true;
    var self = this;
    var label = this.campLabelOf(campId);
    Object.keys(this.sideMap || {}).forEach(function (personaId) {
      var side = self.sideMap[personaId];
      var persona = (self.debate.personas || []).filter(function (p) { return p.personaId === personaId; })[0];
      if (!persona || persona.campId !== campId || !side || !side.el) return;
      side.el.classList.add("is-out");
      if (!side.el.querySelector(".ds-out-tag")) {
        side.el.appendChild(text(el("span", "ds-out-tag"), "OUT"));
      }
    });
    if (this.chat && this.chatLog) {
      this.chatLog.appendChild(systemNote("KO · " + label + " 出局"));
      stickToLatest(this.chatLog);
      return this;
    }
    this.ko(label + " 出局");
    return this;
  };

  // 只剩一派：胜方高亮 + 第二个大字
  DebateStage.prototype.markWinner = function (campId) {
    if (!campId) return this;
    this.winnerSeen = this.winnerSeen || {};
    if (this.winnerSeen[campId]) return this;
    this.winnerSeen[campId] = true;
    var self = this;
    var label = this.campLabelOf(campId);
    Object.keys(this.sideMap || {}).forEach(function (personaId) {
      var side = self.sideMap[personaId];
      var persona = (self.debate.personas || []).filter(function (p) { return p.personaId === personaId; })[0];
      if (!persona || persona.campId !== campId || !side || !side.el) return;
      side.el.classList.add("is-winner");
    });
    if (this.chat && this.chatLog) {
      this.chatLog.appendChild(systemNote("这局结束：" + label + " 赢"));
      stickToLatest(this.chatLog);
      return this;
    }
    this.later(900, function () { self.ko("胜方 · " + label, "win"); });
    return this;
  };

  // 打满 16 轮按血量判负：卡面灰掉、贴 JUDGED 标、说清「不是赢，是判负」
  DebateStage.prototype.markLoser = function (campId, verdict) {
    if (!campId) return this;
    this.loserSeen = this.loserSeen || {};
    if (this.loserSeen[campId]) return this;
    this.loserSeen[campId] = true;
    var label = this.campLabelOf(campId);
    Object.keys(this.sideMap || {}).forEach((self) => {
      var side = this.sideMap[self];
      var persona = (this.debate.personas || []).filter(function (p) { return p.personaId === self; })[0];
      if (!persona || persona.campId !== campId || !side || !side.el) return;
      side.el.classList.add("is-out");
      if (!side.el.querySelector(".ds-out-tag")) {
        side.el.appendChild(text(el("span", "ds-out-tag"), "JUDGED"));
      }
    });
    var why = verdict === "more_stamps"
      ? "打满 16 轮，这一派血一样低、但吃的章更多，判负"
      : (verdict === "campid" ? "打满 16 轮，两边持平，按规则判这一派负" : "打满 16 轮，这一派血量最低，判负");
    if (this.chat && this.chatLog) {
      this.chatLog.appendChild(systemNote("这局打满：" + label + " 判负（" + why + "）"));
      stickToLatest(this.chatLog);
      return this;
    }
    this.ko("判负 · " + label);
    return this;
  };

  // 街机 KO 大字：整块盖在舞台上，steps 动画砸下来再淡出
  DebateStage.prototype.ko = function (label, tone) {
    var self = this;
    var wrap = el("div", "ds-ko");
    if (tone) wrap.dataset.tone = tone;
    wrap.appendChild(text(el("b", "ds-ko-text"), "KO"));
    if (label) wrap.appendChild(text(el("span", "ds-ko-label"), label));
    this.root.appendChild(wrap);
    requestAnimationFrame(function () { wrap.classList.add("is-on"); });
    this.later(tone === "win" ? 2400 : 1900, function () {
      if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
    });
    void self;
  };

  // 街机：主持人横幅（顶部压一条，4.2s 后自己收起来）
  DebateStage.prototype.showModerator = function (drop) {
    if (!drop || !drop.text) return this;
    var bar = el("div", "ds-moderator");
    bar.appendChild(text(el("b"), "主持人"));
    bar.appendChild(text(el("span"), drop.text));
    if (drop.url) {
      var link = el("a", "ds-moderator-link");
      link.href = drop.url;
      link.target = "_blank";
      link.rel = "noreferrer";
      text(link, "看原话");
      bar.appendChild(link);
    }
    this.root.appendChild(bar);
    requestAnimationFrame(function () { bar.classList.add("is-on"); });
    this.later(4200, function () { if (bar.parentNode) bar.parentNode.removeChild(bar); });
    return this;
  };

  // 结构：群名 + 成员横条 + 消息流（头像 / 名字 / 气泡）+ 底部输入
  DebateStage.prototype.buildChat = function (personas) {
    var self = this;
    var stance = (this.debate && this.debate.stance) || {};
    this.root.classList.add("ds-stage-chat");

    var wrap = el("div", "ds-chat");
    var head = el("header", "ds-chat-head");
    var title = (stance.proposition && stance.proposition.question) || this.debate.topicQuery || "辩驳群聊";
    head.appendChild(text(el("h2", "ds-chat-title"), title));
    var sub = el("p", "ds-chat-sub");
    sub.appendChild(text(el("span", "ds-chat-count"),
      `${personas.length} 人 · ${(stance.camps || []).length || 1} 派`));
    sub.appendChild(text(el("span", "ds-chat-axis"), stance.axis || "两拨人各说各的"));
    head.appendChild(sub);

    var members = el("div", "ds-chat-members");
    personas.forEach(function (persona, i) {
      var chip = el("button", "ds-chat-member");
      chip.type = "button";
      chip.dataset.camp = persona.campId || "";
      chip.appendChild(avatarNode(persona, i));
      chip.appendChild(text(el("b"), persona.name || CH[i]));
      chip.appendChild(text(el("i"), persona.camp || ""));
      // 点成员 = 展开这一派的完整名单（含没上场的那些人），纯前端、零调用
      chip.addEventListener("click", function () {
        self.toggleCampDrawer(persona.campId, chip);
      });
      members.appendChild(chip);
      self.sideMap[persona.personaId] = { index: i, ch: CH[i], color: ID[i], el: null, count: 0 };
    });

    var log = el("div", "ds-chat-log");
    log.dataset.role = "chat-log";
    // 阵营血条：群聊里挂在成员条下面，一眼看出哪边快被打空了
    var hpRow = this.buildHpRow(stance.camps || []);
    this.campDrawer = el("div", "ds-camp-drawer");
    this.campDrawer.hidden = true;
    wrap.append(head, members, hpRow, this.campDrawer, log);
    this.root.appendChild(wrap);
    this.chatLog = bindAutoScroll(log, this);
    this.wins = log; // play() 里把它当一条容器用

    // 左右站队：第一派靠左、第二派靠右、第三派居中（看起来就是两军对垒，不用读小字）
    this.chatSide = {};
    (stance.camps || []).forEach(function (camp, i) {
      self.chatSide[camp.campId] = i === 0 ? "left" : (i === 1 ? "right" : "center");
    });
    var firstRound = (this.debate.rounds || [])[0];
    this.firstRoundIndex = firstRound && firstRound.index ? firstRound.index : 1;
    return this;
  };

  // 阵营抽屉：列出这一派的全部成员（含没上场的），点同一个头像再点一次收起
  DebateStage.prototype.toggleCampDrawer = function (campId, chip) {
    var drawer = this.campDrawer;
    if (!drawer || !campId) return this;
    var camps = (this.debate.stance && this.debate.stance.camps) || [];
    var camp = camps.filter(function (item) { return item.campId === campId; })[0];
    if (!camp) return this;
    var same = drawer.dataset.camp === campId && !drawer.hidden;
    Array.prototype.forEach.call(this.root.querySelectorAll(".ds-chat-member"), function (node) {
      node.classList.remove("is-open");
    });
    if (same) {
      drawer.hidden = true;
      drawer.replaceChildren();
      return this;
    }
    if (chip) chip.classList.add("is-open");
    drawer.dataset.camp = campId;
    drawer.hidden = false;
    drawer.replaceChildren();
    var head = el("div", "ds-camp-drawer-head");
    head.appendChild(text(el("b"), camp.label || "这一派"));
    head.appendChild(text(el("span"), (camp.members || []).length + " 人"));
    drawer.appendChild(head);
    (camp.members || []).forEach(function (member) {
      var row = el("p", "ds-camp-drawer-row");
      row.appendChild(text(el("b"), member.authorName || "匿名"));
      row.appendChild(text(el("span"), member.text || ""));
      if (member.url) {
        var link = el("a", "ds-moderator-link");
        link.href = member.url;
        link.target = "_blank";
        link.rel = "noreferrer";
        text(link, "看原帖");
        row.appendChild(link);
      }
      drawer.appendChild(row);
    });
    return this;
  };

  // 群聊里一条消息：左/右按阵营站队，头部只留「名字 · 阵营」，被反驳的那句用引用条挂在气泡上方
  DebateStage.prototype.sayChat = function (round) {
    var self = this;
    var meta = this.sideMap[round.attacker];
    if (!meta || !this.chatLog) return this;
    var persona = (this.debate.personas || []).filter(function (p) { return p.personaId === round.attacker; })[0] || {};
    meta.count += 1;

    var msg = el("article", "ds-msg is-chat");
    if (round.index) msg.dataset.round = String(round.index);
    msg.dataset.tone = String((meta.index % 4) + 1);
    // 所有 AI 辩手统一靠左排列、用四种身份色区分；用户自己的发言靠右排列
    msg.dataset.side = "left";
    msg.appendChild(avatarNode(persona, meta.index));

    var main = el("div", "ds-chat-main");
    var who = el("div", "ds-chat-name");
    who.appendChild(text(el("b"), persona.name || meta.ch));
    if (persona.camp) who.appendChild(text(el("span", "ds-chat-camp"), persona.camp));
    // 明确区分真 AI 思辨发言与限流降级的原帖摘录，避免把限流摘录误当成 AI 照搬
    if (round.utterance && round.utterance.generatedBy === "excerpt") {
      who.appendChild(text(el("span", "ds-chat-opening"), "原帖摘录（模型繁忙）"));
    } else if (round.utterance && round.utterance.mode === "deep" && round.utterance.tactic) {
      who.appendChild(text(el("span", "ds-chat-opening"), round.utterance.tactic));
    } else if (this.firstRoundIndex === round.index) {
      who.appendChild(text(el("span", "ds-chat-opening"), "开篇立论"));
    }
    main.appendChild(who);

    // 引用条：被反驳的那半句挂在上方，像微信的引用回复
    var quoted = (round.received && round.received.fragments || []).filter(Boolean).join("，");
    var targetIsUser = round.target === "user";
    var targetName = "";
    if (targetIsUser) targetName = "你";
    else if (round.target) {
      var targetPersona = (this.debate.personas || []).filter(function (p) { return p.personaId === round.target; })[0];
      if (targetPersona) targetName = targetPersona.name || "";
    }
    // 引用条只说「回复谁」，不把对方的关键词贴出来：
    // 用户实测看着像两个观点叠在一起，反而读不清谁在说什么。
    if (quoted && targetName && this.firstRoundIndex !== round.index) {
      var quote = el("div", "ds-chat-quote");
      quote.appendChild(text(el("b"), "回复 " + targetName));
      main.appendChild(quote);
    }

    var bubble = el("div", "ds-chat-bubble");
    var utterance = String(round.utterance && round.utterance.text || "");
    var stamp = (round.stamps || [])[0];
    paintChatBubble(bubble, utterance, stamp);
    main.appendChild(bubble);
    msg.appendChild(main);

    this.chatLog.appendChild(msg);
    // 谬误不进气泡：抛一条居中的灰色系统提示，像微信里「XX 撤回了一条消息」那种位置。
    if (stamp) this.chatLog.appendChild(stampNote(stamp, round.index));
    // 主持人抛新弹药（第 5/9/13 轮）：居中一张小卡，说明这条原话还没人接
    if (round.moderator) this.chatLog.appendChild(moderatorCard(round.moderator));
    // 用户正在上面读历史（离底超过 50px）→ 只亮浮标，绝不把视角拽回底部
    if (!this.markPendingNew()) stickToLatest(this.chatLog);
    this.updateJumpLatest();
    void self;
    return this;
  };

  // 主持人卡片：群聊里居中，像群主点名；街机走顶部横幅
  function moderatorCard(drop) {
    var card = el("article", "ds-msg is-moderator");
    var main = el("div", "ds-chat-main");
    var who = el("div", "ds-chat-name");
    // 只有「主持人」三个字：以前把原话作者名并排放在这里，看起来像主播本人叫那个名字
    // （用户实测：「这个主持人南宫是何一位？」）。作者名挪到气泡下面当来源。
    who.appendChild(text(el("b"), "主持人"));
    main.appendChild(who);
    var bubble = el("div", "ds-chat-bubble");
    bubble.textContent = drop.text || "";
    main.appendChild(bubble);
    if (drop.authorName) {
      var src = el("p", "ds-moderator-src");
      src.appendChild(text(el("span"), "观众席 · " + drop.authorName + " 的原话"));
      main.appendChild(src);
    } else {
      main.appendChild(text(el("p", "ds-moderator-src"), "观众席里还没人接的原话"));
    }
    if (drop.url) {
      var link = el("a", "ds-moderator-link");
      link.href = drop.url;
      link.target = "_blank";
      link.rel = "noreferrer";
      text(link, "看原文");
      main.appendChild(link);
    }
    card.appendChild(main);
    return card;
  }

  // 气泡正文：印章证据片段用 <mark> 划出来（找不到证据就整段纯文本）
  function paintChatBubble(bubble, utterance, stamp) {
    bubble.replaceChildren();
    var evidence = stamp && stamp.evidenceText ? String(stamp.evidenceText) : "";
    var at = evidence ? utterance.indexOf(evidence) : -1;
    if (at < 0) {
      bubble.textContent = utterance;
      return;
    }
    bubble.appendChild(document.createTextNode(utterance.slice(0, at)));
    bubble.appendChild(text(el("mark", "ds-chat-mark"), evidence));
    bubble.appendChild(document.createTextNode(utterance.slice(at + evidence.length)));
  }

  // 五个标准谬误各配一句人话，聊天里直接说人话，不甩术语（第二批：8 → 5）
  var FALLACY_HINT = {
    稻草人: "把对方的观点说极端了再打",
    以偏概全: "拿一个例子代表所有人",
    虚假两难: "逼人在两个坏选项里挑一个",
    滑坡: "一路推演到最坏的结局",
    人身攻击: "没反驳观点，只说这个人不行",
  };

  // 系统提示行：居中、灰色、无边框（微信系统消息的写法）
  // 系统提示行：居中、灰色、无边框（微信系统消息的写法）
  function systemNote(label) {
    var note = el("p", "ds-chat-note is-ko");
    text(note, label);
    return note;
  }

  function stampNote(stamp, index) {
    var note = el("p", "ds-chat-note");
    if (index) note.dataset.round = String(index);
    note.dataset.kind = HARD[stamp.fallacy] ? "hard" : "soft";
    note.appendChild(text(el("span", "ds-chat-note-name"), stamp.fallacy || "谬误"));
    var hint = FALLACY_HINT[stamp.fallacy];
    if (hint) note.appendChild(text(el("span", "ds-chat-note-hint"), hint));
    return note;
  }

  // 顶部轴条：命题（在吵哪句话）+ 争点（两派到底分歧在哪）+ 阵营人数徽标
  DebateStage.prototype.buildAxis = function () {
    var stance = (this.debate && this.debate.stance) || {};
    var bar = el("div", "ds-axis");
    var topic = (stance.proposition && stance.proposition.question) || this.debate.topicQuery || "";
    var q = el("div", "ds-axis-q");
    q.appendChild(text(el("b"), "命题"));
    q.appendChild(text(el("span"), topic));
    var x = el("div", "ds-axis-x");
    x.appendChild(text(el("b"), "争点"));
    x.appendChild(text(el("span"), stance.axis || "两拨人各说各的"));
    var chips = el("div", "ds-camp-chips");
    (stance.camps || []).forEach(function (camp, i) {
      var chip = el("span", "ds-camp-chip");
      chip.dataset.tone = String((i % 4) + 1);
      chip.appendChild(text(el("b"), camp.label || ""));
      chip.appendChild(text(el("i"), String(camp.size || (camp.memberIds || []).length || 0)));
      chips.appendChild(chip);
    });
    bar.appendChild(q);
    bar.appendChild(x);
    bar.appendChild(chips);
    return bar;
  };

  DebateStage.prototype.petEl = function () {
    var pet = el("div", "ds-pet");
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "ds-pet-grid");
    svg.setAttribute("viewBox", "0 0 20 20");
    // 20×20 逐格像素：刘看山（按官方三视图正/侧/背面对照，去掉描边、白身黑鼻黑手脚）
    // W 白毛 / N 近黑（鼻、眼、手、脚）
    // 三视图：正面摊手站姿、侧面大鼻前伸、背面圆尾——这里取正面
    var grid = [
      ".....WW..TM..WW.....",
      ".....WW.TMM..WW.....",
      "....WWWW....WWWW....",
      "...WWWWWWWWWWWWWW...",
      "..WWWWWWWWWWWWWWWW..",
      "..WWWWWWWWWWWWWWWW..",
      "..WWWWWWWWWWWWWWWW..",
      "..WWWWWWWWWWWWWWWW..",
      "..WWWNNWWWWWWNNWWW..",
      "..WWWWWNNNNNNWWWWW..",
      "..WWWWWNNNNNNWWWWW..",
      "..WWWWWNNNNNNWWWWW..",
      "..WWWWWWNNNNWWWWWW..",
      ".NWSSSSSSSSSSSSSSSN.",
      ".NWSSSSSSSSSSSSSSSN.",
      ".NWSSSSSSSSSSSSSSSN.",
      "...WSSSSSSSSSSSSW...",
      "....SSSSSSSSSSSS....",
      ".....NN......NN.....",
      "....NNNN....NNNN....",
    ];
    var palette = { W: "#D8D4E6", S: "#8E8A99", N: "#14101C", T: "#00A896", M: "#FF0055" };
    function isFilled(x, y) {
      if (y < 0 || y >= grid.length) return false;
      var row = grid[y] || "";
      return !!palette[row.charAt(x)];
    }
    // 1) 先铺本体
    grid.forEach(function (row, y) {
      for (var x = 0; x < row.length; x += 1) {
        var ink = palette[row.charAt(x)];
        if (!ink) continue;
        var rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
        rect.setAttribute("x", x);
        rect.setAttribute("y", y);
        rect.setAttribute("width", 1);
        rect.setAttribute("height", 1);
        rect.setAttribute("fill", ink);
        svg.appendChild(rect);
      }
    });
    // 2) 外扩 1 格：纯黑硬轮廓（2px 观感）
    var outline = {};
    for (var oy = 0; oy < grid.length; oy += 1) {
      for (var ox = 0; ox < 20; ox += 1) {
        if (isFilled(ox, oy)) continue;
        if (isFilled(ox - 1, oy) || isFilled(ox + 1, oy) || isFilled(ox, oy - 1) || isFilled(ox, oy + 1)) {
          outline[ox + ":" + oy] = true;
        }
      }
    }
    // 3) 轮廓外面再一圈极细霓虹：左上青、右下洋红
    var rimOn = !(window.DebateFx && window.DebateFx.rim === false);
    for (var ry = 0; ry < grid.length; ry += 1) {
      for (var rx = 0; rx < 20; rx += 1) {
        var key = rx + ":" + ry;
        if (isFilled(rx, ry) || outline[key]) continue;
        if (!rimOn) continue;
        var nearOutline = outline[(rx - 1) + ":" + ry] || outline[(rx + 1) + ":" + ry] || outline[rx + ":" + (ry - 1)] || outline[rx + ":" + (ry + 1)];
        if (!nearOutline) continue;
        var rim = document.createElementNS("http://www.w3.org/2000/svg", "rect");
        rim.setAttribute("x", rx);
        rim.setAttribute("y", ry);
        rim.setAttribute("width", 1);
        rim.setAttribute("height", 1);
        rim.setAttribute("fill", outline[(rx - 1) + ":" + ry] ? "#FF25F5" : "#00F0FF");
        rim.setAttribute("opacity", 0.9);
        svg.appendChild(rim);
      }
    }
    Object.keys(outline).forEach(function (key) {
      var parts = key.split(":");
      var rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      rect.setAttribute("x", parts[0]);
      rect.setAttribute("y", parts[1]);
      rect.setAttribute("width", 1);
      rect.setAttribute("height", 1);
      rect.setAttribute("fill", "#0B0A0E");
      svg.appendChild(rect);
    });
    // 4) 脚下：网点抖动的椭圆投影（SVG pattern 棋盘格）
    var defs = document.createElementNS("http://www.w3.org/2000/svg", "defs");
    var pattern = document.createElementNS("http://www.w3.org/2000/svg", "pattern");
    pattern.setAttribute("id", "ds-pet-dither");
    pattern.setAttribute("width", 1);
    pattern.setAttribute("height", 1);
    pattern.setAttribute("patternUnits", "userSpaceOnUse");
    var dot = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    dot.setAttribute("width", 1);
    dot.setAttribute("height", 1);
    dot.setAttribute("fill", "#0B0A0E");
    pattern.appendChild(dot);
    defs.appendChild(pattern);
    svg.appendChild(defs);
    var shadow = document.createElementNS("http://www.w3.org/2000/svg", "ellipse");
    shadow.setAttribute("cx", 10);
    shadow.setAttribute("cy", 19.2);
    shadow.setAttribute("rx", 6.4);
    shadow.setAttribute("ry", 0.9);
    shadow.setAttribute("fill", "url(#ds-pet-dither)");
    shadow.setAttribute("opacity", 0.85);
    svg.appendChild(shadow);
    var base = el("div", "ds-pet-base");
    base.appendChild(el("i", "ds-pet-led"));
    pet.appendChild(svg);
    pet.appendChild(base);
    return pet;
  };

  DebateStage.prototype.winEl = function (persona, i) {
    var win = el("section", "ds-win");
    win.dataset.ch = CH[i];
    // 身份色交给 CSS 的 [data-ch] 规则：行内样式会压过主题，主题就切不动了

    var bar = el("header", "ds-bar");
    var dot = el("i", "ds-dot");
    var ch = text(el("span", "ds-ch"), "CH-" + pad(i + 1));
    var name = text(el("span", "ds-name"), persona.name || CH[i]);
    var mini = text(el("span", "ds-stance-mini"), campLabel(persona));
    mini.classList.add("ds-camp");
    var sig = text(el("span", "ds-sig"), "STABLE");
    bar.appendChild(dot);
    bar.appendChild(ch);
    bar.appendChild(name);
    bar.appendChild(mini);
    bar.appendChild(sig);

    var stance = el("div", "ds-stance");
    stance.appendChild(chipEl());
    var stanceBody = el("div", "ds-stance-body");
    var stanceLabel = campLabel(persona) || "STANCE";
    var stanceLine = stanceText(persona);
    // 「凭什么」：抽取层给的理由（规则层没有就留空，不编）
    var stanceWhy = String(persona.why || "").trim();
    stanceBody.appendChild(text(el("b"), stanceLabel));
    // 模型只给了一句「直接回答主问题」的观点时，标签和这句话是同一个串（label === headline）。
    // 主标题已经写了一遍，下面再原样重复一遍，观感就是「卡住了、复读机」。
    // 只有两句话不一样时才写第二行；一样就只留主标题。
    if (stanceLine && stanceLine !== stanceLabel) {
      stanceBody.appendChild(text(el("span"), stanceLine));
    }
    if (stanceWhy) {
      stanceBody.appendChild(text(el("span", "ds-stance-why"), "凭什么：" + stanceWhy));
    }
    stance.appendChild(stanceBody);

    var msgs = el("div", "ds-msgs");
    bindAutoScroll(msgs, this);
    var slot = el("div", "ds-stamp-slot");

    if (isArcade()) {
      var fighter = fighterCanvas(ID[i]);
      fighter.dataset.role = "fighter";
      bar.appendChild(fighter);
    }
    win.appendChild(bar);
    // 血量槽：阶段 6 做「扣血出局」时直接往这条 8px 槽里填，现在先留位（不显示数字）
    var hp = el("div", "ds-hp");
    hp.appendChild(el("i", "ds-hp-fill"));
    win.appendChild(hp);
    // 挂耳染：左侧内衬一条极窄身份色
    win.appendChild(el("i", "ds-dye"));
    // 复古说明书装饰：频谱 / 电量格 / CAUTION / 条形码
    var deco = el("div", "ds-deco");
    var viz = el("div", "ds-viz");
    [0.4, 0.75, 1, 0.6, 0.85, 0.5, 0.9].forEach(function (h, k) {
      var item = el("i");
      item.style.height = Math.round(12 * h) + "px";
      item.style.animationDelay = (k * 0.12).toFixed(2) + "s";
      viz.appendChild(item);
    });
    var battery = el("div", "ds-battery");
    [1, 1, 1, 0].forEach(function (on) {
      var cell = el("i");
      if (on) cell.className = "on";
      battery.appendChild(cell);
    });
    var caution = el("div", "ds-caution");
    caution.appendChild(el("i"));
    caution.appendChild(text(el("span"), "CAUTION"));
    deco.append(viz, battery, caution, el("div", "ds-barcode"));
    win.appendChild(deco);
    win.appendChild(stance);
    win.appendChild(msgs);
    win.appendChild(slot);
    win.style.position = "absolute";
    return win;
  };

  /* ---------- 时间轴 ---------- */
  // 只让四框依次上屏（真实使用：进来先看到四个窗口，再一句一句吵）
  // 街机主题的静态装饰层：一条网格、一层扫描线、一条会走的 VHS 亮带
  DebateStage.prototype.mountFxLayer = function () {
    var old = this.root.querySelector(".ds-fx");
    if (old) old.parentNode.removeChild(old);
    if (!isArcade()) {
      this.root.classList.remove("is-fx-grid", "is-fx-scan", "is-fx-vhs");
      return;
    }
    var layer = el("div", "ds-fx");
    layer.appendChild(el("div", "ds-blinds"));
    layer.appendChild(el("div", "ds-fx-grade"));
    layer.appendChild(this.roomEl());
    layer.appendChild(el("div", "ds-fx-grid"));
    layer.appendChild(el("div", "ds-fx-scan"));
    layer.appendChild(el("div", "ds-fx-vhs"));
    this.root.appendChild(layer);
    this.root.classList.add("is-fx-grid", "is-fx-scan", "is-fx-vhs", "is-fx-sun");
    var api = window.DebateFx;
    if (api) {
      this.root.classList.toggle("is-fx-grid", api.grid !== false);
      this.root.classList.toggle("is-fx-scan", api.scan !== false);
      this.root.classList.toggle("is-fx-vhs", api.vhs !== false);
    }
  };

  // 深夜杂物室：360×344 的像素画布（放大到 900×860，≈2.5px 一格，比上一版细一半）
  // 棋盘格地砖 + 网点抖动 + 旧电视 / 电风扇 / 箱子 / 电线 + 接地投影
  DebateStage.prototype.roomEl = function () {
    var wrap = el("div", "ds-room");
    var canvas = document.createElement("canvas");
    canvas.className = "ds-room-canvas";
    var W = 360;
    var H = 344;
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.imageSmoothingEnabled = false;
      var WALL = "#2A2336";
      var FLOOR_A = "#3A3148";
      var FLOOR_B = "#463C54";
      var INK = "#0B0A0E";
      var SMOKE = "#5A557A";
      var MAGENTA = "#FF0055";
      var HORIZON = 184;
      function groundShadow(cx, cy, rx, ry) {
        for (var gx = -rx; gx <= rx; gx += 1) {
          for (var gy = -ry; gy <= ry; gy += 1) {
            var nx = gx / rx;
            var ny = gy / ry;
            if (nx * nx + ny * ny > 1) continue;
            if ((((cx + gx) + (cy + gy)) % 2) !== 0) continue;
            ctx.fillStyle = "rgba(11,10,14,0.55)";
            ctx.fillRect(cx + gx, cy + gy, 1, 1);
          }
        }
      }
      ctx.fillStyle = WALL;
      ctx.fillRect(0, 0, W, H);
      // 墙面网点（越靠下越密）
      for (var wy = 0; wy < HORIZON; wy += 1) {
        for (var wx = 0; wx < W; wx += 1) {
          var dens = 0.04 + (wy / HORIZON) * 0.2;
          if (((wx + wy) % 3 === 0) && ((wx * 7 + wy * 13) % 100) / 100 < dens) {
            ctx.fillStyle = SMOKE;
            ctx.fillRect(wx, wy, 1, 1);
          }
        }
      }
      // 地板：棋盘格 + 透视（行高递增）
      var y = HORIZON;
      var row = 0;
      while (y < H) {
        var rowH = 1 + Math.floor(row * 0.75);
        var cellW = 12 + row * 2.4;
        for (var fx = 0; fx < W; fx += 1) {
          var cell = Math.floor(fx / cellW) + row;
          ctx.fillStyle = cell % 2 === 0 ? FLOOR_A : FLOOR_B;
          ctx.fillRect(fx, y, 1, rowH);
        }
        y += rowH;
        row += 1;
      }
      ctx.fillStyle = INK;
      ctx.fillRect(0, HORIZON - 2, W, 3);
      ctx.fillStyle = MAGENTA;
      ctx.fillRect(0, HORIZON + 3, W, 1);
      // 旧电视：外框 + 屏幕 + 旋钮 + 天线 + 接地投影
      groundShadow(96, 186, 52, 8);
      ctx.fillStyle = INK;
      ctx.fillRect(44, 112, 92, 70);
      ctx.fillStyle = "#4A4158";
      ctx.fillRect(50, 118, 80, 58);
      ctx.fillStyle = "#6E6A7D";
      ctx.fillRect(56, 124, 52, 38);
      ctx.fillStyle = INK;
      ctx.fillRect(114, 124, 12, 12);
      ctx.fillRect(114, 144, 12, 10);
      ctx.fillStyle = SMOKE;
      ctx.fillRect(88, 102, 2, 10);
      ctx.fillRect(88, 102, 22, 2);
      ctx.fillRect(120, 94, 2, 18);
      // 电风扇：网罩 + 三叶 + 支杆 + 底座
      groundShadow(292, 186, 26, 6);
      ctx.fillStyle = SMOKE;
      ctx.fillRect(288, 148, 8, 38);
      ctx.fillRect(272, 182, 40, 5);
      ctx.fillRect(292, 122, 2, 30);
      ctx.fillRect(268, 122, 26, 2);
      ctx.fillRect(292, 124, 2, 28);
      ctx.fillRect(272, 132, 22, 2);
      ctx.fillStyle = INK;
      ctx.fillRect(282, 130, 4, 4);
      // 纸箱堆（右下）
      groundShadow(276, 258, 34, 7);
      ctx.fillStyle = "#3A3148";
      ctx.fillRect(240, 216, 68, 40);
      ctx.fillStyle = INK;
      ctx.fillRect(240, 216, 68, 3);
      ctx.fillRect(240, 252, 68, 3);
      ctx.fillRect(272, 216, 3, 40);
      // 地面电线
      ctx.fillStyle = "#241E30";
      for (var cx2 = 16; cx2 < 190; cx2 += 2) {
        var cy2 = 264 + Math.floor(6 * Math.sin(cx2 / 8));
        ctx.fillRect(cx2, cy2, 3, 2);
      }
      // 地毯暗影（左下，网点）
      for (var sx = 0; sx < 120; sx += 1) {
        for (var sy = 0; sy < 30; sy += 1) {
          if (((sx + sy) % 2) !== 0) continue;
          ctx.fillStyle = "rgba(11,10,14,0.32)";
          ctx.fillRect(20 + sx, 300 + sy, 1, 1);
        }
      }
    }
    wrap.appendChild(canvas);
    return wrap;
  };

  // 等待条：四框上屏后 / 每次要一轮结果时出现，拿到结果就收
  // warm = 纸感轨道呼吸块；dark = 扫描线 + 计时；arcade = 像素读盘牌
  DebateStage.prototype.buildWaitBar = function () {
    var wrap = el("div", "ds-wait");
    var track = el("div", "ds-wait-track");
    var fill = el("i", "ds-wait-fill");
    track.appendChild(fill);
    wrap.appendChild(track);

    var card = el("div", "ds-wait-card");
    card.appendChild(text(el("span", "ds-wait-title"), "NOW LOADING"));
    var cells = el("div", "ds-wait-cells");
    for (var i = 0; i < 12; i += 1) {
      var cell = el("i");
      cell.style.animationDelay = (i * 0.16).toFixed(2) + "s";
      cells.appendChild(cell);
    }
    card.appendChild(cells);
    card.appendChild(text(el("span", "ds-wait-note"), "PLEASE WAIT"));
    wrap.appendChild(card);

    this.waitLabel = text(el("p", "ds-wait-label"), "正在等 4 位答主接话");
    wrap.appendChild(this.waitLabel);
    return wrap;
  };

  // waiting(true) 开始等；waiting(false) 收条；tick 里自己按时间升级文案
  DebateStage.prototype.waiting = function (on) {
    if (!this.root) return this;
    var self = this;
    this.clearWaitTimer();
    this.root.classList.remove("is-wait-slow", "is-wait-very-slow");
    if (!on) {
      this.root.classList.remove("is-waiting");
      return this;
    }
    this.root.classList.add("is-waiting");
    this.waitStartedAt = Date.now();
    var paint = function () {
      if (!self.root.classList.contains("is-waiting")) return;
      var sec = (Date.now() - self.waitStartedAt) / 1000;
      var label = "正在等 4 位答主接话";
      if (sec >= 15) label = "可以先看已上屏的发言，回话很快补上";
      else if (sec >= 8) label = "模型有点慢，还在等";
      if (self.waitLabel) self.waitLabel.textContent = label + " · " + sec.toFixed(1) + "s";
      if (sec >= 15) self.root.classList.add("is-wait-very-slow");
      else if (sec >= 8) self.root.classList.add("is-wait-slow");
      if (sec >= 25) self.waiting(false);
    };
    paint();
    this.waitTimer = setInterval(paint, 200);
    return this;
  };

  DebateStage.prototype.clearWaitTimer = function () {
    if (this.waitTimer) {
      clearInterval(this.waitTimer);
      this.waitTimer = null;
    }
  };

  // 舞台容器：共识页只有一张宣判卡，没有 .ds-wins。所以 wins 相关的地方一律走这个。
  DebateStage.prototype.winList = function () {
    if (!this.wins || !this.wins.children) return [];
    return Array.prototype.slice.call(this.wins.children);
  };

  DebateStage.prototype.enter = function () {
    if (this.entered) return this;
    this.entered = true;
    var self = this;
    var wins = this.winList();
    wins.forEach(function (win, i) {
      self.later(i * T.winIn, function () { win.classList.add("is-in"); });
    });
    this.enteredAt = (wins.length - 1) * T.winIn + 120;
    this.enterAt = Date.now();
    // 街机：先 CRT 开机（一条白线拉开），四框在它后面依次上屏
    this.crtOn();
    // 共识页（没有窗口、也没有等待条）：开完机就结束，别预约「等第一句」——
    // 那一句永远不会来，提示条会一直亮着。
    if (!wins.length) return this;
    // 四框上屏完成后开始等第一句（换模型后一轮 2–3 秒，不提示会以为卡死）
    var waitAt = (wins.length - 1) * T.winIn + 200;
    this.later(waitAt, function () { self.waiting(true); });
    return this;
  };

  // 推入一条真实轮次（用户点「下一轮」时调用）；入场没走完就先等它走完
  DebateStage.prototype.push = function (round) {
    var self = this;
    this.waiting(false);
    if (!this.entered) this.enter();
    // 一轮里可能有多条声音：主回合 + 挨打那一派的盟友当场插话（后端放在 round.extras）
    var extras = Array.isArray(round.extras) ? round.extras : [];
    var sayAll = function () {
      self.say(round);
      extras.forEach(function (extra, i) {
        self.later((i + 1) * T.betweenMsgs, function () { self.say(extra); });
      });
    };
    var remain = Math.max(0, (this.enterAt || 0) + (this.enteredAt || 0) - Date.now());
    if (remain > 0) this.later(remain, sayAll);
    else sayAll();
    return this;
  };

  DebateStage.prototype.play = function () {
    var self = this;
    if (this.playing) return;
    this.playing = true;
    var rounds = (this.debate.rounds || []).slice();
    // 群聊：没有四框入场，直接按句往下刷
    if (this.chat) {
      var gap = 0;
      rounds.forEach(function (round) {
        self.later(gap, function () { self.say(round); });
        gap += T.betweenMsgs;
        (Array.isArray(round.extras) ? round.extras : []).forEach(function (extra) {
          self.later(gap, function () { self.say(extra); });
          gap += T.betweenMsgs;
        });
      });
      this.later(gap, function () { self.playing = false; });
      return this;
    }
    var wins = this.winList();
    // 阶段 A：四框依次上屏
    wins.forEach(function (win, i) {
      self.later(i * T.winIn, function () { win.classList.add("is-in"); });
    });
    var delay = (wins.length - 1) * T.winIn + T.afterWindows;
    // 阶段 B：按句轮流（含盟友插话）
    rounds.forEach(function (round) {
      self.later(delay, function () { self.say(round); });
      delay += T.betweenMsgs;
      (Array.isArray(round.extras) ? round.extras : []).forEach(function (extra) {
        self.later(delay, function () { self.say(extra); });
        delay += T.betweenMsgs;
      });
    });
    this.later(delay, function () { self.playing = false; });
    return this;
  };

  DebateStage.prototype.say = function (round) {
    var self = this;
    this.applyHp(round);
    if (this.chat) return this.sayChat(round);
    if (round.moderator) this.showModerator(round.moderator);
    var speaker = this.sideMap[round.attacker];
    if (!speaker) return;
    var targetIsUser = round.target === "user";
    var target = !targetIsUser && round.target && round.target !== round.attacker ? this.sideMap[round.target] : null;

    speaker.count += 1;
    var isExcerpt = Boolean(
      round.utterance
      && (round.utterance.generatedBy === "excerpt" || (round.utterance.synthetic && round.utterance.degraded)),
    );
    var msg = el("article", isExcerpt ? "ds-msg is-excerpt" : "ds-msg");
    if (round.index) msg.dataset.round = String(round.index);
    msg.appendChild(text(el("span", "ds-idx"), pad(speaker.count)));

    var body = el("p", "ds-text");
    if (isExcerpt) {
      var excerptBadge = text(el("span", "ds-excerpt-badge"), "原帖摘录·模型繁忙");
      excerptBadge.title = "本轮模型繁忙或超时，此处展示原答主帖子摘录，并非 AI 基于上轮的实时推理发言";
      body.appendChild(excerptBadge);
    }
    var stamp = (round.stamps || [])[0];
    var utterance = String(round.utterance && round.utterance.text || "");
    if (stamp && stamp.evidenceText && utterance.indexOf(stamp.evidenceText) > -1) {
      var at = utterance.indexOf(stamp.evidenceText);
      body.appendChild(document.createTextNode(utterance.slice(0, at)));
      body.appendChild(text(el("span", "ds-mark"), stamp.evidenceText));
      body.appendChild(document.createTextNode(utterance.slice(at + stamp.evidenceText.length)));
    } else {
      body.appendChild(document.createTextNode(utterance));
    }
    msg.appendChild(body);

    if (targetIsUser) {
      msg.appendChild(text(el("span", "ds-tag"), "→你"));
    } else if (target) {
      var tag = text(el("span", "ds-tag"), "→" + target.ch + "方");
      msg.appendChild(tag);
      this.hit(target, speaker);
    } else {
      var open = text(el("span", "ds-tag"), "—");
      open.dataset.open = "1";
      msg.appendChild(open);
    }

    // 正在发言：这个窗口才点亮高饱和撞色
    var self2 = this;
    this.winList().forEach(function (w) { w.classList.remove("is-active"); });
    speaker.el.classList.add("is-active");
    this.later(Math.max(600, T.betweenMsgs - 200), function () {
      if (speaker.el) speaker.el.classList.remove("is-active");
    });
    void self2;

    var box = speaker.el.querySelector(".ds-msgs");
    // 以前这里 while (children.length > 4) removeChild(第一条)——历史被直接删掉，
    // 滚轮再怎么滚也翻不到前面。现在全部保留，靠容器滚动看历史。
    box.appendChild(msg);
    // 新消息落在哪个窗口是轮流的：只要用户此刻有任何一个窗口翻上去了，
    // 就算「有新发言」，别因为「刚好不是他正在看的那个框」就不提示。
    if (!this.markPendingNew()) stickToLatest(box);
    this.updateJumpLatest();

    if (stamp) {
      this.later(T.stampDelay, function () { self.drop(speaker, stamp); });
    }
  };

  // 批量裁判的「迟到印章」：裁判每 4 轮打一次包，前 3 句的判定会晚 1–3 轮才回来，
  // 这里把章补盖到已经播过的那条消息上（连高亮一起重画，观感跟当轮盖的一样）
  DebateStage.prototype.applyStamps = function (items) {
    var self = this;
    if (!Array.isArray(items)) return this;
    items.forEach(function (item) {
      var stamp = (item.stamps || [])[0];
      if (!stamp || !stamp.evidenceText) return;
      // 群聊：消息都挂在同一个消息流里，按 round 号找那一条，重画气泡 + 补一条系统提示
      if (self.chat && self.chatLog) {
        var hit = self.chatLog.querySelector('.ds-msg[data-round="' + String(item.index) + '"]');
        if (!hit) return;
        var bub = hit.querySelector(".ds-chat-bubble");
        if (bub && !bub.querySelector(".ds-chat-mark")) paintChatBubble(bub, bub.textContent || "", stamp);
        var hasNote = self.chatLog.querySelector('.ds-chat-note[data-round="' + String(item.index) + '"]');
        if (!hasNote && hit.insertAdjacentElement) {
          hit.insertAdjacentElement("afterend", stampNote(stamp, item.index));
        }
        return;
      }
      var win = self.sideMap[item.attacker];
      if (!win || !win.el) return;
      var msgs = win.el.querySelectorAll('.ds-msg[data-round="' + String(item.index) + '"]');
      if (!msgs.length) return;
      var msg = msgs[msgs.length - 1];
      var body = msg.querySelector(".ds-text");
      if (!body || body.querySelector(".ds-mark")) return;
      var utterance = body.textContent || "";
      var at = utterance.indexOf(stamp.evidenceText);
      if (at < 0) return;
      body.replaceChildren();
      body.appendChild(document.createTextNode(utterance.slice(0, at)));
      body.appendChild(text(el("span", "ds-mark"), stamp.evidenceText));
      body.appendChild(document.createTextNode(utterance.slice(at + stamp.evidenceText.length)));
      self.later(120, function () { self.drop(win, stamp); });
    });
    return this;
  };

  DebateStage.prototype.hit = function (target, speaker) {    // 街机模式：出招的小人飞到目标窗口上，命中处炸像素碎屑，被打的一方一顿再还手
    if (isArcade()) this.fight(speaker, target);
    target.el.classList.add("is-hit");
    this.line(speaker.el, target.el, speaker.color);
    var self = this;
    this.later(T.hitRing, function () { target.el.classList.remove("is-hit"); });
    void self;
  };

  // 像素小人互相战斗（pixelfx 的 acting 结构）：
  // 前摇 → 飞身（steps 顿挫）→ 命中：定格 + 震屏 + 目标后推 + 伤害字 → 挨打还手
  DebateStage.prototype.fight = function (attacker, target) {
    if (!attacker || !target || !attacker.el || !target.el) return;
    var self = this;
    var stageBox = this.root.getBoundingClientRect();
    if (!stageBox.width) return;

    var from = attacker.el.querySelector('[data-role="fighter"]');
    var a = (from || attacker.el).getBoundingClientRect();
    var b = target.el.getBoundingClientRect();

    // 起点：出招小人自己的位置；终点：对方窗口标题栏下方一点
    var x1 = a.left - stageBox.left + a.width / 2;
    var y1 = a.top - stageBox.top + a.height / 2;
    var x2 = b.left - stageBox.left + b.width / 2;
    var y2 = b.top - stageBox.top + Math.min(46, b.height * 0.22);
    var dir = x2 >= x1 ? "r" : "l";
    var windup = fxOn() ? T.windup : 0;

    // 前摇：出招窗口描边闪一帧 + 小人换成「举剑蓄力」帧
    if (windup) {
      attacker.el.classList.remove("is-windup");
      void attacker.el.offsetWidth;
      attacker.el.classList.add("is-windup");
      if (from) {
        setFighterFrame(from, "charge", 2);
        from.classList.remove("is-squat");
        void from.offsetWidth;
        from.classList.add("is-squat");
      }
      this.later(windup, function () {
        attacker.el.classList.remove("is-windup");
        if (from) {
          from.classList.remove("is-squat");
          setFighterFrame(from, "idle", 2);
        }
      });
    }

    this.later(windup, function () {
      var punch = el("div", "ds-punch");
      punch.dataset.dir = dir;
      punch.appendChild(fighterCanvas(attacker.color, "strike", 3));
      punch.style.transform = "translate(" + x1.toFixed(1) + "px," + y1.toFixed(1) + "px) translate(-50%,-50%)";
      self.root.appendChild(punch);

      // 第二帧再给终点，让 transition 一格一格跳过去
      void punch.offsetWidth;
      punch.style.transition = "transform " + T.punchFly + "ms steps(6, end)";
      punch.style.transform = "translate(" + x2.toFixed(1) + "px," + y2.toFixed(1) + "px) translate(-50%,-50%)";

      self.later(T.punchFly, function () {
        if (punch.parentNode) punch.parentNode.removeChild(punch);
        self.clash(x2, y2);
        self.popNumber(x2, y2 - 12, "HIT", "hit");
        self.freeze(T.hitStop);
        self.shake(T.shakeAmp, T.shakeMs);
        self.pushAway(target.el, dir);
        var guard = target.el.querySelector('[data-role="fighter"]');
        if (guard) {
          guard.classList.remove("is-guard");
          void guard.offsetWidth;
          guard.classList.add("is-guard");
        }
        // 还手：挨打的一方立刻回敬一下（两轮一个来复）
        self.later(T.counter, function () {
          var back = target.el.querySelector('[data-role="fighter"]');
          if (!back) return;
          back.classList.remove("is-lunge");
          void back.offsetWidth;
          back.classList.add("is-lunge");
        });
      });
    });
  };

  // 命中定格：整个舞台的动画暂停 ms 毫秒（碎屑、小人、桌宠一起定住）
  DebateStage.prototype.freeze = function (ms) {
    if (!fxOn() || !ms) return;
    var root = this.root;
    root.classList.remove("is-freeze");
    void root.offsetWidth;
    root.classList.add("is-freeze");
    this.later(ms, function () { root.classList.remove("is-freeze"); });
  };

  // 震屏：整块舞台按 steps 抖一下
  DebateStage.prototype.shake = function (amp, ms) {
    if (!fxOn()) return;
    var root = this.root;
    root.style.setProperty("--shake-x", (amp || T.shakeAmp) + "px");
    root.classList.remove("is-shake", "is-nudge");
    void root.offsetWidth;
    root.classList.add("is-shake");
    this.later(ms || T.shakeMs, function () { root.classList.remove("is-shake"); });
  };

  // 目标后推：被打的窗口往反方向退几 px 再弹回
  DebateStage.prototype.pushAway = function (targetEl, dir) {
    if (!fxOn() || !targetEl) return;
    targetEl.style.setProperty("--push-x", ((dir === "l" ? -1 : 1) * T.push) + "px");
    targetEl.classList.remove("is-push");
    void targetEl.offsetWidth;
    targetEl.classList.add("is-push");
    this.later(200, function () { targetEl.classList.remove("is-push"); });
  };

  // 命中/判据的像素数字（pixelfx ui/damage-number、ui/crit-number 的做法）
  // force：信息类飘字（如「-12 逻辑漏洞」）不受动效总开关影响——关了特效也得让人看见这下降血，
  // 否则血条会凭空变短。
  DebateStage.prototype.popNumber = function (x, y, label, tone, force) {
    if (!force && !fxOn()) return;
    var node = el("div", "ds-num");
    if (tone) node.dataset.tone = tone;
    node.style.left = x.toFixed(1) + "px";
    node.style.top = y.toFixed(1) + "px";
    node.textContent = label;
    this.root.appendChild(node);
    this.later(T.numberMs, function () { if (node.parentNode) node.parentNode.removeChild(node); });
  };

  // CRT 开机：一条白线从中间拉开，再闪两下露出画面
  DebateStage.prototype.crtOn = function () {
    if (!fxOn()) return;
    var crt = el("div", "ds-crt");
    this.root.appendChild(crt);
    void crt.offsetWidth;
    crt.classList.add("is-on");
    var self = this;
    this.later(T.crtOn, function () { if (crt.parentNode) crt.parentNode.removeChild(crt); });
    void self;
  };

  // CRT 关机：画面压成一条线、一个点，再交给回调去重建
  DebateStage.prototype.crtOff = function (done) {
    if (!fxOn()) { if (done) done(); return; }
    var crt = el("div", "ds-crt");
    this.root.appendChild(crt);
    void crt.offsetWidth;
    crt.classList.add("is-off");
    this.later(T.crtOff, function () {
      if (crt.parentNode) crt.parentNode.removeChild(crt);
      if (done) done();
    });
  };

  // 命中点的白闪 + 6 片像素碎屑（方向在行内给，动画在 CSS 里）
  DebateStage.prototype.clash = function (x, y) {
    var clash = el("div", "ds-clash");
    clash.style.left = x.toFixed(1) + "px";
    clash.style.top = y.toFixed(1) + "px";
    var angles = [-90, -30, 30, 90, 150, 210];
    for (var i = 0; i < angles.length; i += 1) {
      var shard = el("i");
      var rad = (angles[i] * Math.PI) / 180;
      var r = 22 + (i % 3) * 7;
      shard.style.setProperty("--dx", (Math.cos(rad) * r).toFixed(1) + "px");
      shard.style.setProperty("--dy", (Math.sin(rad) * r).toFixed(1) + "px");
      clash.appendChild(shard);
    }
    this.root.appendChild(clash);
    this.later(360, function () { if (clash.parentNode) clash.parentNode.removeChild(clash); });
  };

  // 从发言者右侧中部拉一条 1px 身份色直线命中目标
  DebateStage.prototype.line = function (fromEl, toEl, color) {
    var stageBox = this.root.getBoundingClientRect();
    var a = fromEl.getBoundingClientRect();
    var b = toEl.getBoundingClientRect();
    var x1 = a.left - stageBox.left + (a.left > b.left ? 0 : a.width);
    var y1 = a.top - stageBox.top + a.height / 2;
    var x2 = b.left - stageBox.left + (b.left > a.left ? 0 : b.width);
    var y2 = b.top - stageBox.top + b.height / 2;
    var line = document.createElementNS("http://www.w3.org/2000/svg", "line");
    line.setAttribute("x1", x1.toFixed(1));
    line.setAttribute("y1", y1.toFixed(1));
    line.setAttribute("x2", x2.toFixed(1));
    line.setAttribute("y2", y2.toFixed(1));
    line.setAttribute("stroke", color);
    this.svg.appendChild(line);
    var self = this;
    this.later(T.hitRing, function () {
      if (line.parentNode) line.parentNode.removeChild(line);
    });
    void self;
  };

  DebateStage.prototype.drop = function (side, stamp) {
    var slot = side.el.querySelector(".ds-stamp-slot");
    if (!slot) return;
    slot.innerHTML = "";
    var seal = el("div", "ds-stamp");
    if (HARD[stamp.fallacy]) seal.dataset.kind = "hard";
    seal.appendChild(text(el("span"), stamp.fallacy || "谬误"));
    slot.appendChild(seal);
    // 触发砸章（下一帧加类，保证动画重放）
    requestAnimationFrame(function () { seal.classList.add("is-drop"); });
    // 桌宠抖
    var pet = this.root.querySelector(".ds-pet");
    if (pet) {
      pet.classList.remove("is-shake");
      void pet.offsetWidth;
      pet.classList.add("is-shake");
    }
    if (fxOn()) {
      // 判据落地：窗口白闪一帧 + 震屏 + 判据名飞起来（crit 字样）
      side.el.classList.remove("is-flash");
      void side.el.offsetWidth;
      side.el.classList.add("is-flash");
      this.shake(T.shakeAmp, T.shakeMs);
      var box = this.root.getBoundingClientRect();
      var spot = slot.getBoundingClientRect();
      this.popNumber(spot.left - box.left + spot.width / 2, spot.top - box.top, stamp.fallacy || "谬误", "crit");
    } else {
      this.root.classList.remove("is-nudge");
      void this.root.offsetWidth;
      this.root.classList.add("is-nudge");
    }
  };

  // 「你的回合」：说一句、选回给谁；真正发请求由接入层（stage.onUserSend）负责
  // 输入框提示：说清「你在反驳谁、反驳什么」，比「切碎再打回来」这种说法好懂
DebateStage.prototype.youPlaceholder = function () {
  var personas = (this.debate && this.debate.personas) || [];
  var pick = this.youPick;
  var target = pick && personas[Number(pick.value)] ? personas[Number(pick.value)] : personas[0];
  var claim = target ? String(target.claim || target.headline || "").trim() : "";
  if (claim) return "反驳「" + claim + "」：写下你的理由";
  return "写下你的反驳：说清你反对哪一点、为什么";
};

  DebateStage.prototype.buildYouBar = function () {
    var self = this;
    var bar = el("div", "ds-you");
    bar.appendChild(text(el("span", "ds-you-label"), "你的回合"));

    var pick = el("select", "ds-you-pick");
    ((this.debate && this.debate.personas) || []).forEach(function (persona, i) {
      var option = el("option");
      option.value = persona.personaId;
      text(option, "回 " + CH[i] + "方");
      pick.appendChild(option);
    });

    var log = el("div", "ds-you-log");
    var input = el("input", "ds-you-input");
    input.type = "text";
    input.placeholder = this.youPlaceholder();
    // 换回击对象时提示跟着变（否则一直写着第一个人的主张）
    pick.addEventListener("change", function () {
      input.placeholder = self.youPlaceholder();
    });
    var send = text(el("button", "ds-btn ds-you-send"), "说");
    send.type = "button";
    this.youLog = log;
    this.youPick = pick;

    function fire() {
      var say = String(input.value || "").trim();
      if (!say || typeof self.onUserSend !== "function") return;
      input.value = "";
      send.disabled = true;
      send.textContent = "…";
      function reset() { send.disabled = false; send.textContent = "说"; }
      Promise.resolve(self.onUserSend(say, pick.value)).then(reset, reset);
    }
    send.addEventListener("click", fire);
    input.addEventListener("keydown", function (event) {
      if (event.key === "Enter") { event.preventDefault(); fire(); }
    });

    var row = el("div", "ds-you-row");
    row.append(pick, input, send);
    bar.append(log, row);
    return bar;
  };

  // 用户那一来一回：自己说的 + 对方回击
  DebateStage.prototype.pushUserTurn = function (userRound, aiRound) {
    var self = this;
    // 群聊：用户自己的发言统一靠右排列，带独立「你」头像，与左侧四个 AI 清晰区分
    if (this.chat && this.chatLog && userRound) {
      var me = el("article", "ds-msg is-chat is-me");
      me.dataset.side = "right";
      var meAvatar = text(el("span", "ds-chat-avatar is-user"), "你");
      var main = el("div", "ds-chat-main");
      var who = el("div", "ds-chat-name");
      who.appendChild(text(el("span", "ds-chat-camp"), "我方追问"));
      who.appendChild(text(el("b"), "你"));
      main.appendChild(who);
      var bubble = el("div", "ds-chat-bubble");
      bubble.textContent = String(userRound.utterance && userRound.utterance.text || "");
      main.appendChild(bubble);
      me.appendChild(meAvatar);
      me.appendChild(main);
      this.chatLog.appendChild(me);
      stickToLatest(this.chatLog);
    } else if (this.youLog && userRound) {
      var line = el("p", "ds-you-line");
      line.appendChild(text(el("b"), "你 "));
      line.appendChild(text(el("span"), userRound.utterance.text));
      this.youLog.appendChild(line);
      while (this.youLog.children.length > 2) this.youLog.removeChild(this.youLog.firstChild);
    }
    if (!aiRound) return this;
    this.say(aiRound);
    // 用户参战后：其余还活着的立场依次各回一句（后端塞在 aiRound.extras 里）
    var extras = Array.isArray(aiRound.extras) ? aiRound.extras : [];
    extras.forEach(function (extra, i) {
      self.later((i + 1) * T.betweenMsgs, function () { self.say(extra); });
    });
    return this;
  };

  DebateStage.prototype.reset = function () {
    var self = this;
    this.clearTimers();
    var rebuild = function () { if (self.debate) self.build(self.debate); };
    // 街机：先 CRT 关机（压成一条线），再重建；其余主题直接重建
    if (fxOn()) this.crtOff(rebuild);
    else rebuild();
    return this;
  };

  function safeExternalUrl(value) {
    var raw = String(value || "").trim();
    return /^https?:\/\//i.test(raw) ? raw : "";
  }

  DebateStage.prototype.clearConclusion = function () {
    var container = this.chat && this.chatLog ? this.chatLog : this.root;
    if (!container) return;
    container.querySelectorAll(".ds-act4-divider, .ds-act4-card, .ds-act4-overlay").forEach(function (node) {
      if (node.parentNode) node.parentNode.removeChild(node);
    });
  };

  DebateStage.prototype.mountConclusionNode = function (divider, card) {
    this.clearConclusion();
    if (this.chat && this.chatLog) {
      if (divider) this.chatLog.appendChild(divider);
      this.chatLog.appendChild(card);
      stickToLatest(this.chatLog);
      return this;
    }
    var overlay = el("div", "ds-act4-overlay");
    var closeBtn = text(el("button", "ds-act4-close"), "收起结论");
    closeBtn.type = "button";
    closeBtn.addEventListener("click", function () {
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
    });
    card.appendChild(closeBtn);
    overlay.appendChild(card);
    this.root.appendChild(overlay);
    return this;
  };

  // 第四幕加载态：明确告诉用户「辩论已结束」，正在由 AI 整理全场结论
  DebateStage.prototype.showConclusionLoading = function (reasonText) {
    var divider = el("div", "ds-act4-divider");
    divider.appendChild(text(el("span"), reasonText || "本场深度辩驳已结束"));

    var card = el("section", "ds-act4-card is-loading");
    card.setAttribute("aria-live", "polite");
    var head = el("header", "ds-act4-head");
    head.appendChild(text(el("span", "ds-act4-kicker"), "第四幕 · 终局收束"));
    head.appendChild(text(el("span", "ds-act4-badge"), "已结束"));
    card.appendChild(head);
    card.appendChild(text(el("h3", "ds-act4-title"), "正在由 AI 通读全场交锋，提炼最终结论…"));
    card.appendChild(text(el("p", "ds-act4-lead"), "将汇总各方最终观点、共同底线、核心分歧与分处境决策分界线，每条结论可追溯至原帖。"));
    return this.mountConclusionNode(divider, card);
  };

  // 第四幕终局卡片：直接端在辩驳舞台底部（含核心结论、各方最终观点、共同底线、核心分歧、决策分界线、待核实盲区）
  DebateStage.prototype.showConclusion = function (summary, options) {
    var opts = options || {};
    var divider = el("div", "ds-act4-divider");
    divider.appendChild(text(el("span"), opts.reasonText || "本场深度辩驳已结束 · 第四幕结论"));

    var card = el("section", "ds-act4-card");
    if (!summary || typeof summary !== "object") {
      var errHead = el("header", "ds-act4-head");
      errHead.appendChild(text(el("span", "ds-act4-kicker"), "第四幕 · AI 思辨总结"));
      errHead.appendChild(text(el("span", "ds-act4-badge is-warn"), "暂未生成"));
      card.appendChild(errHead);
      card.appendChild(text(el("p", "ds-act4-lead"), opts.errorMessage || "本场辩论已结束，但终局 AI 总结请求超时或限流，可点击下方按钮重新生成。"));
      var errActions = el("div", "ds-act4-actions");
      if (typeof opts.onRetry === "function") {
        var retryBtn = text(el("button", "ds-btn ds-act4-btn"), "重新生成 AI 总结");
        retryBtn.type = "button";
        retryBtn.addEventListener("click", function () { opts.onRetry(); });
        errActions.appendChild(retryBtn);
      }
      if (typeof opts.onSaveTape === "function") {
        var saveBtn0 = text(el("button", "ds-act4-btn-ghost"), "勾选保存为收藏卡带");
        saveBtn0.type = "button";
        saveBtn0.addEventListener("click", function () { opts.onSaveTape(); });
        errActions.appendChild(saveBtn0);
      }
      card.appendChild(errActions);
      return this.mountConclusionNode(divider, card);
    }

    var isAi = summary.generatedBy === "llm";
    var act4 = summary.act4 || {};
    var head = el("header", "ds-act4-head");
    head.appendChild(text(el("span", "ds-act4-kicker"), "第四幕 · AI 思辨总结"));
    var badge = text(
      el("span", "ds-act4-badge" + (isAi ? " is-ai" : " is-rule")),
      isAi ? "AI 深度总结" : "规则兜底 · 可重试 AI",
    );
    head.appendChild(badge);
    card.appendChild(head);

    var leadText = String(act4.lead || summary.lead || "").trim();
    if (leadText) {
      card.appendChild(text(el("p", "ds-act4-lead"), leadText));
    }

    function addBlock(titleText, listEl) {
      var sec = el("div", "ds-act4-sec");
      sec.appendChild(text(el("h4", "ds-act4-sec-title"), titleText));
      sec.appendChild(listEl);
      card.appendChild(sec);
    }

    // 1. 各方最终观点（带原帖溯源链接）
    var kept = Array.isArray(summary.kept) ? summary.kept : [];
    if (kept.length) {
      var stanceList = el("ul", "ds-act4-list");
      kept.forEach(function (row) {
        var li = el("li", "ds-act4-item");
        var top = el("div", "ds-act4-item-head");
        top.appendChild(text(el("b"), row.name || row.personaId || "辩手"));
        if (row.stance) top.appendChild(text(el("span", "ds-act4-tag"), row.stance));
        var href = safeExternalUrl(row.sourceUrl);
        if (href) {
          var a = el("a", "ds-act4-link");
          a.href = href;
          a.target = "_blank";
          a.rel = "noreferrer";
          text(a, "原帖 ↗");
          top.appendChild(a);
        }
        li.appendChild(top);
        li.appendChild(text(el("p", "ds-act4-item-body"), row.claim || row.belief || ""));
        stanceList.appendChild(li);
      });
      addBlock("各方最终观点", stanceList);
    }

    // 2. 共同底线
    var consensus = Array.isArray(act4.consensus) && act4.consensus.length
      ? act4.consensus : (Array.isArray(summary.consensus) ? summary.consensus : []);
    if (consensus.length) {
      var consList = el("ul", "ds-act4-list is-compact");
      consensus.forEach(function (row) {
        var li = el("li", "ds-act4-item");
        li.appendChild(text(el("p", "ds-act4-item-body"), row.text || ""));
        consList.appendChild(li);
      });
      addBlock("共同底线", consList);
    }

    // 3. 真正没谈拢的核心分歧
    var disagreements = Array.isArray(act4.coreDisagreements) ? act4.coreDisagreements : [];
    if (disagreements.length) {
      var disList = el("ul", "ds-act4-list");
      disagreements.forEach(function (row) {
        var li = el("li", "ds-act4-item");
        if (row.topic) li.appendChild(text(el("b", "ds-act4-subhead"), row.topic));
        li.appendChild(text(el("p", "ds-act4-item-body"), row.essence || ""));
        disList.appendChild(li);
      });
      addBlock("真正没谈拢的核心分歧", disList);
    }

    // 4. 分处境决策分界线（最核心的决策参考，带原帖链接）
    var boundaries = Array.isArray(act4.decisionBoundaries) ? act4.decisionBoundaries : [];
    if (boundaries.length) {
      var bList = el("ul", "ds-act4-list");
      boundaries.forEach(function (row) {
        var li = el("li", "ds-act4-item is-boundary");
        var top = el("div", "ds-act4-item-head");
        top.appendChild(text(el("b"), "若：" + (row.condition || "")));
        var href = safeExternalUrl(row.sourceUrl);
        if (href) {
          var a = el("a", "ds-act4-link");
          a.href = href;
          a.target = "_blank";
          a.rel = "noreferrer";
          text(a, (row.name ? "参考 " + row.name : "原帖") + " ↗");
          top.appendChild(a);
        }
        li.appendChild(top);
        li.appendChild(text(el("p", "ds-act4-item-body"), "→ " + (row.recommendation || "")));
        bList.appendChild(li);
      });
      addBlock("给你的决策分界线", bList);
    }

    // 5. 待核实盲区
    var openQs = Array.isArray(act4.openQuestions) ? act4.openQuestions : [];
    if (openQs.length) {
      var qList = el("ul", "ds-act4-list is-compact");
      openQs.forEach(function (row) {
        var li = el("li", "ds-act4-item");
        var body = row.question + (row.why ? "（" + row.why + "）" : "");
        li.appendChild(text(el("p", "ds-act4-item-body"), body));
        qList.appendChild(li);
      });
      addBlock("建议下一步核实的问题", qList);
    }

    var actions = el("div", "ds-act4-actions");
    if (typeof opts.onSaveTape === "function") {
      var saveBtn = text(el("button", "ds-btn ds-act4-btn"), "勾选保存为收藏卡带");
      saveBtn.type = "button";
      saveBtn.addEventListener("click", function () { opts.onSaveTape(); });
      actions.appendChild(saveBtn);
    }
    if (typeof opts.onRetry === "function") {
      var regenBtn = text(el("button", "ds-act4-btn-ghost"), isAi ? "重新生成总结" : "重试 AI 总结");
      regenBtn.type = "button";
      regenBtn.addEventListener("click", function () { opts.onRetry(); });
      actions.appendChild(regenBtn);
    }
    if (actions.children.length) card.appendChild(actions);

    return this.mountConclusionNode(divider, card);
  };


  // 点「下一轮 / 自动播放」时先亮等待条：拦在捕获阶段，不改 app.js
  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || typeof target.closest !== "function") return;
    var btn = target.closest(".dm-next, .dm-auto");
    if (!btn || btn.hasAttribute("disabled")) return;
    try {
      if (window.stage && typeof window.stage.waiting === "function") window.stage.waiting(true);
    } catch (e) { /* 没有 stage 就算了 */ }
  }, true);

  if (!window.DebateFx) window.DebateFx = { enabled: true };

  window.DebateStage = {
    create: function (root, debate, options) {
      var stage = new DebateStage(root);
      // 宿主回调：共识页的两个行动按钮要用（强行开战 / 换个话题）。
      // 没有就明确说「预览页没接上」，不做点了没反应的假按钮。
      stage.options = options || {};
      stage.build(debate);
      // 挂到 window 上：等待条的按钮钩子、对照页、控制台调参都用得到
      window.stage = stage;
      return stage;
    },
    // 时间轴常量：给对照页 / 调试留的把手（改它就能放慢看动画）
    timing: T,
    // 动效开关也挂一份，方便从控制台试：DebateStage.fx.enabled = false
    fx: { isOn: fxOn },
  };
})();
