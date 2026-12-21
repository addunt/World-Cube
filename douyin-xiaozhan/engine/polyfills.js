"use strict";
/* ES2017 / Chrome 61 polyfills for the official Android baseline.
   Loaded first as a classic script. No import/export, no eval.
   Douyin container probes wrap this file in a CommonJS sandbox whose
   GameGlobal / window / globalThis aliases are the same facade, while
   Element and Node may exist without a usable prototype. */
(function () {
  function sharedRoot() {
    try {
      if (typeof GameGlobal !== "undefined" && GameGlobal) return GameGlobal;
    } catch (err) {}
    try {
      if (typeof globalThis !== "undefined" && globalThis) return globalThis;
    } catch (err) {}
    try {
      if (typeof window !== "undefined" && window) return window;
    } catch (err) {}
    try {
      if (typeof self !== "undefined" && self) return self;
    } catch (err) {}
    return {};
  }

  var global = sharedRoot();
  var canvasViewSizes = typeof WeakMap === "function" ? new WeakMap() : null;
  var canvasViewFallback = [];

  function rememberCanvasView(canvas, width, height) {
    if (!canvas) return;
    var size = { w: width, h: height };
    if (canvasViewSizes) {
      canvasViewSizes.set(canvas, size);
      return;
    }
    for (var i = 0; i < canvasViewFallback.length; i++) {
      if (canvasViewFallback[i].canvas === canvas) {
        canvasViewFallback[i].size = size;
        return;
      }
    }
    canvasViewFallback.push({ canvas: canvas, size: size });
  }

  function readCanvasView(canvas) {
    if (!canvas) return null;
    if (canvasViewSizes) return canvasViewSizes.get(canvas) || null;
    for (var i = 0; i < canvasViewFallback.length; i++) {
      if (canvasViewFallback[i].canvas === canvas) return canvasViewFallback[i].size;
    }
    return null;
  }

  function collectRoots() {
    var roots = [];
    function add(root) {
      if (root && roots.indexOf(root) < 0) roots.push(root);
    }
    add(global);
    try { add(typeof GameGlobal !== "undefined" ? GameGlobal : null); } catch (err) {}
    try { add(typeof globalThis !== "undefined" ? globalThis : null); } catch (err) {}
    try { add(typeof window !== "undefined" ? window : null); } catch (err) {}
    try { add(typeof self !== "undefined" ? self : null); } catch (err) {}
    return roots;
  }

  function publishSceneModule(name, value) {
    var roots = collectRoots();
    for (var i = 0; i < roots.length; i++) {
      try { roots[i][name] = value; } catch (err) {}
    }
    return value;
  }

  function readSceneModule(name) {
    var roots = collectRoots();
    for (var i = 0; i < roots.length; i++) {
      try {
        if (roots[i] && roots[i][name] != null) return roots[i][name];
      } catch (err) {}
    }
    return undefined;
  }

  global.SceneCubeRoot = sharedRoot;
  global.publishSceneModule = publishSceneModule;
  global.readSceneModule = readSceneModule;
  publishSceneModule("SceneCubeRoot", sharedRoot);
  publishSceneModule("publishSceneModule", publishSceneModule);
  publishSceneModule("readSceneModule", readSceneModule);

  global.CubeCanvasView = {
    set: rememberCanvasView,
    stored: function (canvas) {
      return readCanvasView(canvas);
    },
    width: function (canvas) {
      var size = readCanvasView(canvas);
      if (size && size.w) return size.w;
      return canvas && canvas.clientWidth || 0;
    },
    height: function (canvas) {
      var size = readCanvasView(canvas);
      if (size && size.h) return size.h;
      return canvas && canvas.clientHeight || 0;
    }
  };
  publishSceneModule("CubeCanvasView", global.CubeCanvasView);

  if (typeof global.globalThis === "undefined") {
    try {
      Object.defineProperty(global, "globalThis", { configurable: true, enumerable: false, writable: true, value: global });
    } catch (err) {
      try { global.globalThis = global; } catch (err2) {}
    }
  }

  if (typeof Object.fromEntries !== "function") {
    Object.fromEntries = function (iterable) {
      var obj = {};
      var list = Array.from ? Array.from(iterable) : (function () {
        var acc = [];
        iterable.forEach(function (item) { acc.push(item); });
        return acc;
      })();
      for (var i = 0; i < list.length; i++) {
        var entry = list[i];
        if (entry) obj[entry[0]] = entry[1];
      }
      return obj;
    };
  }

  if (typeof Object.hasOwn !== "function") {
    Object.hasOwn = function (obj, prop) {
      return Object.prototype.hasOwnProperty.call(Object(obj), prop);
    };
  }

  if (typeof Array.prototype.at !== "function") {
    Array.prototype.at = function (index) {
      var len = this.length;
      var n = Number(index) || 0;
      if (n < 0) n = n + len;
      if (n < 0 || n >= len) return undefined;
      return this[n];
    };
  }

  if (typeof Array.prototype.flat !== "function") {
    Array.prototype.flat = function (depth) {
      var d = depth === undefined ? 1 : Number(depth);
      var result = [];
      (function flatten(arr, level) {
        for (var i = 0; i < arr.length; i++) {
          var item = arr[i];
          if (level > 0 && Array.isArray(item)) flatten(item, level - 1);
          else result.push(item);
        }
      })(this, d);
      return result;
    };
  }

  if (typeof Array.prototype.flatMap !== "function") {
    Array.prototype.flatMap = function (callback, thisArg) {
      var mapped = this.map(callback, thisArg);
      return Array.prototype.flat.call(mapped, 1);
    };
  }

  // The canvas host never calls Element/Node DOM helpers. Skip prototype
  // polyfills when the container exposes the constructor without a prototype.
  var elementProto = typeof Element !== "undefined" ? Element.prototype : null;
  if (elementProto && typeof elementProto.replaceChildren !== "function") {
    try {
      elementProto.replaceChildren = function () {
        while (this.firstChild) this.removeChild(this.firstChild);
        if (arguments.length && this.append) this.append.apply(this, arguments);
      };
    } catch (err) {}
  }

  if (typeof global.matchMedia !== "function") {
    global.matchMedia = function () {
      return { matches: false, media: "", addListener: function () {}, removeListener: function () {}, addEventListener: function () {}, removeEventListener: function () {} };
    };
  }

  if (typeof global.ResizeObserver === "undefined") {
    var resizeObserverSizes = typeof WeakMap === "function" ? new WeakMap() : null;
    global.ResizeObserver = function (callback) {
      this._callback = callback;
      this._targets = [];
      this._timer = 0;
      this._sizes = [];
      var self = this;
      this._check = function () {
        var entries = [];
        for (var i = 0; i < self._targets.length; i++) {
          var target = self._targets[i];
          if (!target || typeof target.getBoundingClientRect !== "function") continue;
          var rect = target.getBoundingClientRect();
          var width = rect.width;
          var height = rect.height;
          var prev = resizeObserverSizes ? resizeObserverSizes.get(target) : self._sizes[i];
          if (!prev || prev.w !== width || prev.h !== height) {
            var next = { w: width, h: height };
            if (resizeObserverSizes) resizeObserverSizes.set(target, next);
            else self._sizes[i] = next;
            entries.push({
              target: target,
              contentRect: { width: width, height: height, top: 0, left: 0, right: width, bottom: height }
            });
          }
        }
        if (entries.length) self._callback(entries, self);
      };
    };
    global.ResizeObserver.prototype.observe = function (target) {
      if (this._targets.indexOf(target) === -1) this._targets.push(target);
      if (!this._timer) {
        this._timer = setInterval(this._check, 200);
        if (typeof global.addEventListener === "function") global.addEventListener("resize", this._check);
      }
      this._check();
    };
    global.ResizeObserver.prototype.unobserve = function (target) {
      var i = this._targets.indexOf(target);
      if (i >= 0) this._targets.splice(i, 1);
    };
    global.ResizeObserver.prototype.disconnect = function () {
      this._targets = [];
      if (this._timer) {
        clearInterval(this._timer);
        this._timer = 0;
      }
      if (typeof global.removeEventListener === "function") global.removeEventListener("resize", this._check);
    };
  }
})();
