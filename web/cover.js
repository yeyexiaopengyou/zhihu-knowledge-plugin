(function () {
  "use strict";

  var STORAGE_KEY = "zhtan-cover-seen-v2";
  var DEFAULT_COVER = "./cover/lanterns.jpg";

  var clamp = function (v, a, b) {
    return v < a ? a : v > b ? b : v;
  };

  var smoothstep = function (edge0, edge1, x) {
    var t = clamp((x - edge0) / (edge1 - edge0 || 1e-6), 0, 1);
    return t * t * (3 - 2 * t);
  };

  var wait = function (ms) {
    return new Promise(function (resolve) {
      setTimeout(resolve, ms);
    });
  };

  var reduceMotion = function () {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  };

  var magnetRegistry = new Set();
  var magnetField = { pointer: null, owner: null };
  var magnetDetach = null;
  var boundWrappers = new WeakSet();

  var magnetReach = function (rect, pointer) {
    var dx = pointer.x - (rect.left + rect.width / 2);
    var dy = pointer.y - (rect.top + rect.height / 2);
    var outside = Math.hypot(
      Math.max(0, Math.abs(dx) - rect.width / 2),
      Math.max(0, Math.abs(dy) - rect.height / 2)
    );
    return { dx: dx, dy: dy, outside: outside };
  };

  var magnetArbitrate = function () {
    var winner = null;
    var nearest = Infinity;
    var closest = Infinity;
    magnetRegistry.forEach(function (entry) {
      var s = entry.settings.current;
      var near = null;
      if (magnetField.pointer && !s.disabled && !entry.reduce) {
        near = magnetReach(entry.wrapper.getBoundingClientRect(), magnetField.pointer);
        if (near.outside > s.padding) near = null;
      }
      if (!s.exclusive) {
        if (near || entry.active) entry.wake();
        return;
      }
      if (!near) return;
      var center = Math.hypot(near.dx, near.dy);
      if (near.outside < nearest || (near.outside === nearest && center < closest)) {
        winner = entry;
        nearest = near.outside;
        closest = center;
      }
    });
    var previous = magnetField.owner;
    magnetField.owner = winner;
    if (previous && previous !== winner) previous.wake();
    if (winner) winner.wake();
  };

  var magnetAttach = function () {
    var onPointerMove = function (event) {
      if (event.pointerType === "touch") return;
      magnetField.pointer = { x: event.clientX, y: event.clientY };
      magnetArbitrate();
    };
    var onLeave = function () {
      magnetField.pointer = null;
      magnetArbitrate();
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("scroll", magnetArbitrate, { passive: true, capture: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    window.addEventListener("blur", onLeave);
    return function () {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("scroll", magnetArbitrate, { capture: true });
      document.documentElement.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("blur", onLeave);
    };
  };

  var bindMagnet = function (wrapper, inner, options) {
    if (!wrapper || !inner) return null;
    if (boundWrappers.has(wrapper)) return wrapper._zhtanMagnet || null;
    options = options || {};
    var settings = {
      padding: options.padding != null ? options.padding : 100,
      disabled: false,
      strength: options.magnetStrength != null ? options.magnetStrength : 2.6,
      maxOffset: options.maxOffset,
      exclusive: options.exclusive !== false,
      axis: options.axis || "both",
      tilt: options.tilt || 0,
      scale: options.scale != null ? options.scale : 1,
      stiffness: 170,
      damping: 16,
      mass: 1
    };
    var settingsRef = { current: settings };
    var reduce = reduceMotion();
    var current = { x: 0, y: 0, tiltX: 0, tiltY: 0, scale: 1 };
    var velocity = { x: 0, y: 0, tiltX: 0, tiltY: 0, scale: 0 };
    var active = false;
    var raf = 0;
    var last = 0;
    var entry;

    var solve = function (target, dt) {
      var s = settingsRef.current;
      var resting = true;
      Object.keys(current).forEach(function (key) {
        var force = s.stiffness * (target[key] - current[key]) - s.damping * velocity[key];
        velocity[key] += (force / s.mass) * dt;
        current[key] += velocity[key] * dt;
        var epsilon = key === "scale" ? 0.001 : 0.05;
        if (Math.abs(target[key] - current[key]) > epsilon || Math.abs(velocity[key]) > epsilon) {
          resting = false;
        }
      });
      return resting;
    };

    var measure = function () {
      var s = settingsRef.current;
      var target = { x: 0, y: 0, tiltX: 0, tiltY: 0, scale: 1 };
      if (s.disabled || reduce || !magnetField.pointer) return { target: target, engaged: false };
      if (s.exclusive && magnetField.owner !== entry) return { target: target, engaged: false };
      var rect = wrapper.getBoundingClientRect();
      var reach = magnetReach(rect, magnetField.pointer);
      if (reach.outside > s.padding) return { target: target, engaged: false };
      var pull = s.padding > 0 ? 1 - smoothstep(s.padding * 0.5, s.padding, reach.outside) : 1;
      var x = s.axis === "y" ? 0 : (reach.dx / s.strength) * pull;
      var y = s.axis === "x" ? 0 : (reach.dy / s.strength) * pull;
      if (s.maxOffset != null) {
        var length = Math.hypot(x, y);
        if (length > s.maxOffset) {
          x *= s.maxOffset / length;
          y *= s.maxOffset / length;
        }
      }
      var nx = clamp(reach.dx / Math.max(rect.width / 2, 1), -1, 1);
      var ny = clamp(reach.dy / Math.max(rect.height / 2, 1), -1, 1);
      target.x = x;
      target.y = y;
      target.tiltX = -ny * s.tilt * pull;
      target.tiltY = nx * s.tilt * pull;
      target.scale = 1 + (s.scale - 1) * pull;
      return { target: target, engaged: true };
    };

    var apply = function () {
      var turned = Math.abs(current.tiltX) > 0.01 || Math.abs(current.tiltY) > 0.01;
      inner.style.transform =
        "translate3d(" + current.x.toFixed(2) + "px, " + current.y.toFixed(2) + "px, 0)" +
        (turned
          ? " perspective(800px) rotateX(" + current.tiltX.toFixed(2) + "deg) rotateY(" + current.tiltY.toFixed(2) + "deg)"
          : "") +
        (Math.abs(current.scale - 1) > 0.0005 ? " scale(" + current.scale.toFixed(4) + ")" : "");
    };

    var frame = function (now) {
      raf = 0;
      var dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
      last = now;
      var measured = measure();
      var target = measured.target;
      if (measured.engaged !== active) {
        active = measured.engaged;
        entry.active = measured.engaged;
        if (measured.engaged) wrapper.setAttribute("data-magnet-active", "");
        else wrapper.removeAttribute("data-magnet-active");
      }
      var steps = Math.ceil(dt / (1 / 120));
      var resting = true;
      var i;
      for (i = 0; i < steps; i += 1) resting = solve(target, dt / steps);
      if (resting) {
        Object.keys(current).forEach(function (key) {
          current[key] = target[key];
          velocity[key] = 0;
        });
      }
      apply();
      if (!resting) raf = requestAnimationFrame(frame);
      else last = 0;
    };

    function wake() {
      if (!raf) raf = requestAnimationFrame(frame);
    }

    entry = { wrapper: wrapper, settings: settingsRef, reduce: reduce, wake: wake, active: false };
    magnetRegistry.add(entry);
    if (!magnetDetach) magnetDetach = magnetAttach();
    boundWrappers.add(wrapper);
    wrapper._zhtanMagnet = settingsRef;
    wake();
    return settingsRef;
  };

  var cfg = {
    startWidth: 22,
    startHeight: 42,
    startRadius: 18,
    endRadius: 0,
    mediaZoom: 1.08,
    scrollDistance: 1.2,
    holdDistance: 0.35,
    smoothing: 0.1,
    overlayScrim: 0.45,
    useWindowScroll: true
  };

  var nodes = null;
  var coverState = {
    enabled: false,
    busy: false,
    leaving: false,
    stageH: 0,
    raf: 0,
    current: 0,
    target: 0,
    running: false,
    enterResolver: null
  };

  var qs = function (id) {
    return document.getElementById(id);
  };

  var cacheNodes = function () {
    nodes = {
      root: qs("zhtan-cover"),
      track: qs("zhtan-cover-track"),
      stage: qs("zhtan-cover-stage"),
      frame: qs("zhtan-cover-frame"),
      media: qs("zhtan-cover-media"),
      scrim: qs("zhtan-cover-scrim"),
      title: qs("zhtan-cover-title"),
      hint: qs("zhtan-cover-hint"),
      overlay: qs("zhtan-cover-overlay"),
      blackout: qs("zhtan-blackout"),
      bloom: qs("zhtan-bloom"),
      go: qs("zhtan-cover-go"),
      goWrap: qs("zhtan-cover-go-wrap")
    };
    return nodes.root && nodes.blackout && nodes.frame && nodes.go;
  };

  var applyProgress = function (p) {
    if (!nodes) return;
    var e = smoothstep(0, 1, p);
    var w = cfg.startWidth + (100 - cfg.startWidth) * e;
    var h = cfg.startHeight + (100 - cfg.startHeight) * e;
    var ix = Math.max(0, (100 - w) / 2);
    var iy = Math.max(0, (100 - h) / 2);
    var r = cfg.startRadius + (cfg.endRadius - cfg.startRadius) * e;
    nodes.frame.style.clipPath = "inset(" + iy + "% " + ix + "% " + iy + "% " + ix + "% round " + r + "px)";
    nodes.media.style.transform = "scale(" + (cfg.mediaZoom + (1 - cfg.mediaZoom) * e) + ")";
    nodes.scrim.style.opacity = String(cfg.overlayScrim * e);
    var out = smoothstep(0.4, 0.88, p);
    nodes.title.style.opacity = String(1 - out);
    nodes.title.style.transform = "translate3d(0, " + (-28 * out) + "px, 0) scale(" + (1 + 0.06 * out) + ")";
    var gone = smoothstep(0, 0.12, p);
    nodes.hint.style.opacity = String(1 - gone);
    nodes.hint.style.transform = "translate3d(0, " + (8 * gone) + "px, 0)";
    var inn = smoothstep(0.68, 1, p);
    nodes.overlay.style.opacity = String(inn);
    nodes.overlay.style.transform = "translate3d(0, " + 18 * (1 - inn) + "px, 0)";
  };

  var measure = function () {
    if (!nodes) return;
    coverState.stageH = cfg.useWindowScroll ? window.innerHeight : (nodes.root.clientHeight || window.innerHeight);
    if (coverState.stageH <= 0) return;
    nodes.stage.style.height = coverState.stageH + "px";
    nodes.track.style.height =
      coverState.stageH * (1 + Math.max(0, cfg.scrollDistance) + Math.max(0, cfg.holdDistance)) + "px";
    var w = nodes.root.clientWidth || coverState.stageH;
    nodes.stage.style.setProperty("--se-start-w", cfg.startWidth + "%");
    nodes.stage.style.setProperty("--se-start-h", cfg.startHeight + "%");
    // Title is sized to spill past the starting frame, like a lockup wider than the card.
    nodes.stage.style.setProperty("--se-title-size", clamp(w * 0.1, 40, 200) + "px");
  };

  var readProgress = function () {
    if (!coverState.enabled) return coverState.current;
    var span = coverState.stageH * Math.max(0.01, cfg.scrollDistance);
    if (cfg.useWindowScroll) {
      var top = nodes.track.getBoundingClientRect().top;
      return clamp(-top / span, 0, 1);
    }
    return clamp(nodes.root.scrollTop / span, 0, 1);
  };

  var tick = function () {
    var k = cfg.smoothing <= 0 ? 1 : 1 - Math.exp(-1 / (60 * cfg.smoothing));
    coverState.current += (coverState.target - coverState.current) * k;
    if (Math.abs(coverState.target - coverState.current) < 0.0004) {
      coverState.current = coverState.target;
      coverState.running = false;
    }
    applyProgress(coverState.current);
    coverState.raf = coverState.running ? requestAnimationFrame(tick) : 0;
  };

  var kick = function () {
    if (coverState.running) return;
    coverState.running = true;
    if (!coverState.raf) coverState.raf = requestAnimationFrame(tick);
  };

  var onScroll = function () {
    if (!coverState.enabled) return;
    coverState.target = readProgress();
    if (cfg.smoothing <= 0 || reduceMotion()) {
      coverState.current = coverState.target;
      applyProgress(coverState.current);
      return;
    }
    kick();
  };

  var inertia = {
    vx: 0,
    lastT: 0,
    raf: 0,
    coasting: false,
    idle: 0
  };

  var coverScrollY = function () {
    if (cfg.useWindowScroll) return window.scrollY || window.pageYOffset || 0;
    return nodes && nodes.root ? nodes.root.scrollTop : 0;
  };

  var setCoverScrollY = function (y) {
    if (cfg.useWindowScroll) window.scrollTo(0, y);
    else if (nodes && nodes.root) nodes.root.scrollTop = y;
  };

  var coverMaxScroll = function () {
    if (cfg.useWindowScroll) {
      return Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    }
    if (!nodes || !nodes.root) return 0;
    return Math.max(0, nodes.root.scrollHeight - nodes.root.clientHeight);
  };

  var stopCoast = function () {
    if (inertia.idle) {
      clearTimeout(inertia.idle);
      inertia.idle = 0;
    }
    if (inertia.raf) {
      cancelAnimationFrame(inertia.raf);
      inertia.raf = 0;
    }
    inertia.coasting = false;
  };

  var startCoast = function () {
    if (!coverState.enabled || reduceMotion()) return;
    if (Math.abs(inertia.vx) < 0.12) return;
    inertia.vx *= 1.15;
    inertia.coasting = true;
    var last = performance.now();
    var tau = 2800;
    var step = function (now) {
      if (!inertia.coasting || !coverState.enabled) return;
      var dt = Math.max(1, Math.min(32, now - last));
      last = now;
      inertia.vx *= Math.exp(-dt / tau);
      var y = coverScrollY() + inertia.vx * dt;
      var max = coverMaxScroll();
      if (y <= 0 || y >= max) {
        setCoverScrollY(Math.max(0, Math.min(max, y)));
        inertia.vx = 0;
        stopCoast();
        return;
      }
      setCoverScrollY(y);
      if (Math.abs(inertia.vx) < 0.012) {
        inertia.vx = 0;
        stopCoast();
        return;
      }
      inertia.raf = requestAnimationFrame(step);
    };
    inertia.raf = requestAnimationFrame(step);
  };

  var onWheel = function (e) {
    if (!coverState.enabled || !nodes || reduceMotion()) return;
    if (!document.documentElement.classList.contains("zhtan-cover-scrolling")) return;
    e.preventDefault();
    stopCoast();
    var dy = e.deltaY;
    if (e.deltaMode === 1) dy *= 16;
    if (e.deltaMode === 2) dy *= coverState.stageH || window.innerHeight;
    var now = performance.now();
    var y = coverScrollY();
    var next = Math.max(0, Math.min(coverMaxScroll(), y + dy));
    setCoverScrollY(next);
    var dt = now - (inertia.lastT || now);
    var applied = next - y;
    if (dt > 64 || dt <= 0) {
      inertia.vx = 0;
    } else {
      inertia.vx = inertia.vx * 0.65 + (applied / dt) * 0.35;
    }
    inertia.lastT = now;
    inertia.idle = setTimeout(startCoast, 48);
  };

  var onResize = function () {
    if (!nodes || !nodes.root.classList.contains("is-show")) return;
    measure();
    coverState.target = coverState.enabled ? readProgress() : coverState.current;
    coverState.current = coverState.target;
    applyProgress(coverState.current);
  };

  var listenersBound = false;
  var resizeObserver = null;
  var bindCoverListeners = function () {
    if (listenersBound || !nodes) return;
    listenersBound = true;
    window.addEventListener("scroll", onScroll, { passive: true });
    nodes.root.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("resize", onResize);
    if (window.ResizeObserver) {
      resizeObserver = new ResizeObserver(onResize);
      resizeObserver.observe(nodes.root);
    }
    nodes.go.addEventListener("click", onGo);
  };

  var animateValue = function (from, to, duration, onUpdate) {
    return new Promise(function (resolve) {
      var start = performance.now();
      var step = function (now) {
        var t = clamp((now - start) / duration, 0, 1);
        var e = t * t * (3 - 2 * t);
        onUpdate(from + (to - from) * e, e);
        if (t < 1) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
  };

  var seen = function () {
    try {
      return Boolean(localStorage.getItem(STORAGE_KEY));
    } catch (err) {
      return false;
    }
  };

  var markSeen = function () {
    try {
      localStorage.setItem(STORAGE_KEY, "1");
    } catch (err) {
      /* ignore quota */
    }
  };

  var openLayers = function () {
    document.documentElement.classList.add("zhtan-cover-open");
    nodes.root.hidden = false;
    nodes.root.classList.add("is-show");
    nodes.blackout.style.pointerEvents = "auto";
  };

  var clearExitPin = function () {
    if (!nodes) return;
    [nodes.root, nodes.track, nodes.stage].forEach(function (el) {
      if (!el) return;
      el.style.position = "";
      el.style.top = "";
      el.style.left = "";
      el.style.right = "";
      el.style.inset = "";
      el.style.width = "";
      el.style.height = "";
      el.style.minHeight = "";
      el.style.overflow = "";
      el.style.zIndex = "";
      el.style.pointerEvents = "";
      el.style.transform = "";
      el.style.opacity = "";
    });
  };

  var hideLayers = function () {
    document.documentElement.classList.remove("zhtan-cover-open", "zhtan-cover-pending-hide", "zhtan-cover-scrolling", "zhtan-cover-exiting", "is-cover-exit-run");
    document.documentElement.removeAttribute("data-cover");
    document.documentElement.removeAttribute("data-cover-leaving");
    window.scrollTo(0, 0);
    clearExitPin();
    nodes.root.classList.remove("is-show");
    nodes.root.hidden = true;
    nodes.blackout.style.transition = "none";
    nodes.blackout.style.opacity = "0";
    nodes.blackout.style.pointerEvents = "none";
    nodes.blackout.style.zIndex = "";
    nodes.bloom.classList.remove("is-pulse");
  };

  var resetMotion = function () {
    stopCoast();
    inertia.vx = 0;
    inertia.lastT = 0;
    if (coverState.raf) cancelAnimationFrame(coverState.raf);
    coverState.raf = 0;
    coverState.running = false;
    coverState.enabled = false;
    coverState.current = 0;
    coverState.target = 0;
    if (nodes && nodes.root) nodes.root.scrollTop = 0;
    applyProgress(0);
  };

  var finishCover = function () {
    if (coverState.enterResolver) {
      var resolve = coverState.enterResolver;
      coverState.enterResolver = null;
      resolve();
    }
    resetMotion();
    hideLayers();
    coverState.busy = false;
    coverState.leaving = false;
  };

  var pinCoverForExit = function () {
    if (!nodes || !nodes.root || !nodes.stage || !nodes.track) return;
    nodes.stage.style.position = "fixed";
    nodes.stage.style.top = "0";
    nodes.stage.style.left = "0";
    nodes.stage.style.right = "0";
    nodes.stage.style.width = "100%";
    nodes.stage.style.height = "100dvh";
    nodes.stage.style.zIndex = "100012";
    nodes.root.style.position = "fixed";
    nodes.root.style.inset = "0";
    nodes.root.style.height = "100dvh";
    nodes.root.style.minHeight = "100dvh";
    nodes.root.style.overflow = "hidden";
    nodes.root.style.zIndex = "100010";
    nodes.root.style.pointerEvents = "none";
    nodes.track.style.height = "100dvh";
    nodes.track.style.overflow = "hidden";
    window.scrollTo(0, 0);
  };

  var leaveToApp = async function () {
    if (coverState.leaving) return;
    coverState.leaving = true;
    coverState.enabled = false;
    stopCoast();
    if (reduceMotion()) {
      finishCover();
      return;
    }
    pinCoverForExit();
    document.documentElement.classList.remove("zhtan-cover-scrolling");
    document.documentElement.classList.add("zhtan-cover-exiting");
    if (coverState.enterResolver) {
      var resolve = coverState.enterResolver;
      coverState.enterResolver = null;
      resolve();
    }
    await wait(48);
    document.documentElement.classList.add("is-cover-exit-run");
    await wait(820);
    resetMotion();
    hideLayers();
    coverState.busy = false;
    coverState.leaving = false;
  };

  function onGo() {
    if (coverState.leaving) return;
    if (!coverState.enabled && !coverState.busy) return;
    markSeen();
    void leaveToApp();
  }

  var showFrameUnderBlack = function () {
    openLayers();
    measure();
    resetMotion();
    applyProgress(0);
    requestAnimationFrame(function () {
      measure();
      applyProgress(coverState.current);
    });
  };

  var lightUp = async function () {
    if (reduceMotion()) {
      nodes.blackout.style.transition = "none";
      nodes.blackout.style.opacity = "0";
      nodes.blackout.style.pointerEvents = "none";
      nodes.blackout.style.zIndex = "100005";
      document.documentElement.removeAttribute("data-cover");
      applyProgress(1);
      window.scrollTo(0, coverState.stageH * cfg.scrollDistance);
      document.documentElement.classList.add("zhtan-cover-scrolling");
      coverState.current = 1;
      coverState.target = 1;
      coverState.enabled = true;
      return;
    }
    await wait(360);
    nodes.bloom.classList.add("is-pulse");
    nodes.blackout.style.transition = "none";
    await animateValue(1, 0, 1900, function (op) {
      nodes.blackout.style.opacity = String(op);
    });
    nodes.blackout.style.opacity = "0";
    nodes.blackout.style.pointerEvents = "none";
    nodes.blackout.style.zIndex = "100005";
    nodes.bloom.classList.remove("is-pulse");
    document.documentElement.removeAttribute("data-cover");
    measure();
    window.scrollTo(0, 0);
    document.documentElement.classList.add("zhtan-cover-scrolling");
    coverState.enabled = true;
    onScroll();
  };

  var play = async function (options) {
    options = options || {};
    if (!cacheNodes()) return;
    bindCoverListeners();
    if (!options.replay && seen()) {
      hideLayers();
      return Promise.resolve();
    }
    if (coverState.busy) return coverState.pendingPlay || Promise.resolve();
    coverState.busy = true;
    var promise = new Promise(function (resolve) {
      coverState.enterResolver = resolve;
    });
    coverState.pendingPlay = promise;

    document.documentElement.classList.add("zhtan-cover-open");
    document.documentElement.classList.remove("zhtan-cover-pending-hide");

    try {
      if (options.fromPage && !reduceMotion()) {
        document.documentElement.setAttribute("data-cover-leaving", "");
        nodes.blackout.style.transition = "opacity .78s cubic-bezier(0.22, 0.61, 0.36, 1)";
        nodes.blackout.style.opacity = "1";
        nodes.blackout.style.pointerEvents = "auto";
        await wait(820);
        document.documentElement.removeAttribute("data-cover-leaving");
        showFrameUnderBlack();
        await lightUp();
      } else {
        nodes.blackout.style.transition = "none";
        nodes.blackout.style.opacity = "1";
        nodes.blackout.style.pointerEvents = "auto";
        document.documentElement.removeAttribute("data-cover-leaving");
        showFrameUnderBlack();
        if (reduceMotion()) await lightUp();
        else await lightUp();
      }
    } catch (err) {
      finishCover();
      throw err;
    }

    if (options.autoEnter && reduceMotion()) {
      if (options.markSeen !== false) markSeen();
      finishCover();
    }

    return promise;
  };

  var bindPageMagnets = function () {
    var wrap = qs("enter-from-zhihu-magnet");
    var inner = wrap && wrap.querySelector(".zhtan-magnet__inner");
    if (wrap && inner) {
      bindMagnet(wrap, inner, {
        padding: 80,
        magnetStrength: 3.4,
        maxOffset: 8,
        scale: 1.015,
        tilt: 1.5
      });
    }
    var goWrap = qs("zhtan-cover-go-wrap");
    var goInner = goWrap && goWrap.querySelector(".zhtan-magnet__inner");
    if (goWrap && goInner) {
      bindMagnet(goWrap, goInner, {
        padding: 70,
        magnetStrength: 3.4,
        maxOffset: 7,
        scale: 1.015,
        tilt: 1.5
      });
    }
  };

  var ready = function (fn) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn);
    else fn();
  };

  ready(function () {
    cacheNodes();
    if (nodes && nodes.media && !nodes.media.getAttribute("src")) {
      nodes.media.src = DEFAULT_COVER;
    }
    bindPageMagnets();
    bindCoverListeners();
  });

  window.ZhtanCover = {
    KEY: STORAGE_KEY,
    seen: seen,
    markSeen: markSeen,
    bindMagnet: bindMagnet,
    bindPageMagnets: bindPageMagnets,
    play: play
  };
})();
