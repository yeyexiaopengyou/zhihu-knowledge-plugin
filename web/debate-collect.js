/* ==========================================================================
   辩驳 → 收藏卡带（自选版）
   用户点「收藏卡带」不再由我们替他挑两三句，而是把这场辩驳里**所有**可收藏的
   东西摊开让他自己勾：
     · 原帖原话（没被切碎的 keptQuotes）
     · 各方立场（persona.belief）
     · 分身发言（每一轮的整句 utterance，含战术名）
     · 你的发言（attacker === "user" 的轮次）
     · 被判出的谬误（stamps 的 evidenceText + fallacy）
     · 讨论后的结论（digest.takeaways）
   勾完 → 生成一张卡带卡 → 直接打开卡带层给他看。

   仍然不改 app.js / cardtape.js / tapes.js：
     · 用捕获阶段的 click 拦截「收藏卡带」按钮（.dm-digest / #tape-debate），
       拦下来就轮到我们的选择面板，队友原来那个弹窗不再弹。
     · 面板只依赖 gatewayPost + window.ZhitanCardtape。
   ========================================================================== */
(function () {
  "use strict";

  var CLIP_TEXT = 160;
  var CLIP_LABEL = 34;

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
  function debateState() {
    try { return debateCtl && debateCtl.debate; } catch (e) { return null; }
  }
  function personaName(debate, id) {
    if (id === "user") return "你";
    var list = (debate && debate.personas) || [];
    for (var i = 0; i < list.length; i += 1) {
      if (list[i] && list[i].personaId === id) return list[i].name || list[i].personaId;
    }
    return id || "?";
  }

  /* ---------------- 候选清单 ---------------- */
  function buildGroups(debate, digest) {
    var groups = [];

    var sourceItems = [];
    ((digest && digest.sources) || []).forEach(function (source) {
      var quotes = source && source.keptQuotes && source.keptQuotes.length ? source.keptQuotes : [source && source.belief];
      quotes.filter(Boolean).forEach(function (quote) {
        sourceItems.push({ text: quote, label: "原话 · " + ((source && source.name) || "答主"), url: (source && source.url) || "" });
      });
    });
    if (sourceItems.length) groups.push({ key: "source", title: "原帖原话", hint: "没被切碎的原文", items: sourceItems });

    var stanceItems = ((debate && debate.personas) || []).map(function (persona) {
      return {
        text: persona.belief || persona.stanceLabel || "",
        label: "立场 · " + (persona.name || persona.personaId),
      };
    }).filter(function (item) { return item.text; });
    if (stanceItems.length) groups.push({ key: "stance", title: "各方立场", hint: "分身的一句话站位", items: stanceItems, off: true });

    var sayItems = [];
    var myItems = [];
    ((debate && debate.rounds) || []).forEach(function (round) {
      var utter = (round && round.utterance) || {};
      if (!utter.text) return;
      var item = {
        text: utter.text,
        label: "第 " + round.index + " 轮 · " + personaName(debate, round.attacker) + " → " + personaName(debate, round.target)
          + (utter.tactic ? " · " + utter.tactic : ""),
      };
      if (round.attacker === "user") myItems.push(item);
      else sayItems.push(item);
    });
    if (sayItems.length) groups.push({ key: "say", title: "分身发言", hint: "整句原话，不是碎片", items: sayItems, off: true });
    if (myItems.length) groups.push({ key: "mine", title: "你的发言", hint: "你自己下场那几轮", items: myItems, off: true });

    var stampItems = [];
    ((debate && debate.rounds) || []).forEach(function (round) {
      ((round && round.stamps) || []).forEach(function (stamp) {
        if (!stamp) return;
        stampItems.push({
          text: "「" + (stamp.evidenceText || "") + "」→ " + (stamp.fallacy || "谬误"),
          label: "第 " + round.index + " 轮 · 判据",
        });
      });
    });
    ((digest && digest.stamps) || []).forEach(function (stamp) {
      if (!stamp) return;
      stampItems.push({
        text: "「" + (stamp.evidenceText || "") + "」→ " + (stamp.fallacy || "谬误"),
        label: "第 " + (stamp.round || "?") + " 轮 · 判据",
      });
    });
    if (stampItems.length) {
      var seen = {};
      stampItems = stampItems.filter(function (item) {
        var key = item.text + "|" + item.label;
        if (seen[key]) return false;
        seen[key] = 1;
        return true;
      });
      groups.push({ key: "stamp", title: "被判出的谬误", hint: "哪句话踩了什么坑", items: stampItems });
    }

    var takeItems = ((digest && digest.takeaways) || []).map(function (line) {
      return { text: line, label: "结论" };
    });
    if (takeItems.length) groups.push({ key: "take", title: "讨论后的结论", hint: "digest 综合出来的", items: takeItems });

    return groups;
  }

  /* ---------------- 选择面板 ---------------- */
  var state = null; // { debate, digest, groups, picked:{}, root, ... }

  function overlay() {
    if (state && state.root) return state.root;
    var root = el("div", "dcp-mask");
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-label", "收藏这场辩驳");
    root.addEventListener("click", function (event) {
      if (event.target === root) close();
    });
    document.body.appendChild(root);
    if (state) state.root = root;
    return root;
  }

  function close() {
    if (state && state.root && state.root.parentNode) state.root.parentNode.removeChild(state.root);
    if (state) state.root = null;
    state = null;
    document.removeEventListener("keydown", onKey, true);
  }

  function onKey(event) {
    if (event.key === "Escape") { event.stopPropagation(); close(); }
  }

  /* 默认勾选：原帖原话 / 判据 / 结论；立场、分身发言、你的发言留空让用户自己勾 */
  function defaultPicked(groups, bulkPick) {
    var picked = {};
    groups.forEach(function (group) {
      group.items.forEach(function (item, i) {
        picked[group.key + ":" + i] = bulkPick ?? (group.off ? 0 : 1);
      });
    });
    return picked;
  }

  function pickedItems() {
    var out = [];
    if (!state) return out;
    state.groups.forEach(function (group) {
      group.items.forEach(function (item, i) {
        if (!state.picked[group.key + ":" + i]) return;
        out.push({ text: clip(item.text, CLIP_TEXT), label: clip(item.label, CLIP_LABEL), url: item.url || "" });
      });
    });
    return out;
  }

  function refreshCount() {
    if (!state || !state.count) return;
    var total = 0;
    state.groups.forEach(function (group) { total += group.items.length; });
    var picked = pickedItems().length;
    text(state.count, "共 " + total + " 项，已选 " + picked + " 项");
    if (state.save) state.save.disabled = picked === 0;
  }

  function renderGroups(body) {
    body.replaceChildren();
    state.boxes = [];
    state.groups.forEach(function (group) {
      var field = el("fieldset", "dcp-group");
      var legend = el("legend", "dcp-legend");
      legend.appendChild(text(el("b"), group.title));
      legend.appendChild(text(el("small"), " · " + group.items.length + " 项" + (group.hint ? " · " + group.hint : "")));
      field.appendChild(legend);
      group.items.forEach(function (item, i) {
        var key = group.key + ":" + i;
        var row = el("label", "dcp-row");
        var box = el("input", "dcp-box");
        box.type = "checkbox";
        box.checked = !!state.picked[key];
        box.addEventListener("change", function () {
          state.bulkPick ??= 0;
          state.picked[key] = box.checked ? 1 : 0;
          refreshCount();
        });
        state.boxes.push({ box: box, key: key });
        row.appendChild(box);
        row.appendChild(text(el("span", "dcp-tag"), item.label));
        row.appendChild(text(el("span", "dcp-text"), item.text));
        field.appendChild(row);
      });
      body.appendChild(field);
    });
  }

  function render() {
    var root = overlay();
    root.innerHTML = "";
    var panel = el("section", "dcp-panel");

    var head = el("header", "dcp-head");
    head.appendChild(text(el("h2", "dcp-title"), "收藏这场辩驳"));
    state.count = el("p", "dcp-count");
    head.appendChild(state.count);
    panel.appendChild(head);

    var tools = el("div", "dcp-tools");
    var all = text(el("button", "dcp-chip"), "全选");
    all.type = "button";
    all.addEventListener("click", function () {
      state.bulkPick = 1;
      Object.keys(state.picked).forEach(function (k) { state.picked[k] = 1; });
      syncBoxes(true);
      refreshCount();
    });
    var none = text(el("button", "dcp-chip"), "全不选");
    none.type = "button";
    none.addEventListener("click", function () {
      state.bulkPick = 0;
      Object.keys(state.picked).forEach(function (k) { state.picked[k] = 0; });
      syncBoxes(false);
      refreshCount();
    });
    tools.append(all, none);
    var tip = text(el("span", "dcp-tip"), state.pending ? "正在读取原帖原话…" : "勾你需要的那几句，卡带里只会留下你选的");
    tools.appendChild(tip);
    panel.appendChild(tools);

    var body = el("div", "dcp-body");
    renderGroups(body);
    panel.appendChild(body);

    var foot = el("footer", "dcp-foot");
    var titleWrap = el("label", "dcp-titlefield");
    titleWrap.appendChild(text(el("span"), "卡片标题"));
    state.title = el("input", "dcp-input");
    state.title.type = "text";
    state.title.value = (state.digest && state.digest.topicQuery) || (state.debate && state.debate.topicQuery) || "辩驳记录";
    titleWrap.appendChild(state.title);
    var actions = el("div", "dcp-actions");
    var cancel = text(el("button", "dcp-btn is-ghost"), "取消");
    cancel.type = "button";
    cancel.addEventListener("click", close);
    state.save = text(el("button", "dcp-btn is-primary"), "生成卡带");
    state.save.type = "button";
    state.save.addEventListener("click", commit);
    actions.append(cancel, state.save);
    foot.append(titleWrap, actions);
    panel.appendChild(foot);

    root.appendChild(panel);
    refreshCount();
    document.removeEventListener("keydown", onKey, true);
    document.addEventListener("keydown", onKey, true);
  }

  function syncBoxes(on) {
    if (!state || !state.boxes) return;
    state.boxes.forEach(function (pair) {
      var value = on === undefined ? !!state.picked[pair.key] : on;
      pair.box.checked = value;
    });
  }

  function commit() {
    if (!state) return;
    var picked = pickedItems();
    if (!picked.length) return;
    var api = window.ZhitanCardtape;
    if (!api || typeof api.save !== "function") {
      text(state.count, "卡带模块还没加载好，刷新页面再试");
      return;
    }
    var title = String(state.title.value || "").trim() || "辩驳记录";
    var stanceLabels = [];
    if (state.groups) {
      state.groups.forEach(function (group) {
        if (group.key !== "stance") return;
        group.items.forEach(function (item, i) {
          if (state.picked["stance:" + i]) stanceLabels.push(item.label.replace(/^立场\s*·\s*/, ""));
        });
      });
    }
    /* 内容总结：把用户勾选的聊天记录尽量都收进来。
       以前只取前 3 条、每条 26 字，勾了十项也只剩三行碎片，等于没总结。
       现在单条上限 200 字、条数上限 12 条，卡面文本框内可以滚着看。
       顺序按「你自己说的 → 分身说的 → 结论 → 立场 → 原话 → 判据」，
       读起来是一份纪要而不是一堆碎片。 */
    var SUMMARY_ORDER = ["mine", "say", "take", "stance", "source", "stamp"];
    var SUMMARY_LINES = 12;
    var SUMMARY_CHARS = 200;
    var summary = [];
    SUMMARY_ORDER.forEach(function (key) {
      if (summary.length >= SUMMARY_LINES) return;
      (state.groups || []).forEach(function (group) {
        if (group.key !== key) return;
        group.items.forEach(function (item, i) {
          if (summary.length >= SUMMARY_LINES) return;
          if (!state.picked[key + ":" + i]) return;
          var body = String(item.text || "").trim();
          if (!body) return;
          // 结论本身就是完整句子，不再加「结论：」前缀；其余带上是谁说的
          var line = key === "take" ? body : (item.label ? item.label + "：" + body : body);
          summary.push(clip(line, SUMMARY_CHARS));
        });
      });
    });
    var sourceTopic = String((state.debate && state.debate.topicQuery) || "").trim();
    api.save({
      id: cardId(title),
      title: clip(title, 40),
      tape: "debate",
      date: today(),
      clash: clip(stanceLabels.slice(0, 3).join(" / "), 60),
      note: clip("你从 " + picked.length + " 项里挑的", 70),
      summary: summary,
      entries: picked,
      // 「回到原对话」靠这两个字段认回是哪一场辩驳
      sourceTopic: clip(sourceTopic, 80),
      sourceDebateId: clip(String((state.debate && state.debate.debateId) || ""), 60),
    });
    close();
    if (typeof api.open === "function") {
      try { api.open("debate"); } catch (e) { /* 打开失败不影响已保存 */ }
    }
  }

  /* ---------------- 入口 ---------------- */
  function open(trigger) {
    if (state) return;
    var debate = debateState();
    if (!debate || !Array.isArray(debate.personas) || !Array.isArray(debate.rounds) || !debate.rounds.length) {
      if (trigger) {
        var label = trigger.textContent;
        trigger.textContent = "先跑一轮辩驳";
        setTimeout(function () { trigger.textContent = label; }, 1600);
      }
      return;
    }

    state = {
      debate: debate,
      digest: null,
      groups: buildGroups(debate, null),
      picked: {},
      root: null,
      pending: true,
    };
    state.picked = defaultPicked(state.groups);
    render();

    var openedPanel = state;
    var req = (typeof gatewayPost === "function")
      ? gatewayPost("/api/debate/digest", { debate: debate })
      : Promise.resolve({ ok: false });
    Promise.resolve(req).then(function (res) {
      if (state !== openedPanel) return;
      state.pending = false;
      if (res && res.ok && res.data) {
        state.digest = res.data;
        state.groups = buildGroups(debate, state.digest);
        state.picked = Object.assign(defaultPicked(state.groups, state.bulkPick), state.picked);
        renderGroups(state.root.querySelector(".dcp-body"));
        text(state.root.querySelector(".dcp-tip"), "勾你需要的那几句，卡带里只会留下你选的");
        refreshCount();
      } else {
        var tip = state.root && state.root.querySelector(".dcp-tip");
        if (tip) text(tip, "原帖原话没读到，其余内容照常可选");
      }
    }, function () {
      if (state !== openedPanel) return;
      state.pending = false;
      var tip = state.root && state.root.querySelector(".dcp-tip");
      if (tip) text(tip, "原帖原话没读到，其余内容照常可选");
    });
  }

  // 「重新生成」：同一篇帖子再点一次发起辩驳（服务端不记状态，等于重抽一轮战术）
  function installRegenerate() {
    var modal = document.getElementById("debate-modal");
    if (!modal) return;
    var ctl = modal.querySelector(".dm-ctl");
    if (!ctl || ctl.querySelector(".dc-regen")) return;
    var btn = text(el("button", "dc-regen"), "重新生成");
    btn.type = "button";
    btn.title = "换一批战术与顺序，重新辩一场";
    btn.addEventListener("click", function () {
      var start = document.querySelector("#debate-slot .debate-start") || document.querySelector(".debate-start");
      if (!start) { btn.textContent = "先发起一次辩驳"; setTimeout(function () { btn.textContent = "重新生成"; }, 1800); return; }
      // 关键：清掉轮次状态，否则重开后会直接从第 2 轮开始
      try {
        if (typeof debateCtl !== "undefined" && debateCtl) {
          debateCtl.debate = null;
          debateCtl.nextIndex = 1;
          debateCtl.finished = false;
          debateCtl.playing = false;
        }
      } catch (e) { /* 内部状态拿不到就算了 */ }
      start.disabled = false;
      btn.disabled = true;
      btn.textContent = "重开中…";
      try { if (window.stage && typeof window.stage.waiting === "function") window.stage.waiting(true); } catch (e) {}
      start.click();
      setTimeout(function () { btn.disabled = false; btn.textContent = "重新生成"; }, 2500);
    });
    ctl.appendChild(btn);
  }

  // 捕获阶段拦下「收藏卡带 / 保存辩驳片段」：拦下来就用自己的选择面板
  // 弹层里任何一次点击之后都补一次「重新生成」按钮（不依赖队友的 hook）
  document.addEventListener("click", function (event) {
    var t2 = event.target;
    if (t2 && typeof t2.closest === "function" && t2.closest("#debate-modal, .debate-root, .dm-ctl")) {
      setTimeout(installRegenerate, 300);
    }
  }, true);

  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || typeof target.closest !== "function") return;
    var btn = target.closest(".dm-digest, #tape-debate");
    if (!btn || btn.hasAttribute("disabled")) return;
    event.preventDefault();
    event.stopPropagation();
    open(btn);
  }, true);

  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || typeof target.closest !== "function") return;
    if (!target.closest(".debate-start")) return;
    setTimeout(installRegenerate, 800);
  }, true);

  window.DebateCollect = {
    open: open,
    close: close,
    cardId: cardId,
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
        // 上限和 commit() 保持一致：单条 200 字、最多 12 条
        summary: (opts.summary || []).slice(0, 12).map(function (line) { return clip(line, 200); }),
        entries: (opts.entries || []).slice(0, 24),
        sourceTopic: clip(opts.sourceTopic, 80),
        sourceDebateId: clip(opts.sourceDebateId, 60),
      });
    },
  };
})();
