"use strict";
/* ES2017 / Chrome 61 polyfills for the official Android baseline.
   Loaded first as a classic script. No import/export, no eval. */
(function (global) {
  if (typeof global.globalThis === "undefined") {
    try {
      Object.defineProperty(global, "globalThis", { configurable: true, enumerable: false, writable: true, value: global });
    } catch (err) {
      global.globalThis = global;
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

  if (typeof Element !== "undefined" && typeof Element.prototype.replaceChildren !== "function") {
    Element.prototype.replaceChildren = function () {
      while (this.firstChild) this.removeChild(this.firstChild);
      if (arguments.length && this.append) this.append.apply(this, arguments);
    };
  }

  if (typeof global.ResizeObserver === "undefined") {
    global.ResizeObserver = function (callback) {
      this._callback = callback;
      this._targets = [];
      this._timer = 0;
      var self = this;
      this._check = function () {
        var entries = [];
        for (var i = 0; i < self._targets.length; i++) {
          var target = self._targets[i];
          var rect = target.getBoundingClientRect();
          var width = rect.width;
          var height = rect.height;
          if (target.__xhsRoW !== width || target.__xhsRoH !== height) {
            target.__xhsRoW = width;
            target.__xhsRoH = height;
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
        if (typeof window !== "undefined") window.addEventListener("resize", this._check);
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
      if (typeof window !== "undefined") window.removeEventListener("resize", this._check);
    };
  }
})(typeof window !== "undefined" ? window : self);
