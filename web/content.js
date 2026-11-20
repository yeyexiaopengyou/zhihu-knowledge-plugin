(function () {
  var HOST_ID = "zhtan-entry-host";
  var lastHref = "";
  var shadowRoot = null;
  var hiddenForSession = false;
  var staleContext = false;

  function runtimeAlive() {
    try {
      return Boolean(chrome.runtime && chrome.runtime.id);
    } catch (err) {
      return false;
    }
  }

  function extensionUrl(path) {
    if (!runtimeAlive()) return "";
    try {
      return chrome.runtime.getURL(path);
    } catch (err) {
      return "";
    }
  }

  function markStale() {
    staleContext = true;
    setError("扩展已更新，请刷新这个知乎页面后再进入。");
    if (!shadowRoot) return;
    var btn = shadowRoot.querySelector(".btn");
    if (btn) btn.disabled = true;
  }

  function cleanTitle(raw) {
    return String(raw || "")
      .replace(/\s+/g, " ")
      .replace(/\s*[-–—|｜]\s*知乎专栏?\s*$/, "")
      .replace(/\s*[-–—|｜]\s*Zhihu.*$/i, "")
      .trim();
  }

  function pageTitle() {
    var og = document.querySelector('meta[property="og:title"]');
    if (og && og.getAttribute("content")) return cleanTitle(og.getAttribute("content"));
    var h1 = document.querySelector("h1");
    if (h1 && cleanTitle(h1.textContent)) return cleanTitle(h1.textContent);
    return cleanTitle(document.title || "");
  }

  function searchQuery() {
    var input = document.querySelector('input[name="q"], input[type="search"], input[placeholder*="搜索"]');
    if (input && input.value && input.value.trim()) return input.value.trim();
    try {
      var q = new URL(location.href).searchParams.get("q");
      if (q && q.trim()) return q.trim();
    } catch (err) {}
    return "";
  }

  function readContext() {
    var host = location.hostname;
    var path = location.pathname || "";
    if (host === "zhuanlan.zhihu.com" || /\/p\/\d+/.test(path)) {
      var article = path.match(/\/p\/(\d+)/);
      var articleUrl = article
        ? (host === "zhuanlan.zhihu.com"
          ? "https://zhuanlan.zhihu.com/p/" + article[1]
          : "https://www.zhihu.com/p/" + article[1])
        : location.href.split("?")[0];
      var title = pageTitle();
      return { kind: "article", view: "workbench", query: title, url: articleUrl, title: title };
    }
    var answer = path.match(/\/question\/(\d+)\/answer\/(\d+)/);
    if (answer) {
      var titleA = pageTitle();
      return {
        kind: "answer",
        view: "workbench",
        query: titleA,
        url: "https://www.zhihu.com/question/" + answer[1] + "/answer/" + answer[2],
        title: titleA
      };
    }
    var question = path.match(/\/question\/(\d+)/);
    if (question) {
      var titleQ = pageTitle();
      return {
        kind: "question",
        view: "results",
        query: titleQ,
        url: "https://www.zhihu.com/question/" + question[1],
        title: titleQ
      };
    }
    if (path === "/search" || path.indexOf("/search/") === 0) {
      var q = searchQuery();
      return { kind: "search", view: "results", query: q, url: location.href, title: q };
    }
    return { kind: "other", view: "", query: "", url: "", title: "" };
  }

  function copyFor(ctx) {
    if (ctx.kind === "search") {
      return {
        label: "用知探筛选这批结果",
        sub: "先填写问卷，再看匹配的知乎帖子",
        disabled: !ctx.query,
        hint: ctx.query ? "" : "先在知乎完成搜索"
      };
    }
    if (ctx.kind === "question") {
      return {
        label: "用知探筛选",
        sub: "用这个问题生成筛选问卷",
        disabled: !ctx.query,
        hint: ctx.query ? "" : "正在读取问题标题"
      };
    }
    return {
      label: "用知探打开这篇",
      sub: "填写问卷后进入这篇的工作台",
      disabled: !ctx.url && !ctx.title,
      hint: ""
    };
  }

  function ensureHost() {
    var host = document.getElementById(HOST_ID);
    if (host && shadowRoot) return host;
    if (host) host.remove();
    host = document.createElement("div");
    host.id = HOST_ID;
    host.setAttribute("data-zhtan", "entry");
    host.style.all = "initial";
    host.style.position = "fixed";
    host.style.right = "24px";
    host.style.bottom = "88px";
    host.style.zIndex = "2147483646";
    host.style.width = "auto";
    host.style.height = "auto";
    document.documentElement.appendChild(host);
    shadowRoot = host.attachShadow({ mode: "open" });
    var style = document.createElement("style");
    style.textContent = [
      ":host { all: initial; }",
      "* { box-sizing: border-box; }",
      ".wrap { font-family: 'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif; color: #f7f4ef; }",
      ".card { width: 248px; padding: 12px 12px 12px 10px; background: #1c373a; color: #f7f4ef; border-radius: 16px; box-shadow: 0 10px 30px rgba(15, 23, 28, 0.28); display: flex; gap: 10px; align-items: flex-start; }",
      ".logo { width: 36px; height: 36px; border-radius: 10px; flex: none; display: block; }",
      ".copy { min-width: 0; flex: 1; }",
      ".btn { appearance: none; border: 0; background: #f7f4ef; color: #1c373a; font: inherit; font-weight: 700; font-size: 13px; line-height: 1.3; padding: 8px 10px; border-radius: 10px; width: 100%; text-align: left; cursor: pointer; }",
      ".btn:hover { filter: brightness(0.98); }",
      ".btn:disabled { cursor: default; opacity: 0.62; }",
      ".sub { margin: 6px 2px 0; font-size: 11px; line-height: 1.45; color: rgba(247, 244, 239, 0.82); }",
      ".err { margin: 6px 2px 0; font-size: 11px; line-height: 1.45; color: #f3d2a8; display: none; }",
      ".err.show { display: block; }"
    ].join("\n");
    shadowRoot.appendChild(style);
    var wrap = document.createElement("div");
    wrap.className = "wrap";
    wrap.innerHTML = [
      '<div class="card">',
      '  <img class="logo" alt="知探" width="36" height="36">',
      '  <div class="copy">',
      '    <button type="button" class="btn"></button>',
      '    <p class="sub"></p>',
      '    <p class="err"></p>',
      "  </div>",
      "</div>"
    ].join("");
    shadowRoot.appendChild(wrap);
    var logo = shadowRoot.querySelector(".logo");
    var icon = extensionUrl("icons/icon48.png");
    if (icon) logo.src = icon;
    shadowRoot.querySelector(".btn").addEventListener("click", onClick);
    return host;
  }

  function setError(text) {
    if (!shadowRoot) return;
    var err = shadowRoot.querySelector(".err");
    if (!err) return;
    err.textContent = text || "";
    err.classList.toggle("show", Boolean(text));
  }

  function render() {
    if (hiddenForSession) {
      var stale = document.getElementById(HOST_ID);
      if (stale) stale.remove();
      shadowRoot = null;
      return;
    }
    if (!runtimeAlive()) {
      if (shadowRoot) markStale();
      return;
    }
    var ctx = readContext();
    if (ctx.kind === "other") {
      var host = document.getElementById(HOST_ID);
      if (host) host.remove();
      shadowRoot = null;
      return;
    }
    ensureHost();
    var ui = copyFor(ctx);
    var btn = shadowRoot.querySelector(".btn");
    var sub = shadowRoot.querySelector(".sub");
    btn.textContent = ui.label;
    btn.disabled = ui.disabled;
    sub.textContent = ui.hint || ui.sub;
    setError("");
  }

  function onClick() {
    var ctx = readContext();
    var ui = copyFor(ctx);
    if (ui.disabled) return;
    setError("");
    if (!runtimeAlive()) {
      markStale();
      return;
    }
    try {
      chrome.runtime.sendMessage(
        {
          type: "zhtan-open",
          view: ctx.view,
          query: ctx.query || "",
          url: ctx.url || "",
          title: ctx.title || ctx.query || ""
        },
        function () {
          try {
            if (chrome.runtime && chrome.runtime.lastError) {
              if (!runtimeAlive()) markStale();
              else setError("入口暂时不可用，请到扩展页刷新知探后再试。");
            }
          } catch (err) {
            markStale();
          }
        }
      );
    } catch (err) {
      markStale();
    }
  }

  function tick() {
    if (staleContext || !runtimeAlive()) {
      if (!staleContext) markStale();
      return;
    }
    if (location.href !== lastHref) {
      lastHref = location.href;
      render();
      return;
    }
    if ((readContext().kind !== "other") && !document.getElementById(HOST_ID) && !hiddenForSession) {
      render();
    }
  }

  lastHref = location.href;
  render();
  setInterval(tick, 600);
})();
