/* ==========================================================================
   像素小人本体：16×16 复古玩具机器人（Y2K / 蒸汽波那一挂，不是奇幻 RPG 骑士）
   素材：像素坊 pixfang.online 的像素图库（上游 Pixel Art Atlas 1.4M，CC0，商用不用署名）
     idle   = waving robot with a dome head                站着打招呼
     charge = front-view attacking robot with a dome head  举械蓄力（前摇）
     strike = running robot with a dome head               冲刺（飞身出招）
   原图是冷灰蓝的塑料色，这里压成项目要的 4 档明暗（勾边 / 暗面 / 本色 / 高光），
   运行时用身份色重新上色 —— 四个分身同一副骨相、四种霓虹色，跟机房的亮紫底撞色。

   描边：蒸汽波的双色错位——左侧 1px 洋红 #FF25F5、右侧 1px 青绿 #00F0FF，
         本体再盖上去，只留两边的 1px 毛边（rim: false 可关）
   画法：PixelHero.paint(canvas, "#9C31FF", "strike", 3)
   ========================================================================== */
(function () {
  "use strict";

  var SIDE = 16;
  var FRAMES = {
    idle: [
      ".......000......",
      "......03330.....",
      ".00..0311120....",
      "0330031313120...",
      "0330031212120...",
      "0220031111120...",
      ".01000000000....",
      ".001333333320...",
      "..003333333210..",
      "...033202032010.",
      "...0332020320010",
      "....033333210230",
      ".....0111110.020",
      ".....0000000..0.",
      "....033203320...",
      "....000000000..."
    ],
    charge: [
      "......0000......",
      ".....011110.....",
      "....01311110....",
      "...0111111100...",
      "...0100110000...",
      "...0100110000...",
      "...0111111100...",
      "..000000000000..",
      ".01011111110010.",
      "0100133112100010",
      "0100111111100010",
      "0000000000000000",
      ".00.00000000.00.",
      "....00000000....",
      "...0110..0110...",
      "...0000..0000..."
    ],
    strike: [
      "......0000......",
      ".....033330.....",
      "....02333330....",
      "...0202302330...",
      "...0200301320...",
      "...0223333300...",
      "..010000000230..",
      ".02002333320130.",
      ".00002333320020.",
      ".020.033330.010.",
      "..0..011120..0..",
      ".....00000000...",
      "...00010002330..",
      "..03310..00000..",
      "..02120.........",
      "...000.........."
    ]
  };

  function hex2rgb(hex) {
    var s = String(hex || "").replace("#", "");
    if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    var n = parseInt(s, 16);
    if (!isFinite(n)) return [235, 233, 244];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgb2hex(rgb) {
    return "#" + rgb.map(function (v) {
      var c = Math.max(0, Math.min(255, Math.round(v)));
      return (c < 16 ? "0" : "") + c.toString(16);
    }).join("");
  }
  function mix(a, b, t) {
    var ca = hex2rgb(a);
    var cb = hex2rgb(b);
    return rgb2hex([0, 1, 2].map(function (i) { return ca[i] + (cb[i] - ca[i]) * t; }));
  }

  // 蒸汽波的底色：暗部用深茄紫 / 午夜蓝，避免死黑（会显得太赛博）
  var INK = "#1A0F2E";        // 深茄紫描边（替代纯黑）
  var SHADE = "#2A1D4A";      // 午夜蓝紫：暗面偏移目标
  var LIGHT = "#FFE7F6";      // 粉白：亮部偏移目标（色相偏暖）

  // 霓虹双色毛边：混进底色里，做出「隔着显像管」的弱色差，不抢戏
  var NEON_LEFT = "#8E1B72";   // 洋红压暗（左）
  var NEON_RIGHT = "#1B6E80";  // 青绿压暗（右）

  // 4 档色阶：0 勾边 / 1 暗面 / 2 本色 / 3 高光
  function rampFor(color) {
    return [
      INK,                        // 0 描边：深茄紫
      mix(color, SHADE, 0.62),    // 1 暗面：往午夜蓝紫偏
      color,                      // 2 本色
      mix(color, LIGHT, 0.55),    // 3 亮面：往粉白偏
    ];
  }

  function paintSolid(ctx, rows, px, dx, dy, fill) {
    ctx.fillStyle = fill;
    for (var y = 0; y < SIDE; y += 1) {
      var row = rows[y] || "";
      for (var x = 0; x < SIDE; x += 1) {
        var mark = row.charAt(x);
        if (mark === "." || mark === "") continue;
        ctx.fillRect((x + dx) * px, (y + dy) * px, px, px);
      }
    }
  }

  function paint(canvas, color, frame, cell, opts) {
    var rows = FRAMES[frame] || FRAMES.idle;
    var px = cell || 2;
    var rim = !(opts && opts.rim === false);
    var pad = rim ? 1 : 0;
    var size = SIDE + pad * 2;
    canvas.width = size * px;
    canvas.height = size * px;
    var ctx = canvas.getContext("2d");
    if (!ctx) return canvas;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (rim) {
      // 错位描边：左洋红、右青绿，各偏 1px，本体盖上去只露毛边
      paintSolid(ctx, rows, px, pad - 1, pad, NEON_LEFT);
      paintSolid(ctx, rows, px, pad + 1, pad, NEON_RIGHT);
    }
    var ramp = rampFor(color);
    for (var y = 0; y < SIDE; y += 1) {
      var row = rows[y] || "";
      for (var x = 0; x < SIDE; x += 1) {
        var ch = row.charAt(x);
        if (ch === "." || ch === "" || !ramp[ch]) continue;
        // 抖动网点：高光每隔一格才点亮，模拟早期索引色的渐变
        if (ch === "3" && ((x + pad + y + pad) % 2 === 1)) ch = "2";
        ctx.fillStyle = ramp[ch];
        ctx.fillRect((x + pad) * px, (y + pad) * px, px, px);
      }
    }
    return canvas;
  }

  window.PixelHero = {
    side: SIDE,
    frames: Object.keys(FRAMES),
    paint: paint,
    rampFor: rampFor,
    neon: { left: NEON_LEFT, right: NEON_RIGHT, side: SIDE },
  };
})();
