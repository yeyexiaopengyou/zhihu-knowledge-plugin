(function () {
  var key = "zhihu-knowledge-display-mode";
  var mode = localStorage.getItem(key);
  if (mode !== "arcade" && mode !== "warm" && mode !== "dark") mode = "warm";
  var params = new URLSearchParams(location.search);
  var view = params.get("view") || "";
  // 账户页也属于 app 表面，要直接带上已保存的主题，否则深色下会先闪一帧暖色。
  // 但它不是「从知乎进来」的入口，不该触发封皮，所以封面判定单独算。
  var appView = view === "results" || view === "workbench" || view === "account" || Boolean(params.get("q"));
  document.documentElement.setAttribute("data-theme", appView ? mode : "warm");
  document.documentElement.setAttribute("data-surface", appView ? "app" : "zhihu");
  var incoming = params.get("from") === "zhihu" || (appView && view !== "account");
  // Must match web/cover.js STORAGE_KEY. If already seen, skip the black pending
  // layer so the cover art and animation are not loaded again.
  var coverSeen = false;
  try {
    coverSeen = Boolean(localStorage.getItem("zhtan-cover-seen-v2"));
  } catch (err) {}
  try {
    if (incoming && !coverSeen) {
      document.documentElement.setAttribute("data-cover", "pending");
      document.documentElement.classList.add("zhtan-cover-open");
      var style = document.createElement("style");
      style.textContent = "html[data-cover=pending],html[data-cover=pending] body{background:#000!important}html[data-cover=pending] body>:not(.zhtan-cover-layer){opacity:0!important}";
      document.documentElement.appendChild(style);
    }
  } catch (err) {}
})();
