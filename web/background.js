var zhtanTabId = null;
var originalTabId = null;
var idsReady = false;
var pending = [];
var openingOriginal = false;
var openingZhtan = false;
var pendingOverwriteUrl = null;

function loadIds(done) {
  function finish() {
    idsReady = true;
    var queue = pending.slice();
    pending = [];
    queue.forEach(function (fn) { fn(); });
    if (typeof done === "function") done();
  }
  if (!chrome.storage || !chrome.storage.session) {
    finish();
    return;
  }
  chrome.storage.session.get(["zhtanTabId", "originalTabId"], function (data) {
    if (chrome.runtime.lastError) {
      finish();
      return;
    }
    if (data && data.zhtanTabId != null) zhtanTabId = data.zhtanTabId;
    if (data && data.originalTabId != null) originalTabId = data.originalTabId;
    finish();
  });
}

function whenReady(fn) {
  if (idsReady) fn();
  else pending.push(fn);
}

function saveIds() {
  if (!chrome.storage || !chrome.storage.session) return;
  chrome.storage.session.set({
    zhtanTabId: zhtanTabId,
    originalTabId: originalTabId
  });
}

function buildAppUrl(params) {
  var url = new URL(chrome.runtime.getURL("index.html"));
  Object.keys(params || {}).forEach(function (key) {
    if (params[key]) url.searchParams.set(key, params[key]);
  });
  return url.toString();
}

function safeHttpUrl(value) {
  try {
    var url = new URL(String(value || ""));
    if (url.protocol === "http:" || url.protocol === "https:") return url.href;
  } catch (err) {
    /* ignore */
  }
  return "";
}

function focusTab(tab, url) {
  var update = { active: true };
  if (url) update.url = url;
  chrome.tabs.update(tab.id, update);
  if (tab.windowId != null) chrome.windows.update(tab.windowId, { focused: true });
}

function queryZhtanTab(callback) {
  // 不依赖 tabs.query 的 url match pattern（chrome-extension:// 在各版本支持不一致），
  // 改成取全部标签页再按扩展前缀过滤。
  var base = chrome.runtime.getURL("");
  chrome.tabs.query({}, function (tabs) {
    if (chrome.runtime.lastError || !tabs || !tabs.length) {
      callback(null);
      return;
    }
    var match = null;
    for (var i = 0; i < tabs.length; i += 1) {
      var tab = tabs[i];
      if (!tab || !tab.url || tab.url.indexOf(base) !== 0) continue;
      if (tab.id === zhtanTabId) {
        match = tab;
        break;
      }
      if (!match) match = tab;
    }
    callback(match);
  });
}

function findZhtanTab(callback) {
  function fromQuery() {
    queryZhtanTab(function (tab) {
      zhtanTabId = tab ? tab.id : null;
      saveIds();
      callback(tab || null);
    });
  }
  if (zhtanTabId == null) {
    fromQuery();
    return;
  }
  chrome.tabs.get(zhtanTabId, function (tab) {
    if (chrome.runtime.lastError || !tab) {
      zhtanTabId = null;
      fromQuery();
      return;
    }
    callback(tab);
  });
}

function openZhtan(params, reuseOnly) {
  var target = buildAppUrl(params || {});
  // 连点/连续触发时，第一次还在创建标签页，这里直接忽略，避免开出一串
  if (openingZhtan) return;
  findZhtanTab(function (tab) {
    if (!tab) {
      openingZhtan = true;
      chrome.tabs.create({ url: target }, function (created) {
        openingZhtan = false;
        if (created && created.id) {
          zhtanTabId = created.id;
          saveIds();
        }
      });
      return;
    }
    zhtanTabId = tab.id;
    saveIds();
    if (reuseOnly) focusTab(tab);
    else focusTab(tab, target);
  });
}

function flushPendingOverwrite() {
  if (!pendingOverwriteUrl) return;
  var url = pendingOverwriteUrl;
  pendingOverwriteUrl = null;
  openOriginal(url, false);
}

function createOriginalTab(url) {
  openingOriginal = true;
  chrome.tabs.create({ url: url }, function (tab) {
    openingOriginal = false;
    if (tab && tab.id) {
      originalTabId = tab.id;
      saveIds();
    }
    flushPendingOverwrite();
  });
}

function openOriginal(url, keep) {
  var href = safeHttpUrl(url);
  if (!href) return;
  if (keep) {
    chrome.tabs.create({ url: href });
    return;
  }
  if (openingOriginal) {
    pendingOverwriteUrl = href;
    return;
  }
  if (originalTabId == null) {
    createOriginalTab(href);
    return;
  }
  chrome.tabs.get(originalTabId, function (tab) {
    if (chrome.runtime.lastError || !tab) {
      originalTabId = null;
      saveIds();
      createOriginalTab(href);
      return;
    }
    originalTabId = tab.id;
    saveIds();
    focusTab(tab, href);
  });
}

chrome.tabs.onRemoved.addListener(function (id) {
  var changed = false;
  if (id === zhtanTabId) {
    zhtanTabId = null;
    changed = true;
  }
  if (id === originalTabId) {
    originalTabId = null;
    changed = true;
  }
  if (changed) saveIds();
});

chrome.action.onClicked.addListener(function () {
  whenReady(function () {
    openZhtan({}, true);
  });
});

chrome.runtime.onMessage.addListener(function (message, _sender, sendResponse) {
  if (!message || !message.type) return;
  if (message.type === "zhtan-open") {
    whenReady(function () {
      openZhtan({
        from: "zhihu",
        view: message.view || "",
        q: message.query || "",
        url: message.url || "",
        title: message.title || ""
      });
    });
    sendResponse({ ok: true });
    return;
  }
  if (message.type === "zhtan-open-original") {
    whenReady(function () {
      openOriginal(message.url, !!message.keep);
    });
    sendResponse({ ok: true });
  }
});

loadIds();
