(function () {
  var key = "zhihu-knowledge-display-mode";
  var mode = localStorage.getItem(key);
  if (mode !== "arcade" && mode !== "warm") mode = "warm";
  var params = new URLSearchParams(location.search);
  var view = params.get("view") || "";
  var direct = view === "results" || view === "workbench" || Boolean(params.get("q"));
  document.documentElement.setAttribute("data-theme", direct ? mode : "warm");
  document.documentElement.setAttribute("data-surface", direct ? "app" : "zhihu");
})();
