/* ==========================================================================
   辩驳 → 收藏卡带
   原则（docs/收藏卡带-对接说明.md 第 5 节）：
     只收藏"有价值的东西"，不收藏被切碎的发言。
     辩驳里每句 attack 都是我们故意把对方的话切碎后产生的曲解产物，
     它好看、但不该进卡带；值得留的是 digest 里那几块：
       sources（未碎片化的原话）/ stamps（哪句犯了什么谬误）/ takeaways（结论）。
   本文件不改 app.js / cardtape.js，只做搬运：
     POST /api/debate/digest  →  组卡  →  ZhitanCardtape.save()
   ========================================================================== */
(function () {
  "use strict";

  function el(tag, cls) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    return node;
  }
  function text(node, value) {
    node.textContent = value == null ? "" : String(value);
    return node;
  }
  function clip(value, max) {
    var s = String(value || "").trim();
    return s.length > max ? s.slice(0, max) + "…" : s;
  }
  function today() {
    var d = new Date();
    var pad = function (n) { return String(n).padStart(2, "0"); };
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }
  function cardId(title) {
    return String(title || "").normalize("NFKC").replace(/[\p{P}\s]+/gu, "").toLowerCase();
  }
  function currentDebate() {
    try { return debateCtl && debateCtl.debate; } catch (e) { return null; }
  }

  function cardFromDigest(digest, debate) {
    var sources = (digest && digest.sources) || [];
    var stamps = (digest && digest.stamps) || [];
    var takeaways = (digest && digest.takeaways) || [];
    var title = (digest && digest.topicQuery) || (debate && debate.topicQuery) || "辩驳记录";

    var entries = [];
    sources.forEach(function (source) {
      var quotes = (source.keptQuotes || []).slice(0, 2);
      if (!quotes.length && source.belief) quotes = [source.belief];
      quotes.forEach(function (quote) {
        entries.push({ text: clip(quote, 90), label: "原话 · " + (source.name || "答主"), url: source.url || "" });
      });
    });
    stamps.forEach(function (stamp) {
      entries.push({
        text: clip(stamp.evidenceText, 60) + "（" + stamp.fallacy + "）",
        label: "第 " + stamp.round + " 轮 · 谬误",
        url: "",
      });
    });
    takeaways.forEach(function (line) {
      entries.push({ text: clip(line, 90), label: "结论", url: "" });
    });

    var clash = sources.slice(0, 3).map(function (source) {
      return source.stanceLabel || source.belief || source.name || "";
    }).filter(Boolean).join(" / ");

    return {
      id: cardId(title),
      title: clip(title, 40),
      tape: "debate",
      date: today(),
      clash: clip(clash, 60),
      note: clip(stamps.length
        ? "判出 " + stamps.length + " 处逻辑谬误：" + Array.from(new Set(stamps.map(function (s) { return s.fallacy; }))).join("、")
        : "这场没有判定出逻辑谬误", 70),
      summary: takeaways.slice(0, 3).map(function (line) { return clip(line, 26); }),
      entries: entries,
    };
  }

  function hasSameCard(title) {
    var api = window.ZhitanCardtape;
    if (!api || typeof api.list !== "function") return false;
    var id = cardId(title);
    return api.list("debate").some(function (card) { return String(card.id) === id; });
  }

  function collectDebate(btn) {
    var debate = currentDebate();
    if (!debate || !Array.isArray(debate.personas)) {
      if (btn) { btn.textContent = "先跑辩驳"; setTimeout(function () { btn.textContent = "收藏这场辩驳"; }, 1600); }
      return;
    }
    var api = window.ZhitanCardtape;
    if (!api || typeof api.save !== "function") {
      if (btn) { btn.textContent = "卡带未就绪"; setTimeout(function () { btn.textContent = "收藏这场辩驳"; }, 1600); }
      return;
    }
    if (hasSameCard(debate.topicQuery) &&
        !window.confirm("已经收藏过这个话题：\n\n确定 = 用这次的结果更新原卡；取消 = 放弃这次")) {
      return;
    }
    if (btn) { btn.disabled = true; btn.textContent = "整理中"; }
    var req = (typeof gatewayPost === "function")
      ? gatewayPost("/api/debate/digest", { debate: debate })
      : Promise.resolve({ ok: false });
    Promise.resolve(req).then(function (res) {
      if (btn) { btn.disabled = false; btn.textContent = "收藏这场辩驳"; }
      if (!res || !res.ok) {
        if (btn) {
          btn.textContent = (res && res.code === "client_timeout") ? "超时，重试" : "收藏失败";
          setTimeout(function () { btn.textContent = "收藏这场辩驳"; }, 1800);
        }
        return;
      }
      api.save(cardFromDigest(res.data, debate));
      if (btn) { btn.textContent = "已收藏"; setTimeout(function () { btn.textContent = "收藏这场辩驳"; }, 1600); }
    });
  }

  function installButton() {
    var modal = document.getElementById("debate-modal");
    if (!modal) return;
    var ctl = modal.querySelector(".dm-ctl");
    if (!ctl || ctl.querySelector(".dc-save-btn")) return;
    var btn = text(el("button", "dc-save-btn"), "收藏这场辩驳");
    btn.type = "button";
    btn.title = "只收藏有价值的：各方原话、被判出的谬误、讨论后的结论";
    btn.addEventListener("click", function () { collectDebate(btn); });
    ctl.appendChild(btn);
  }

  function wrap(name, after) {
    var orig = window[name];
    if (typeof orig !== "function") return false;
    window[name] = function () {
      var out = orig.apply(this, arguments);
      try { after.apply(null, arguments); } catch (e) { /* 收藏失败不影响辩驳 */ }
      return out;
    };
    return true;
  }

  wrap("openDebateModal", installButton);
  wrap("renderDebatePersonas", installButton);

  window.DebateCollect = {
    saveEntries: function (options) {
      var api = window.ZhitanCardtape;
      if (!api || typeof api.save !== "function") return false;
      var opts = options || {};
      return api.save({
        id: cardId(opts.title),
        title: clip(opts.title, 40),
        tape: opts.tape === "debate" ? "debate" : "owner",
        date: today(),
        clash: clip(opts.clash, 60),
        note: clip(opts.note, 70),
        summary: (opts.summary || []).slice(0, 3).map(function (line) { return clip(line, 26); }),
        entries: (opts.entries || []).slice(0, 12),
      });
    },
    cardId: cardId,
  };
})();
