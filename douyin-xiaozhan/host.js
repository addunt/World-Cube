"use strict";
/* Single screen canvas compositor: 2D backdrop + offscreen WebGL cube + canvas HUD.
   The first canvas created is the only on-screen surface. */
(function (global) {
  var screen = null;
  var ctx = null;
  var cubeCanvas = null;
  var backCanvas = null;
  var cssW = 1;
  var cssH = 1;
  var dpr = 1;
  var suite = "title";
  var flashUntil = 0;
  var readyResolve;
  var ready = new Promise(function (resolve) { readyResolve = resolve; });

  function makeOffscreen() {
    return document.createElement("canvas");
  }

  function setCanvasCss(canvas, w, h) {
    if (global.CubeCanvasView && typeof global.CubeCanvasView.set === "function") {
      global.CubeCanvasView.set(canvas, w, h);
    }
  }

  function resize(nextW, nextH, nextDpr) {
    cssW = Math.max(1, nextW || global.innerWidth || 1);
    cssH = Math.max(1, nextH || global.innerHeight || 1);
    dpr = Math.min(nextDpr || global.devicePixelRatio || 1, 2);
    if (!screen) return;
    var pw = Math.max(1, Math.round(cssW * dpr));
    var ph = Math.max(1, Math.round(cssH * dpr));
    if (screen.width !== pw) screen.width = pw;
    if (screen.height !== ph) screen.height = ph;
    setCanvasCss(screen, cssW, cssH);
    if (cubeCanvas) setCanvasCss(cubeCanvas, cssW, cssH);
    if (backCanvas) {
      setCanvasCss(backCanvas, cssW, cssH);
      if (global.StageBackdrop) global.StageBackdrop.refresh();
    }
    if (global.FantasyCube && global.FantasyCube.resize) global.FantasyCube.resize();
  }

  function setSuite(key) {
    suite = key || "title";
    if (global.StageBackdrop) global.StageBackdrop.setSuite(suite);
  }

  function flash() {
    flashUntil = Date.now() + 420;
  }

  function composite() {
    if (!ctx || !screen) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#f4f2ec";
    ctx.fillRect(0, 0, screen.width, screen.height);
    if (backCanvas && backCanvas.width && backCanvas.height) {
      ctx.drawImage(backCanvas, 0, 0, screen.width, screen.height);
    }
    if (cubeCanvas && cubeCanvas.width && cubeCanvas.height) {
      ctx.drawImage(cubeCanvas, 0, 0, screen.width, screen.height);
    }
    if (flashUntil > Date.now()) {
      ctx.save();
      ctx.strokeStyle = "rgba(126, 207, 184, 0.95)";
      ctx.lineWidth = Math.max(6, screen.width * 0.012);
      var pad = screen.width * 0.18;
      ctx.strokeRect(pad, screen.height * 0.22, screen.width - pad * 2, screen.height * 0.46);
      ctx.restore();
    }
  }

  function boot() {
    screen = document.createElement("canvas");
    screen.setAttribute("aria-label", "奇幻魔方");
    document.body.appendChild(screen);
    ctx = screen.getContext("2d");
    cubeCanvas = makeOffscreen();
    backCanvas = makeOffscreen();
    resize(global.innerWidth, global.innerHeight, global.devicePixelRatio || 1);
    if (global.StageBackdrop) global.StageBackdrop.attach(backCanvas);
    var cube = global.FantasyCube;
    var started = cube && cube.attach ? cube.attach(cubeCanvas) : false;
    if (cube && cube.idle) {
      Promise.resolve(cube.ready).then(function () {
        return cube.idle("natural");
      }).catch(function () {});
    }
    setSuite("title");
    composite();
    readyResolve({ ok: !!started, canvas: screen });
  }

  global.CubeHost = {
    ready: ready,
    boot: boot,
    resize: resize,
    composite: composite,
    setSuite: setSuite,
    flash: flash,
    canvas: function () { return screen; },
    context: function () { return ctx; },
    cssSize: function () { return { width: cssW, height: cssH, dpr: dpr }; },
    suite: function () { return suite; }
  };
  if (typeof global.publishSceneModule === "function") global.publishSceneModule("CubeHost", global.CubeHost);

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})(((typeof GameGlobal !== "undefined" && GameGlobal && typeof GameGlobal.SceneCubeRoot === "function" && GameGlobal.SceneCubeRoot()) || (typeof GameGlobal !== "undefined" && GameGlobal) || (typeof globalThis !== "undefined" && globalThis) || (typeof window !== "undefined" && window) || self));
