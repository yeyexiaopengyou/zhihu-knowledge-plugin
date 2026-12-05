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

  var SYSTEM_NOISE = /^(?:这场辩驳涉及\s*\d+|共交锋\s*\d+\s*轮|以上只是把话说清楚|几方真正没谈拢的是|最常见的谬误是|8\s*轮里判出)/u;

  function activeOwnerSummary(debate) {
    try {
      if (typeof debateCtl !== "undefined" && debateCtl && debateCtl.ownerSummary) return debateCtl.ownerSummary;
    } catch (e) {}
    return (debate && debate.act4Summary) || null;
  }

  /* ---------------- 候选清单（高信噪比，去掉系统统计与流水账杂音） ---------------- */
  function buildGroups(debate, digest) {
    var groups = [];
    var seenText = {};
    function uniquePush(list, item) {
      var body = String((item && item.text) || "").trim();
      if (body.length < 10 || SYSTEM_NOISE.test(body)) return;
      var key = body.slice(0, 32);
      if (seenText[key]) return;
      seenText[key] = 1;
      list.push(item);
    }

    // 1. 第四幕 AI 思辨总结（最凝练、最值得收藏的决策与洞察）
    var ownerSummary = activeOwnerSummary(debate);
    var act4 = (digest && digest.act4) || (ownerSummary && ownerSummary.act4) || null;
    var conclusionItems = [];
    if (act4) {
      if (act4.lead) uniquePush(conclusionItems, { text: act4.lead, label: "核心结论" });
      (act4.decisionBoundaries || []).forEach(function (row) {
        if (!row || !row.condition || !row.recommendation) return;
        uniquePush(conclusionItems, {
          text: "若" + row.condition + " → " + row.recommendation,
          label: "决策分界线" + (row.name ? " · " + row.name : ""),
          url: row.sourceUrl || "",
        });
      });
      (act4.coreDisagreements || []).forEach(function (row) {
        if (!row || !row.essence) return;
        uniquePush(conclusionItems, {
          text: (row.topic ? row.topic + "：" : "") + row.essence,
          label: "核心分歧",
        });
      });
      (act4.consensus || []).forEach(function (row) {
        if (!row || !row.text) return;
        uniquePush(conclusionItems, { text: row.text, label: "共同底线" });
      });
      (act4.openQuestions || []).forEach(function (row) {
        if (!row || !row.question) return;
        uniquePush(conclusionItems, {
          text: row.question + (row.why ? "（" + row.why + "）" : ""),
          label: "待核实问题",
        });
      });
    } else if (digest && digest.takeawaysBy === "llm" && Array.isArray(digest.takeaways)) {
      digest.takeaways.forEach(function (line) {
        uniquePush(conclusionItems, { text: line, label: "AI 思辨精华" });
      });
    }
    if (conclusionItems.length) {
      groups.push({ key: "take", title: "第四幕 · AI 思辨精华", hint: "提炼后的核心结论与决策边界", items: conclusionItems, off: true });
    }

    // 2. 有实质内容的辩论交锋与你的追问（过滤掉过短碎句和无意义重复）
    var myItems = [];
    var sayItems = [];
    ((debate && debate.rounds) || []).forEach(function (round) {
      var utter = (round && round.utterance) || {};
      var body = String(utter.text || "").trim();
      if (body.length < 14) return;
      var speaker = personaName(debate, round.attacker);
      var persona = ((debate && debate.personas) || []).filter(function (p) { return p && p.personaId === round.attacker; })[0];
      var srcUrl = (utter.sourceCitation && utter.sourceCitation.url) || (persona && persona.source && persona.source.url) || "";
      if (round.attacker === "user" || round.byUser) {
        uniquePush(myItems, { text: body, label: "你的追问" });
      } else {
        var tag = speaker + (utter.tactic ? " · " + utter.tactic : "") + (utter.generatedBy === "excerpt" ? "（原帖摘录）" : "");
        uniquePush(sayItems, { text: body, label: tag, url: srcUrl });
      }
    });
    if (myItems.length) groups.push({ key: "mine", title: "你的追问", hint: "你主动提出的问题与条件", items: myItems, off: true });
    if (sayItems.length) groups.push({ key: "say", title: "深度交锋发言", hint: "勾选有启发的那几条，保存时会由 AI 提炼", items: sayItems, off: true });

    // 3. 各方核心观点（每人 1 条主观点 + 原帖链接，不堆砌杂乱的开头碎句）
    var stanceItems = [];
    ((debate && debate.personas) || []).forEach(function (persona) {
      if (!persona) return;
      var claim = persona.headline || persona.claim || persona.neverYield || persona.belief || "";
      uniquePush(stanceItems, {
        text: claim,
        label: (persona.name || persona.personaId) + (persona.camp ? " · " + persona.camp : ""),
        url: (persona.source && persona.source.url) || "",
      });
    });
    if (stanceItems.length) groups.push({ key: "stance", title: "各方核心立场", hint: "对应真实原帖", items: stanceItems, off: true });

    // 4. 逻辑谬误提醒（仅当本场确实判出时展示）
    var stampItems = [];
    ((debate && debate.rounds) || []).forEach(function (round) {
      ((round && round.stamps) || []).forEach(function (stamp) {
        if (!stamp || !stamp.evidenceText) return;
        uniquePush(stampItems, {
          text: "「" + stamp.evidenceText + "」→ " + (stamp.fallacy || "逻辑漏洞"),
          label: personaName(debate, round.attacker) + " · 逻辑提醒",
        });
      });
    });
    if (stampItems.length) {
      groups.push({ key: "stamp", title: "逻辑漏洞提醒", hint: "本场判出的谬误点", items: stampItems, off: true });
    }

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
    var tip = text(el("span", "dcp-tip"), state.pending ? "正在整理可勾选要点…" : "先勾出你想留下的几条，保存时 AI 会只基于选中内容提炼成卡");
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
    state.save = text(el("button", "dcp-btn is-primary"), "AI 总结并生成卡带");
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
    if (!state || state.saving) return;
    var picked = pickedItems();
    if (!picked.length) return;
    var api = window.ZhitanCardtape;
    if (!api || typeof api.save !== "function") {
      text(state.count, "卡带模块还没加载好，刷新页面再试");
      return;
    }
    var title = String(state.title.value || "").trim() || "辩驳记录";
    var axisClash = (state.debate && state.debate.stance && state.debate.stance.axis) || "";
    var currentPanel = state;
    state.saving = true;
    if (state.save) {
      state.save.disabled = true;
      state.save.textContent = "AI 提炼中…";
    }
    if (state.count) text(state.count, "正在只基于你勾选的 " + picked.length + " 项提炼卡带精华…");

    var req = (typeof gatewayPost === "function")
      ? gatewayPost("/api/debate/summarize-selection", {
        topicQuery: title,
        selected: picked,
        scenario: (state.debate && state.debate.scenario) || "",
      })
      : Promise.resolve({ ok: false });

    Promise.resolve(req).then(function (res) {
      if (state !== currentPanel) return;
      var ai = (res && res.ok && res.data && Array.isArray(res.data.summary) && res.data.summary.length)
        ? res.data : null;
      var summary = ai
        ? ai.summary.slice(0, 6).map(function (line) { return clip(line, 180); })
        : picked.slice(0, 6).map(function (item) { return clip(item.text, 160); });
      var clash = clip((ai && ai.clash) || axisClash, 60);
      var note = clip(
        (ai && ai.note) || ("基于你自选的 " + picked.length + " 项整理" + (ai && ai.generatedBy === "llm" ? " · AI 提炼" : "")),
        80,
      );
      api.save({
        id: cardId(title),
        title: clip(title, 40),
        tape: "debate",
        date: today(),
        clash: clash,
        note: note,
        summary: summary,
        entries: picked,
      });
      close();
      if (typeof api.open === "function") {
        try { api.open("debate"); } catch (e) { /* 打开失败不影响已保存 */ }
      }
    }, function () {
      if (state !== currentPanel) return;
      state.saving = false;
      if (state.save) {
        state.save.disabled = false;
        state.save.textContent = "AI 总结并生成卡带";
      }
      refreshCount();
    });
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
      ? gatewayPost("/api/debate/digest", {
        debate: debate,
        ownerSummary: activeOwnerSummary(debate),
      })
      : Promise.resolve({ ok: false });
    Promise.resolve(req).then(function (res) {
      if (state !== openedPanel) return;
      state.pending = false;
      if (res && res.ok && res.data) {
        state.digest = res.data;
        state.groups = buildGroups(debate, state.digest);
        state.picked = Object.assign(defaultPicked(state.groups, state.bulkPick), state.picked);
        renderGroups(state.root.querySelector(".dcp-body"));
        text(state.root.querySelector(".dcp-tip"), "先勾出你想留下的几条，保存时 AI 会只基于选中内容提炼成卡");
        refreshCount();
      } else {
        var tip = state.root && state.root.querySelector(".dcp-tip");
        if (tip) text(tip, "勾出你想留下的几条，保存时 AI 会只基于选中内容提炼成卡");
      }
    }, function () {
      if (state !== openedPanel) return;
      state.pending = false;
      var tip = state.root && state.root.querySelector(".dcp-tip");
      if (tip) text(tip, "勾出你想留下的几条，保存时 AI 会只基于选中内容提炼成卡");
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
      });
    },
  };
})();
