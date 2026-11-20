(function () {
  var key = "zhihu-knowledge-display-mode";
  var mode = localStorage.getItem(key);
  if (mode !== "arcade" && mode !== "warm") mode = "warm";
  var params = new URLSearchParams(location.search);
  var view = params.get("view") || "";
  var direct = view === "results" || view === "workbench" || Boolean(params.get("q"));
  document.documentElement.setAttribute("data-theme", direct ? mode : "warm");
  document.documentElement.setAttribute("data-surface", direct ? "app" : "zhihu");
  var incoming = params.get("from") === "zhihu" || direct;
  try {
    if (incoming) {
      document.documentElement.setAttribute("data-cover", "pending");
      document.documentElement.classList.add("zhtan-cover-open");
      var style = document.createElement("style");
      style.textContent = "html[data-cover=pending],html[data-cover=pending] body{background:#000!important}html[data-cover=pending] body>:not(.zhtan-cover-layer){opacity:0!important}";
      document.documentElement.appendChild(style);
    }
  } catch (err) {}
})();
