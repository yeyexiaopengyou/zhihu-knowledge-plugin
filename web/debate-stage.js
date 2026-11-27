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
  var HARD = { 人身攻击: 1, 诉诸情感: 1 }; // 这两类用玫红，其余紫色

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

    var wins = el("div", "ds-wins");
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "ds-lines");
    this.root.appendChild(wins);
    this.root.appendChild(this.petEl());
    this.root.appendChild(svg);
    // 蒸汽波叠加层：透视网格 / 扫描线 / VHS 带（只在街机主题展开）
    this.mountFxLayer();
    this.youBar = this.buildYouBar();
    this.root.appendChild(this.youBar);
    this.waitEl = this.buildWaitBar();
    this.root.appendChild(this.waitEl);
    this.svg = svg;

    var personas = (this.debate.personas || []).slice(0, 4);
    personas.forEach(function (persona, i) {
      var win = self.winEl(persona, i);
      wins.appendChild(win);
      self.sideMap[persona.personaId] = { index: i, ch: CH[i], color: ID[i], el: win, count: 0 };
    });
    this.wins = wins;
    return this;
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
    stanceBody.appendChild(text(el("b"), campLabel(persona) || "STANCE"));
    stanceBody.appendChild(text(el("span"), stanceText(persona)));
    stance.appendChild(stanceBody);

    var msgs = el("div", "ds-msgs");
    var slot = el("div", "ds-stamp-slot");

    if (isArcade()) {
      var fighter = fighterCanvas(ID[i]);
      fighter.dataset.role = "fighter";
      bar.appendChild(fighter);
    }
    win.appendChild(bar);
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

  DebateStage.prototype.enter = function () {
    if (this.entered) return this;
    this.entered = true;
    var self = this;
    var wins = Array.prototype.slice.call(this.wins.children);
    wins.forEach(function (win, i) {
      self.later(i * T.winIn, function () { win.classList.add("is-in"); });
    });
    this.enteredAt = (wins.length - 1) * T.winIn + 120;
    this.enterAt = Date.now();
    // 街机：先 CRT 开机（一条白线拉开），四框在它后面依次上屏
    this.crtOn();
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
    var remain = Math.max(0, (this.enterAt || 0) + (this.enteredAt || 0) - Date.now());
    if (remain > 0) this.later(remain, function () { self.say(round); });
    else this.say(round);
    return this;
  };

  DebateStage.prototype.play = function () {
    var self = this;
    if (this.playing) return;
    this.playing = true;
    var wins = Array.prototype.slice.call(this.wins.children);
    // 阶段 A：四框依次上屏
    wins.forEach(function (win, i) {
      self.later(i * T.winIn, function () { win.classList.add("is-in"); });
    });
    var delay = (wins.length - 1) * T.winIn + T.afterWindows;
    var rounds = (this.debate.rounds || []).slice();
    // 阶段 B：按句轮流
    rounds.forEach(function (round) {
      self.later(delay, function () { self.say(round); });
      delay += T.betweenMsgs;
    });
    this.later(delay, function () { self.playing = false; });
    return this;
  };

  DebateStage.prototype.say = function (round) {
    var self = this;
    var speaker = this.sideMap[round.attacker];
    if (!speaker) return;
    var targetIsUser = round.target === "user";
    var target = !targetIsUser && round.target && round.target !== round.attacker ? this.sideMap[round.target] : null;

    speaker.count += 1;
    var msg = el("article", "ds-msg");
    msg.appendChild(text(el("span", "ds-idx"), pad(speaker.count)));

    var body = el("p", "ds-text");
    var stamp = (round.stamps || [])[0];
    var utterance = String(round.utterance && round.utterance.text || "");
    if (stamp && stamp.evidenceText && utterance.indexOf(stamp.evidenceText) > -1) {
      var at = utterance.indexOf(stamp.evidenceText);
      body.appendChild(document.createTextNode(utterance.slice(0, at)));
      body.appendChild(text(el("span", "ds-mark"), stamp.evidenceText));
      body.appendChild(document.createTextNode(utterance.slice(at + stamp.evidenceText.length)));
    } else {
      body.textContent = utterance;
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
    Array.prototype.forEach.call(this.wins.children, function (w) { w.classList.remove("is-active"); });
    speaker.el.classList.add("is-active");
    this.later(Math.max(600, T.betweenMsgs - 200), function () {
      if (speaker.el) speaker.el.classList.remove("is-active");
    });
    void self2;

    var box = speaker.el.querySelector(".ds-msgs");
    box.appendChild(msg);
    while (box.children.length > 4) box.removeChild(box.firstChild);

    if (stamp) {
      this.later(T.stampDelay, function () { self.drop(speaker, stamp); });
    }
  };

  DebateStage.prototype.hit = function (target, speaker) {
    // 街机模式：出招的小人飞到目标窗口上，命中处炸像素碎屑，被打的一方一顿再还手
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
  DebateStage.prototype.popNumber = function (x, y, label, tone) {
    if (!fxOn()) return;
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
    input.placeholder = "说一句，对方会把它切碎再打回来";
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
    if (this.youLog && userRound) {
      var line = el("p", "ds-you-line");
      line.appendChild(text(el("b"), "你 "));
      line.appendChild(text(el("span"), userRound.utterance.text));
      this.youLog.appendChild(line);
      while (this.youLog.children.length > 2) this.youLog.removeChild(this.youLog.firstChild);
    }
    if (aiRound) this.say(aiRound);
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
    create: function (root, debate) {
      var stage = new DebateStage(root);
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
