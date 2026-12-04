"use strict";

/* Host window insets and optional keep-screen-on.
   Core play works when window.xhs is missing (ordinary browser preview).
   Progress uses container setStorage when present; never localStorage. */
(function (global) {
  var DEFAULT = {
    top: 12,
    right: 10,
    bottom: 12,
    left: 10
  };
  var lastInfo = null;
  var requestId = 0;
  var debounce = 0;
  function positive(value) {
    return typeof value === "number" && isFinite(value) && value > 0 ? value : 0;
  }
  function nonNeg(value) {
    return typeof value === "number" && isFinite(value) && value >= 0 ? value : 0;
  }
  function visibleRect(rect) {
    return !!(rect && positive(rect.width) && positive(rect.height));
  }
  function hasGeometry(info) {
    if (!info) return false;
    var w = info.windowWidth,
      h = info.windowHeight,
      s = info.safeArea;
    if (!(positive(w) && positive(h) && s)) return false;
    return ["left", "top", "right", "bottom"].every(function (key) {
      return typeof s[key] === "number" && isFinite(s[key]) && s[key] >= 0;
    }) && s.right > s.left && s.bottom > s.top && s.right <= w && s.bottom <= h;
  }
  function insetsFrom(info) {
    if (!hasGeometry(info)) return DEFAULT;
    var width = positive(info.windowWidth);
    var height = positive(info.windowHeight);
    var safe = info.safeArea || {};
    var menu = info.menuButtons || {};
    var rects = visibleRect(menu.capsule) ? [menu.capsule] : [menu.back, menu.me, menu.share].filter(visibleRect);
    var top = nonNeg(safe.top);
    for (var i = 0; i < rects.length; i++) top = Math.max(top, nonNeg(rects[i].bottom));
    if (rects.length) top += 8;
    var left = nonNeg(safe.left);
    var right = Math.max(0, width - nonNeg(safe.right != null ? safe.right : width));
    var bottom = Math.max(0, height - nonNeg(safe.bottom != null ? safe.bottom : height));
    return {
      top: Math.min(height, top),
      left: Math.min(width, left),
      right: Math.min(width, right),
      bottom: Math.min(height, bottom)
    };
  }
  function put(name, value) {
    var px = Math.max(0, value) + "px";
    var root = document.documentElement;
    if (root.style.getPropertyValue(name) !== px) root.style.setProperty(name, px);
  }
  function apply(info) {
    var box = insetsFrom(info);
    put("--content-top", box.top);
    put("--content-right", box.right);
    put("--content-bottom", box.bottom);
    put("--content-left", box.left);
    if (typeof window.dispatchEvent === "function") {
      try {
        window.dispatchEvent(new Event("xhs:content-resize"));
      } catch (err) {}
    }
  }
  function miniTool() {
    return global.xhs && global.xhs.miniTool ? global.xhs.miniTool : null;
  }
  function readWindowInfo() {
    var api = miniTool();
    if (!api || typeof api.getWindowInfo !== "function") return Promise.resolve(null);
    return Promise.resolve(api.getWindowInfo()).catch(function () {
      return null;
    });
  }
  function refresh() {
    var token = ++requestId;
    return readWindowInfo().then(function (info) {
      if (token !== requestId) return;
      if (info && hasGeometry(info)) {
        lastInfo = info;
        apply(info);
      } else if (!lastInfo) {
        apply(null);
      }
    });
  }
  function scheduleRefresh() {
    if (debounce) clearTimeout(debounce);
    debounce = setTimeout(function () {
      debounce = 0;
      refresh();
    }, 150);
  }
  function setKeepScreenOn(on) {
    var api = miniTool();
    if (!api || typeof api.setKeepScreenOn !== "function") return Promise.resolve();
    return Promise.resolve(api.setKeepScreenOn({
      keepScreenOn: !!on
    })).catch(function () {});
  }
  var memoryStore = {};
  function canUseStorage() {
    var api = miniTool();
    return !!(api && typeof api.setStorage === "function" && typeof api.getStorage === "function");
  }
  function getStorage(key) {
    if (!canUseStorage()) {
      return Promise.resolve(Object.prototype.hasOwnProperty.call(memoryStore, key) ? memoryStore[key] : "");
    }
    return Promise.resolve(miniTool().getStorage({
      key: key
    })).then(function (res) {
      var data = res && typeof res.data === "string" ? res.data : "";
      if (data) memoryStore[key] = data;
      return data;
    }).catch(function () {
      return Object.prototype.hasOwnProperty.call(memoryStore, key) ? memoryStore[key] : "";
    });
  }
  function setStorage(key, data) {
    var text = typeof data === "string" ? data : "";
    memoryStore[key] = text;
    if (!canUseStorage()) return Promise.resolve(false);
    return Promise.resolve(miniTool().setStorage({
      key: key,
      data: text
    })).then(function (res) {
      return !!(res && res.errMsg === "setStorage:ok");
    }).catch(function () {
      return false;
    });
  }
  function vibrateShort(type) {
    var api = miniTool();
    if (!api || typeof api.vibrateShort !== "function") return Promise.resolve(false);
    return Promise.resolve(api.vibrateShort({
      type: type || "light"
    })).then(function () {
      return true;
    }).catch(function () {
      return false;
    });
  }
  apply(null);
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      refresh();
    });
  } else {
    refresh();
  }
  window.addEventListener("resize", scheduleRefresh);
  window.addEventListener("orientationchange", scheduleRefresh);
  window.addEventListener("pageshow", scheduleRefresh);
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      setKeepScreenOn(false);
    } else {
      refresh();
      setKeepScreenOn(true);
    }
  });
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", scheduleRefresh);
  }
  if (!document.hidden) setKeepScreenOn(true);
  global.XhsHost = {
    refresh: refresh,
    lastInfo: function () {
      return lastInfo;
    },
    setKeepScreenOn: setKeepScreenOn,
    getStorage: getStorage,
    setStorage: setStorage,
    canUseStorage: canUseStorage,
    vibrateShort: vibrateShort
  };
})(typeof window !== "undefined" ? window : self);