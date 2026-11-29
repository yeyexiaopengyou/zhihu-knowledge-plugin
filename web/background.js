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

var HK_WEATHER_URL = "https://api.open-meteo.com/v1/forecast?latitude=22.3373&longitude=114.1747&current=temperature_2m,apparent_temperature,weather_code,precipitation,is_day,relative_humidity_2m&hourly=uv_index&timezone=Asia%2FHong_Kong&forecast_days=1";
var HK_WEATHER_CACHE_KEY = "zhtanHkWeather";
var HK_WEATHER_TTL_MS = 45 * 60 * 1000;
var hkWeatherMem = null;

function pickHourlyUv(hourly, timeIso) {
  if (!hourly || !hourly.time || !hourly.uv_index) return null;
  var stamp = String(timeIso || "").slice(0, 13);
  var i = -1;
  var j;
  for (j = 0; j < hourly.time.length; j += 1) {
    if (String(hourly.time[j]).slice(0, 13) === stamp) {
      i = j;
      break;
    }
  }
  if (i < 0) return null;
  var uv = Number(hourly.uv_index[i]);
  return isFinite(uv) ? uv : null;
}

function parseHkWeather(data, prev) {
  if (!data || !data.current) return null;
  var cur = data.current;
  var temp = Number(cur.temperature_2m);
  var apparent = Number(cur.apparent_temperature);
  var code = Number(cur.weather_code);
  var precip = Number(cur.precipitation);
  if (!isFinite(temp) || !isFinite(code)) return null;
  var uv = pickHourlyUv(data.hourly, cur.time);
  return {
    fetchedAt: Date.now(),
    place: "香港",
    temp: temp,
    apparent: isFinite(apparent) ? apparent : temp,
    code: code,
    precip: isFinite(precip) ? precip : 0,
    uv: uv,
    isDay: cur.is_day === 1,
    observedAt: cur.time || "",
    prevTemp: prev && isFinite(Number(prev.temp)) ? Number(prev.temp) : null,
    prevFetchedAt: prev && prev.fetchedAt ? prev.fetchedAt : null
  };
}

function readWeatherCache(done) {
  if (hkWeatherMem && (Date.now() - hkWeatherMem.fetchedAt) < HK_WEATHER_TTL_MS) {
    done(hkWeatherMem);
    return;
  }
  if (!chrome.storage || !chrome.storage.local) {
    done(hkWeatherMem);
    return;
  }
  chrome.storage.local.get([HK_WEATHER_CACHE_KEY], function (data) {
    if (chrome.runtime.lastError) {
      done(hkWeatherMem);
      return;
    }
    var cached = data && data[HK_WEATHER_CACHE_KEY];
    if (cached && cached.fetchedAt && (Date.now() - cached.fetchedAt) < HK_WEATHER_TTL_MS && isFinite(Number(cached.temp))) {
      hkWeatherMem = cached;
      done(cached);
      return;
    }
    done(cached || hkWeatherMem || null);
  });
}

function saveWeatherCache(parsed) {
  hkWeatherMem = parsed;
  if (!chrome.storage || !chrome.storage.local) return;
  var obj = {};
  obj[HK_WEATHER_CACHE_KEY] = parsed;
  chrome.storage.local.set(obj);
}

function fetchHkWeather(done) {
  readWeatherCache(function (cached) {
    if (cached && cached.fetchedAt && (Date.now() - cached.fetchedAt) < HK_WEATHER_TTL_MS && isFinite(Number(cached.temp))) {
      done({ ok: true, weather: cached });
      return;
    }
    fetch(HK_WEATHER_URL)
      .then(function (res) {
        if (!res || !res.ok) throw new Error("weather http");
        return res.json();
      })
      .then(function (data) {
        var parsed = parseHkWeather(data, cached);
        if (!parsed) throw new Error("weather parse");
        saveWeatherCache(parsed);
        done({ ok: true, weather: parsed });
      })
      .catch(function () {
        done({ ok: false });
      });
  });
}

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
    return;
  }
  if (message.type === "zhtan-hk-weather") {
    fetchHkWeather(function (result) {
      sendResponse(result || { ok: false });
    });
    return true;
  }
});

loadIds();
