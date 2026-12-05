/* ==========================================================================
   AI 帖主卡 · 接入层
   AI 帖主只使用 /api/debate/author 返回的新卡片；不再把辩论数据里的旧 owner 卡片渲染到 author-slot。
   ========================================================================== */
(function () {
  "use strict";
  var SLOT_ID = "author-slot";
  var EMPTY_TEXT = "点开一篇回答，看山会把它拆成一个能对打的分身。";

  function el(tag, cls) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    return node;
  }

  function text(node, value) {
    node.textContent = value == null ? "" : String(value);
    return node;
  }

  function setControlText(node, value) {
    var inner = node && node.querySelector(":scope > .zhtan-magnet__inner");
    if (inner) inner.textContent = value == null ? "" : String(value);
    else text(node, value);
    return node;
  }

  function magnetize(node, light) {
    if (!node) return node;
    var inner = node.querySelector(":scope > .zhtan-magnet__inner");
    if (!inner) {
      inner = el("span", "zhtan-magnet__inner");
      while (node.firstChild) inner.appendChild(node.firstChild);
      node.appendChild(inner);
    }
    if (window.ZhtanCover && typeof window.ZhtanCover.bindMagnet === "function") {
      window.ZhtanCover.bindMagnet(node, inner, light
        ? { padding: 28, magnetStrength: 5.2, maxOffset: 3, scale: 1, tilt: 0 }
        : { padding: 44, magnetStrength: 3.8, maxOffset: 6, scale: 1.01, tilt: 0 });
    }
    return node;
  }

  function magnetizeDebateStart() {
    var debateSlot = document.getElementById("debate-slot");
    if (debateSlot && !debateSlot.dataset.ownerMotionObserver && window.MutationObserver) {
      debateSlot.dataset.ownerMotionObserver = "true";
      new MutationObserver(function () { magnetizeDebateStart(); }).observe(debateSlot, { childList: true, subtree: true });
    }
    var button = document.querySelector("#debate-slot .debate-start");
    if (!button || button.dataset.ownerMotionBound === "true") return;
    button.dataset.ownerMotionBound = "true";
    button.classList.add("owner-debate-motion");
    magnetize(button);
  }

  function slot() {
    return document.getElementById(SLOT_ID);
  }

  function chip() {
    var box = el("div", "owner-chip");
    for (var i = 0; i < 4; i += 1) {
      var top = el("i", "owner-pin");
      top.style.left = 6 + i * 10 + "px";
      top.style.top = "1px";
      var bottom = el("i", "owner-pin");
      bottom.style.left = 6 + i * 10 + "px";
      bottom.style.bottom = "1px";
      box.appendChild(top);
      box.appendChild(bottom);
    }
    box.appendChild(el("i", "owner-core"));
    return box;
  }

  function renderEmpty() {
    var box = slot();
    if (!box) return;
    box.classList.add("is-filled");
    box.replaceChildren();
    var p = text(el("p", "owner-empty"), EMPTY_TEXT);
    var wrap = el("div", "owner-root");
    wrap.appendChild(p);
    box.appendChild(wrap);
  }

  function renderLoading() {
    var box = slot();
    if (!box) return;
    box.classList.add("is-filled");
    box.replaceChildren();

    var root = el("div", "owner-root owner-loading");
    root.setAttribute("aria-busy", "true");
    var status = text(el("p", "owner-loading-status"),
      document.documentElement.getAttribute("data-theme") === "arcade"
        ? "正在读取帖主观点，请稍候。"
        : "正在整理帖主观点与原话，请稍等。" );
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    root.appendChild(status);

    function shape(parent, cls, width) {
      var node = el("span", "owner-loading-shape " + (cls || ""));
      node.setAttribute("aria-hidden", "true");
      if (width) node.style.width = width;
      parent.appendChild(node);
      return node;
    }
    function loadingSection(title, count, cls) {
      var block = section(title, "owner-block owner-loading-block " + (cls || ""));
      for (var i = 0; i < count; i += 1) {
        var line = el("p", "owner-item owner-loading-item");
        shape(line, "owner-loading-line", i % 2 ? "64%" : "91%");
        block.appendChild(line);
      }
      root.appendChild(block);
      return block;
    }

    var head = el("div", "owner-head owner-loading-head");
    head.appendChild(chip());
    var who = el("div", "owner-who");
    shape(who, "owner-loading-name", "48%");
    shape(who, "owner-loading-sub", "66%");
    head.appendChild(who);
    shape(head, "owner-loading-hex", "38px");
    root.appendChild(head);

    loadingSection("帖主的立场", 2, "owner-loading-stance");
    var quotes = section("帖主原话", "owner-block owner-loading-block owner-loading-quotes");
    for (var q = 0; q < 3; q += 1) {
      var quote = el("p", "owner-item owner-loading-item");
      shape(quote, "owner-loading-line", q === 1 ? "72%" : "94%");
      quotes.appendChild(quote);
    }
    root.appendChild(quotes);

    var meta = el("div", "owner-loading-meta");
    shape(meta, "owner-loading-line", "52%");
    root.appendChild(meta);

    var actions = el("div", "owner-actions owner-loading-actions");
    shape(actions, "owner-loading-action", "78px");
    shape(actions, "owner-loading-action", "96px");
    root.appendChild(actions);

    root.appendChild(text(el("h3", "owner-answer-title owner-chat-title"), "和这个答主对话"));
    var chat = el("div", "owner-chat owner-loading-chat");
    var log = el("div", "owner-chat-log");
    var authorBubble = el("p", "owner-bubble is-author owner-loading-bubble");
    shape(authorBubble, "owner-loading-line", "82%");
    var userBubble = el("p", "owner-bubble is-user owner-loading-bubble");
    shape(userBubble, "owner-loading-line", "56%");
    log.append(authorBubble, userBubble);
    chat.appendChild(log);
    var inputRow = el("div", "owner-chat-row");
    shape(inputRow, "owner-loading-input", "100%");
    shape(inputRow, "owner-loading-send", "42px");
    chat.appendChild(inputRow);
    root.appendChild(chat);

    box.appendChild(root);
  }

  function wrap(name, after) {
    var orig = window[name];
    if (typeof orig !== "function") return false;
    window[name] = function () {
      var out = orig.apply(this, arguments);
      try { after.apply(null, arguments); } catch (err) { /* 帖主卡失败不影响其它 */ }
      return out;
    };
    return true;
  }

  // 换帖 / 清空 → 回到空态，避免残留上一篇
  wrap("resetDebateSlot", function () { authorSeq++; currentAuthor = null; renderEmpty(); });

  // 首屏：还没有任何数据时先给空态
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", renderEmpty);
  } else {
    renderEmpty();
  }

  // ===== 综合回答：帖主真正的产出（整合各方 + 剔除谬误 + 看条件） =====
  function anchor(href, label, cls) {
    var a = el("a", cls || "");
    a.href = href;
    a.target = "_blank";
    a.rel = "noreferrer noopener";
    text(a, label);
    return a;
  }

  function block(title) {
    var box = el("div", "owner-block");
    box.appendChild(text(el("h3", "owner-block-title"), title));
    return box;
  }

  function item(textValue, tail) {
    var row = el("p", "owner-item");
    row.appendChild(text(el("span"), textValue));
    if (tail) row.appendChild(tail);
    return row;
  }

  // ===== 你的约束视角：一局只汇总一次，对话中一律不打标（用户拍板）=====
  // 严格口径下「直接冲突」几乎不触发，所以不逐句盖「不足以支撑」，
  // 只在结算时给一份：哪些论据落在他的约束上、哪些没覆盖、一句话总括。
  function constraintWords(constraints) {
    return constraints.slice(0, 2).map(function (row) {
      return "「" + String((row && row.text) || "").replace(/\s+/g, " ").trim() + "」";
    }).join("、");
  }

  function constraintRow(name, why, tone) {
    var line = el("p", tone === "miss" ? "owner-item owner-constraint-miss" : "owner-item");
    line.appendChild(text(el("b", "owner-item-name"), (name || "辩手") + " "));
    line.appendChild(text(el("span"), why));
    return line;
  }

  function appendConstraintReport(root) {
    var debate = null;
    try { debate = debateCtl && debateCtl.debate; } catch (e) { debate = null; }
    var constraints = (debate && Array.isArray(debate.constraints)) ? debate.constraints : [];
    if (!constraints.length || typeof gatewayPost !== "function") return;

    var box = el("div", "owner-block owner-constraint");
    box.appendChild(text(el("h3", "owner-block-title"), "你的约束视角"));
    box.appendChild(text(el("p", "owner-meta"),
      "问卷里你给的条件：" + constraintWords(constraints) + "。下面只看这些论据有没有落在你的条件上，不判谁赢。"));
    var status = text(el("p", "owner-meta"), "对照中…");
    box.appendChild(status);
    root.appendChild(box);

    Promise.resolve(gatewayPost("/api/debate/constraint-report", { debate: debate })).then(function (res) {
      if (status.parentNode) status.parentNode.removeChild(status);
      var data = (res && res.ok && res.data) ? res.data : null;
      if (!data || !data.ok) {
        box.appendChild(text(el("p", "owner-meta"), "这一局没能给出对照，不影响上面的结论。"));
        return;
      }
      var covered = data.covered || [];
      var missed = data.missed || [];
      if (covered.length) {
        var okBox = el("div", "owner-constraint-group");
        okBox.appendChild(text(el("p", "owner-meta"), "回应到了你的条件"));
        covered.forEach(function (row) { okBox.appendChild(constraintRow(row.who, "「" + row.why + "」")); });
        box.appendChild(okBox);
      }
      if (missed.length) {
        var missBox = el("div", "owner-constraint-group");
        missBox.appendChild(text(el("p", "owner-meta"), "没覆盖你的条件"));
        missed.forEach(function (row) { missBox.appendChild(constraintRow(row.who, "「" + row.why + "」", "miss")); });
        box.appendChild(missBox);
      }
      if (!covered.length && !missed.length && !data.note) {
        box.appendChild(text(el("p", "owner-meta"), "这场发言里没有哪条落在你的条件上。"));
        return;
      }
      if (data.note) box.appendChild(text(el("p", "owner-lead"), data.note));
    }).catch(function () {
      if (status.parentNode) status.parentNode.removeChild(status);
      box.appendChild(text(el("p", "owner-meta"), "这一局没能给出对照，不影响上面的结论。"));
    });
  }

  function renderAnswer(answer) {
    var box = slot();
    if (!box || !answer) return;
    box.classList.add("is-filled");
    box.replaceChildren();

    var root = el("div", "owner-root owner-answer");
    var stats = answer.stats || {};
    root.appendChild(text(el("h3", "owner-answer-title"),
      "帖主总结 · " + (stats.personas || (answer.kept || []).length) + " 位答主 · " + (answer.rounds || stats.rounds || 0) + " 轮"));

    if (answer.lead) root.appendChild(text(el("p", "owner-lead"), answer.lead));

    // 各方原话（每条都能跳回原帖）
    if ((answer.kept || []).length) {
      var keptBox = block("各方原话");
      answer.kept.forEach(function (row) {
        var line = el("p", "owner-item");
        line.appendChild(text(el("b", "owner-item-name"), row.name + " "));
        line.appendChild(text(el("span"), row.claim));
        var url = "";
        try { url = typeof safeHttpUrl === "function" ? safeHttpUrl(row.sourceUrl) : ""; } catch (e) { url = ""; }
        if (url) line.appendChild(anchor(url, " ↗", "owner-link"));
        keptBox.appendChild(line);
      });
      root.appendChild(keptBox);
    }

    // 剔除（讨论中被判为站不住的）
    if ((answer.dropped || []).length) {
      var dropBox = block("剔除 · 被判为逻辑谬误");
      answer.dropped.forEach(function (row) {
        var line = el("p", "owner-item owner-item-drop");
        line.appendChild(text(el("b", "owner-item-name"), row.name + " "));
        line.appendChild(text(el("span", "owner-strike"), row.claim));
        line.appendChild(text(el("i", "owner-why"), " " + row.fallacy));
        dropBox.appendChild(line);
      });
      root.appendChild(dropBox);
    }

    // 共同承认
    if ((answer.consensus || []).length) {
      var commonBox = block("共同承认");
      answer.consensus.forEach(function (row) {
        commonBox.appendChild(item(row.text));
      });
      root.appendChild(commonBox);
    }

    // 关注点不同
    if ((answer.differences || []).length) {
      var diffBox = block("关注点不同");
      answer.differences.forEach(function (row) {
        diffBox.appendChild(item(row.a.name + "：" + row.a.focus));
        diffBox.appendChild(item(row.b.name + "：" + row.b.focus));
      });
      root.appendChild(diffBox);
    }

    // 看条件
    if ((answer.conditions || []).length) {
      var condBox = block("看条件");
      answer.conditions.forEach(function (row) {
        var line = el("p", "owner-item");
        line.appendChild(text(el("b", "owner-item-name"), "当 " + row.when + " "));
        line.appendChild(text(el("span"), row.then || "（原话没给结论）"));
        condBox.appendChild(line);
      });
      root.appendChild(condBox);
    }

    root.appendChild(text(el("p", "owner-meta"),
      "共留下 " + (stats.kept || 0) + " 条可核对主张，剔除 " + (stats.dropped || 0) + " 条；以上都来自原帖原话，谁对谁错仍需你自己判断。"));

    appendConstraintReport(root);
    box.appendChild(root);
    box.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  // 弹层底部挂一个「生成帖主总结」按钮（附加，不改队友的按钮）
  function ensureAnswerButton() {
    var modal = document.getElementById("debate-modal");
    if (!modal) return;
    var ctl = modal.querySelector(".dm-ctl");
    if (!ctl || ctl.querySelector(".owner-answer-btn")) return;
    var btn = text(el("button", "owner-answer-btn"), "生成帖主总结");
    btn.type = "button";
    btn.addEventListener("click", function () {
      var debate = null;
      try { debate = debateCtl && debateCtl.debate; } catch (e) { debate = null; }
      if (!debate) {
        btn.textContent = "还没有辩驳数据";
        return;
      }
      btn.disabled = true;
      btn.textContent = "整理中";
      var req = (typeof gatewayPost === "function")
        ? gatewayPost("/api/debate/owner", { debate: debate })
        : Promise.resolve({ ok: false });
      Promise.resolve(req).then(function (res) {
        btn.disabled = false;
        btn.textContent = "生成帖主总结";
        if (!res || !res.ok) {
          btn.textContent = (res && res.code === "client_timeout") ? "超时，重试" : "生成失败";
          return;
        }
        renderAnswer(res.data);
        try { if (typeof closeDebateModal === "function") closeDebateModal(); } catch (e) {}
      });
    });
    ctl.appendChild(btn);
  }

  wrap("openDebateModal", function () { ensureAnswerButton(); });
  wrap("renderDebatePersonas", function () { ensureAnswerButton(); });
  // ===== 作者人格卡 + 可对话角色（按新规格：全文 + 同作者其他回答摘要）=====
  var authorSeq = 0;
  var currentAuthor = null;

  function listPosts() {
    try { return Array.isArray(state.posts) ? state.posts : []; } catch (e) { return []; }
  }

  function postPayload(post) {
    if (!post) return null;
    var contentId = String(post.contentId || "").trim();
    if (!contentId) return null;
    return {
      contentId: contentId,
      title: post.title || "",
      summary: post.summary || "",
      url: post.url || "",
      authorName: post.authorName || "",
      authorAvatar: post.authorAvatar || "",
      voteUpCount: Number(post.voteUpCount) || 0,
      commentCount: Number(post.commentCount) || 0,
    };
  }

  function siblingsOf(post) {
    var name = String((post && post.authorName) || "").trim();
    if (!name) return [];
    var id = String((post && post.contentId) || "");
    return listPosts().filter(function (item) {
      return item && String(item.authorName || "").trim() === name && String(item.contentId) !== id;
    });
  }

  function section(title, cls) {
    var box = el("div", cls || "owner-block");
    box.appendChild(text(el("h3", "owner-block-title"), title));
    return box;
  }

  function renderAuthor(persona) {
    var box = slot();
    if (!box || !persona) return;
    currentAuthor = persona;
    box.classList.add("is-filled");
    box.replaceChildren();

    var root = el("div", "owner-root");
    var head = el("div", "owner-head");
    head.appendChild(chip());
    var who = el("div", "owner-who");
    who.appendChild(text(el("strong", "owner-name"), persona.identity.name));
    who.appendChild(text(el("span", "owner-sub"),
      "本次检索到 " + persona.identity.answerCount + " 篇 · 正文 " + persona.knowledge.textLength + " 字"));
    head.appendChild(who);
    head.appendChild(text(el("span", "owner-hex"), "#9C31FF"));
    root.appendChild(head);

    var reading = null;
    function openReading(order) {
      if (!reading) {
        reading = buildReading(persona);
        root.insertBefore(reading, actionsRow || null);
      }
      reading.hidden = false;
      var mark = reading.querySelector('[data-order="' + order + '"]');
      if (mark && mark.scrollIntoView) mark.scrollIntoView({ behavior: "smooth", block: "center" });
      if (reading.scrollIntoView) reading.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
    var actionsRow = null;

    // 明确立场：一句主张 + 态度标签（用户要求：帖主要有自己的立场，不是摘要机）
    var stanceClaim = persona.stance && persona.stance.claim ? String(persona.stance.claim) : "";
    if (stanceClaim) {
      var stanceBox = section("帖主的立场");
      var stanceLine = el("p", "owner-item");
      var tag = text(el("b", "owner-item-name"),
        persona.stance.attitude && persona.stance.attitude !== "看情况" ? persona.stance.attitude + " · " : "");
      stanceLine.appendChild(tag);
      stanceLine.appendChild(text(el("span"), stanceClaim));
      stanceBox.appendChild(stanceLine);
      root.appendChild(stanceBox);
    }

    if (persona.knowledge.quotes.length) {
      var quoteBox = section("帖主原话 · 点「原文」定位");
      persona.knowledge.quotes.forEach(function (row) {
        var line = el("p", "owner-item");
        line.appendChild(text(el("b", "owner-item-name"), "#" + (row.order || 0) + " "));
        line.appendChild(text(el("span"), row.text));
        var jump = text(el("button", "owner-jump"), "原文");
        jump.type = "button";
        jump.addEventListener("click", function () { openReading(row.order || 0); });
        line.appendChild(jump);
        quoteBox.appendChild(line);
      });
      root.appendChild(quoteBox);
    }

    if (persona.knowledge.others.length) {
      var otherBox = section("同一作者的其他回答");
      persona.knowledge.others.forEach(function (row) { otherBox.appendChild(item(row.title + "：" + row.line)); });
      root.appendChild(otherBox);
    } else {
      root.appendChild(text(el("p", "owner-meta"), "本次检索未出现该作者其他回答，人格卡只基于这一篇正文。"));
    }

    if (persona.stance.stable.length) {
      var stableBox = section("反复出现的态度");
      persona.stance.stable.forEach(function (phrase) { stableBox.appendChild(item("「" + phrase + "」")); });
      root.appendChild(stableBox);
    }

    var actions = el("div", "owner-actions");
    actionsRow = actions;
    var url = "";
    try { url = typeof safeHttpUrl === "function" ? safeHttpUrl(persona.source.url) : ""; } catch (e) { url = ""; }
    if (url) {
      var open = el("a", "owner-btn is-ghost");
      open.href = url; open.target = "_blank"; open.rel = "noreferrer noopener";
      text(open, "打开原帖");
      magnetize(open);
      actions.appendChild(open);
    }
    var collect = text(el("button", "owner-btn is-ghost"), "收藏这段对话");
    collect.type = "button";
    collect.title = "选择要保存到 AI 帖主卡带的对话片段";
    collect.addEventListener("click", function () {
      var api = window.ZhitanTapes;
      if (!api || typeof api.openAuthor !== "function") {
        setControlText(collect, "卡带未就绪");
        setTimeout(function () { setControlText(collect, "收藏这段对话"); }, 1600);
        return;
      }
      api.openAuthor(history);
    });
    magnetize(collect);
    actions.appendChild(collect);
    root.appendChild(actions);

    var chatTitle = text(el("h3", "owner-answer-title owner-chat-title"), "和这个答主对话");
    magnetize(chatTitle, true);
    root.appendChild(chatTitle);
    var chat = el("div", "owner-chat");
    var log = el("div", "owner-chat-log");
    var input = el("input", "owner-chat-input");
    input.type = "text";
    input.placeholder = "问它一个问题，或质疑它的观点";
    var send = text(el("button", "owner-btn"), "发送");
    send.type = "button";
    magnetize(send);
    var row = el("div", "owner-chat-row");
    row.append(input, send);
    chat.append(log, row);
    root.appendChild(chat);

    var history = [];
    function pushBubble(role, content, warn) {
      var bubble = el("p", "owner-bubble " + (role === "user" ? "is-user" : "is-author"));
      text(bubble, content);
      if (warn) {
        var warning = typeof warn === "string" ? warn : "这句引文在当前回答里找不到，谨慎看";
        var tip = text(el("i", "owner-bubble-warn"), "（" + warning + "）");
        bubble.appendChild(tip);
      }
      log.appendChild(bubble);
      log.scrollTop = log.scrollHeight;
    }

    function ask() {
      var question = String(input.value || "").trim();
      if (!question) return;
      if (!currentAuthor || send.disabled) return;
      input.value = "";
      pushBubble("user", question);
      history.push({ role: "user", text: question });
      send.disabled = true;
      setControlText(send, "…");
      var req = (typeof gatewayPost === "function")
        ? gatewayPost("/api/debate/author/chat", {
          persona: currentAuthor, question: question, history: history.slice(-7),
          // 这位读者填过的问卷摘要：帖主回答要针对他的条件，而不是泛泛而谈
          userProfile: window.__zhitanUserProfile || "",
        })
        : Promise.resolve({ ok: false });
      Promise.resolve(req).then(function (res) {
        if (currentAuthor !== persona) return;
        send.disabled = false;
        setControlText(send, "发送");
        if (!res || !res.ok) {
          pushBubble("author", res && res.code === "client_timeout" ? "（超时，再问一次）" : "（这个角色暂时答不上话）", false);
          return;
        }
        var data = res.data || {};
        var warnings = [];
        if (data.grounded === false) warnings.push("引文无法在当前回答中核实");
        if (Array.isArray(data.unverifiedNumbers) && data.unverifiedNumbers.length) warnings.push("有数字无法在当前材料中核实");
        if (Array.isArray(data.consistencyWarnings) && data.consistencyWarnings.length) warnings.push("数字可能与前面说法不一致");
        if (Array.isArray(data.shapeIssues) && data.shapeIssues.length) warnings.push("回复格式仍不符合简短聊天要求");
        pushBubble("author", data.reply || "", warnings.join("；"));
        history.push({ role: "author", text: data.reply || "" });
        if (window.ZhitanTapes) window.ZhitanTapes.author(history);
      });
    }

    send.addEventListener("click", ask);
    input.addEventListener("keydown", function (event) {
      if (event.key === "Enter") { event.preventDefault(); ask(); }
    });

    box.appendChild(root);
    magnetizeDebateStart();
  }

  function loadAuthor(post) {
    var payload = postPayload(post);
    if (!payload) { renderEmpty(); return; }
    var seq = ++authorSeq;
    renderLoading();
    var req = (typeof gatewayPost === "function")
      ? gatewayPost("/api/debate/author", { post: payload, siblings: siblingsOf(payload) })
      : Promise.resolve({ ok: false });
    Promise.resolve(req).then(function (res) {
      if (seq !== authorSeq) return; // 换帖了，丢弃
      if (!res || !res.ok || !res.data) { renderEmpty(); return; }
      renderAuthor(res.data);
    });
  }

  // 点进某一篇 → 直接生成作者人格卡（0 次模型调用，~2ms）
  wrap("openWorkbench", function (post) { loadAuthor(post); });
  // 原文面板：整篇正文 + 按位置高亮引用，点引用滚到那一句（"出处"就在这里）
  function buildReading(persona) {
    var box = el("div", "owner-reading");
    box.hidden = true;
    var head = el("div", "owner-reading-head");
    head.appendChild(text(el("span", "owner-reading-title"), "原文 · " + (persona.knowledge.textLength || 0) + " 字"));
    var close = text(el("button", "owner-jump"), "收起");
    close.type = "button";
    close.addEventListener("click", function () { box.hidden = true; });
    head.appendChild(close);
    box.appendChild(head);

    var body = el("p", "owner-reading-text");
    var raw = String(persona.knowledge.fullText || "");
    var quotes = (persona.knowledge.quotes || []).slice().sort(function (a, b) { return (a.at || 0) - (b.at || 0); });
    var cursor = 0;
    quotes.forEach(function (quote) {
      var at = Number(quote.at);
      if (!Number.isFinite(at) || at < cursor || at >= raw.length) return;
      body.appendChild(document.createTextNode(raw.slice(cursor, at)));
      var mark = text(el("mark", "owner-mark"), raw.slice(at, at + String(quote.text).length));
      mark.dataset.order = String(quote.order || 0);
      mark.title = "引用 #" + (quote.order || 0);
      body.appendChild(mark);
      cursor = at + String(quote.text).length;
    });
    body.appendChild(document.createTextNode(raw.slice(cursor)));
    box.appendChild(body);
    return box;
  }

  window.OwnerCard = { renderEmpty: renderEmpty, renderAnswer: renderAnswer, renderAuthor: renderAuthor, loadAuthor: loadAuthor };
})();
