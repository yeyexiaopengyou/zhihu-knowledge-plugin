var zhtanTabId = null;

function buildAppUrl(params) {
  var url = new URL(chrome.runtime.getURL("index.html"));
  Object.keys(params).forEach(function (key) {
    if (params[key]) url.searchParams.set(key, params[key]);
  });
  return url.toString();
}

function openZhtan(params) {
  var target = buildAppUrl(params);
  function create() {
    chrome.tabs.create({ url: target }, function (tab) {
      if (tab && tab.id) zhtanTabId = tab.id;
    });
  }
  if (zhtanTabId == null) {
    create();
    return;
  }
  chrome.tabs.get(zhtanTabId, function (tab) {
    if (chrome.runtime.lastError || !tab) {
      zhtanTabId = null;
      create();
      return;
    }
    chrome.tabs.update(zhtanTabId, { url: target, active: true });
    if (tab.windowId != null) chrome.windows.update(tab.windowId, { focused: true });
  });
}

chrome.action.onClicked.addListener(function () {
  chrome.tabs.create({ url: chrome.runtime.getURL("index.html") });
});

chrome.runtime.onMessage.addListener(function (message, _sender, sendResponse) {
  if (!message || message.type !== "zhtan-open") return;
  openZhtan({
    from: "zhihu",
    view: message.view || "",
    q: message.query || "",
    url: message.url || "",
    title: message.title || ""
  });
  sendResponse({ ok: true });
});
