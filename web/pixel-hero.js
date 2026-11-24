/* ==========================================================================
   像素小人本体：16×16 复古玩具机器人（Y2K / 蒸汽波那一挂，不是奇幻 RPG 骑士）
   素材：像素坊 pixfang.online 的像素图库（上游 Pixel Art Atlas 1.4M，CC0，商用不用署名）
     idle   = waving robot with a dome head                站着打招呼
     charge = front-view attacking robot with a dome head  举械蓄力（前摇）
     strike = running robot with a dome head               冲刺（飞身出招）
   原图是冷灰蓝的塑料色，这里压成项目要的 4 档明暗（勾边 / 暗面 / 本色 / 高光），
   运行时用身份色重新上色 —— 四个分身同一副骨相、四种霓虹色，跟机房的亮紫底撞色。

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

  // 4 档色阶：0 勾边 / 1 暗面 / 2 本色 / 3 高光
  function rampFor(color) {
    var ink = "#040014";
    var paper = "#EBE9F4";
    return [ink, mix(color, ink, 0.55), color, mix(color, paper, 0.62)];
  }

  function paint(canvas, color, frame, cell) {
    var rows = FRAMES[frame] || FRAMES.idle;
    var px = cell || 2;
    canvas.width = SIDE * px;
    canvas.height = SIDE * px;
    var ctx = canvas.getContext("2d");
    if (!ctx) return canvas;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    var ramp = rampFor(color);
    for (var y = 0; y < SIDE; y += 1) {
      var row = rows[y] || "";
      for (var x = 0; x < SIDE; x += 1) {
        var ch = row.charAt(x);
        if (ch === "." || ch === "" || !ramp[ch]) continue;
        ctx.fillStyle = ramp[ch];
        ctx.fillRect(x * px, y * px, px, px);
      }
    }
    return canvas;
  }

  window.PixelHero = {
    side: SIDE,
    frames: Object.keys(FRAMES),
    paint: paint,
    rampFor: rampFor,
  };
})();
