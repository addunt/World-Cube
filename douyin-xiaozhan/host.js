"use strict";
/* Single screen canvas compositor: WebGL2 main canvas, offscreen 2D backdrop + HUD.
   The official H5 adapter already owns the first/on-screen canvas. Reuse that
   main canvas as the only WebGL surface; later createElement("canvas") calls
   are offscreen 2D only. Never call getContext("2d") on the screen canvas. */
(function (global) {
  var screen = null;
  var gl = null;
  var backCanvas = null;
  var hudCanvas = null;
  var hudCtx = null;
  var cssW = 1;
  var cssH = 1;
  var dpr = 1;
  var suite = "title";
  var flashUntil = 0;
  var flashPainted = false;
  var booted = false;
  var contextDead = false;
  var backDirty = true;
  var hudDirty = true;
  var hudUploadDirty = true;
  var hudPainted = false;
  var backTex = null;
  var hudTex = null;
  var overlayProgram = null;
  var overlayBuffer = null;
  var overlayPos = -1;
  var overlayTex = null;
  var overlayOpacity = null;
  var invalidateFn = null;
  var readyResolve;
  var ready = new Promise(function (resolve) { readyResolve = resolve; });
  var stats = {
    frames: 0,
    backUploads: 0,
    hudUploads: 0,
    hudPaints: 0,
    overlayDraws: 0
  };

  var OVERLAY_VS = "attribute vec2 pos;varying vec2 uv;void main(){uv=pos*0.5+0.5;gl_Position=vec4(pos,0.0,1.0);}";
  var OVERLAY_FS = "precision mediump float;varying vec2 uv;uniform sampler2D tex;uniform float opacity;void main(){vec4 c=texture2D(tex,uv);gl_FragColor=vec4(c.rgb,c.a*opacity);}";

  function makeOffscreen() {
    return document.createElement("canvas");
  }

  function claimScreenCanvas() {
    var existing = null;
    try {
      if (document.querySelector) existing = document.querySelector("canvas");
    } catch (err) {}
    if (!existing) {
      try {
        if (document.getElementById) existing = document.getElementById("game");
      } catch (err) {}
    }
    if (existing) return existing;
    var created = document.createElement("canvas");
    created.id = "game";
    created.setAttribute("aria-label", "奇幻魔方");
    if (document.body) document.body.appendChild(created);
    return created;
  }

  function setCanvasCss(canvas, w, h) {
    if (global.CubeCanvasView && typeof global.CubeCanvasView.set === "function") {
      global.CubeCanvasView.set(canvas, w, h);
    }
  }

  function qualityTier() {
    try {
      var cube = global.FantasyCube;
      var info = cube && cube.inspect ? cube.inspect() : null;
      return info && info.qualityTier ? info.qualityTier : "standard";
    } catch (err) {
      return "standard";
    }
  }

  function renderDpr(nextDpr) {
    var cap = qualityTier() === "low" ? 1 : 1.5;
    var raw = nextDpr || global.devicePixelRatio || 1;
    return Math.min(raw, cap);
  }

  function compile(type, text) {
    var shader = gl.createShader(type);
    gl.shaderSource(shader, text);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader) || "overlay shader");
    }
    return shader;
  }

  function ensureOverlay() {
    if (!gl || contextDead) return false;
    if (overlayProgram && overlayBuffer && backTex && hudTex) return true;
    overlayProgram = gl.createProgram();
    gl.attachShader(overlayProgram, compile(gl.VERTEX_SHADER, OVERLAY_VS));
    gl.attachShader(overlayProgram, compile(gl.FRAGMENT_SHADER, OVERLAY_FS));
    gl.bindAttribLocation(overlayProgram, 0, "pos");
    gl.linkProgram(overlayProgram);
    if (!gl.getProgramParameter(overlayProgram, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(overlayProgram) || "overlay link");
    }
    overlayPos = gl.getAttribLocation(overlayProgram, "pos");
    overlayTex = gl.getUniformLocation(overlayProgram, "tex");
    overlayOpacity = gl.getUniformLocation(overlayProgram, "opacity");
    overlayBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, overlayBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    backTex = gl.createTexture();
    hudTex = gl.createTexture();
    setupTexture(backTex);
    setupTexture(hudTex);
    backDirty = true;
    hudDirty = true;
    return true;
  }

  function setupTexture(tex) {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  }

  function uploadCanvas(tex, canvas) {
    if (!gl || !tex || !canvas || !canvas.width || !canvas.height) return false;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    return true;
  }

  function drawOverlay(tex, blend) {
    gl.useProgram(overlayProgram);
    gl.bindBuffer(gl.ARRAY_BUFFER, overlayBuffer);
    gl.enableVertexAttribArray(overlayPos);
    gl.vertexAttribPointer(overlayPos, 2, gl.FLOAT, false, 0, 0);
    if (overlayPos !== 1) gl.disableVertexAttribArray(1);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(overlayTex, 0);
    gl.uniform1f(overlayOpacity, 1);
    if (blend) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    } else {
      gl.disable(gl.BLEND);
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    stats.overlayDraws += 1;
  }

  function acquireGl() {
    if (!screen) return null;
    if (gl && !contextDead) return gl;
    try {
      gl = screen.getContext("webgl2", {
        alpha: true,
        antialias: qualityTier() !== "low",
        premultipliedAlpha: true,
        preserveDrawingBuffer: false
      }) || screen.getContext("webgl", {
        alpha: true,
        antialias: qualityTier() !== "low",
        premultipliedAlpha: true,
        preserveDrawingBuffer: false
      });
    } catch (err) {
      gl = null;
    }
    return gl;
  }

  function dropGlResources() {
    overlayProgram = null;
    overlayBuffer = null;
    backTex = null;
    hudTex = null;
    overlayPos = -1;
    overlayTex = null;
    overlayOpacity = null;
    backDirty = true;
    hudDirty = true;
  }

  function bindContextEvents(canvas) {
    if (!canvas || typeof canvas.addEventListener !== "function") return;
    canvas.addEventListener("webglcontextlost", function (event) {
      try { event.preventDefault(); } catch (err) {}
      contextDead = true;
      gl = null;
      dropGlResources();
    });
    canvas.addEventListener("webglcontextrestored", function () {
      contextDead = false;
      gl = null;
      dropGlResources();
      acquireGl();
      try { ensureOverlay(); } catch (err) {}
      backDirty = true;
      hudDirty = true;
      hudUploadDirty = true;
      hudPainted = false;
      if (global.StageBackdrop && global.StageBackdrop.refresh) global.StageBackdrop.refresh();
      invalidate();
    });
  }

  function sizeOffscreen(canvas, pw, ph) {
    if (!canvas) return;
    setCanvasCss(canvas, cssW, cssH);
    if (canvas.width !== pw) canvas.width = pw;
    if (canvas.height !== ph) canvas.height = ph;
  }

  function resize(nextW, nextH, nextDpr) {
    cssW = Math.max(1, nextW || global.innerWidth || 1);
    cssH = Math.max(1, nextH || global.innerHeight || 1);
    dpr = renderDpr(nextDpr);
    if (!screen) return;
    var pw = Math.max(1, Math.round(cssW * dpr));
    var ph = Math.max(1, Math.round(cssH * dpr));
    if (screen.width !== pw) screen.width = pw;
    if (screen.height !== ph) screen.height = ph;
    setCanvasCss(screen, cssW, cssH);
    sizeOffscreen(backCanvas, pw, ph);
    sizeOffscreen(hudCanvas, pw, ph);
    if (global.StageBackdrop) global.StageBackdrop.refresh();
    backDirty = true;
    hudDirty = true;
    hudUploadDirty = true;
    hudPainted = false;
    if (global.FantasyCube && global.FantasyCube.resize) global.FantasyCube.resize();
    invalidate();
  }

  function setSuite(key) {
    suite = key || "title";
    if (global.StageBackdrop) global.StageBackdrop.setSuite(suite);
    backDirty = true;
    hudDirty = true;
    hudUploadDirty = true;
    hudPainted = false;
    invalidate();
  }

  function flash() {
    flashUntil = Date.now() + 420;
    flashPainted = false;
    hudDirty = true;
    invalidate();
  }

  function flashing() {
    return flashUntil > Date.now();
  }

  function paintFlash() {
    if (!hudCtx || !hudCanvas) return;
    hudCtx.save();
    hudCtx.setTransform(1, 0, 0, 1, 0, 0);
    hudCtx.strokeStyle = "rgba(126, 207, 184, 0.95)";
    hudCtx.lineWidth = Math.max(6, hudCanvas.width * 0.012);
    var pad = hudCanvas.width * 0.18;
    hudCtx.strokeRect(pad, hudCanvas.height * 0.22, hudCanvas.width - pad * 2, hudCanvas.height * 0.46);
    hudCtx.restore();
  }

  function markHudDirty() {
    hudDirty = true;
    hudPainted = false;
    hudUploadDirty = true;
  }

  function hudNeedsPaint() {
    if (flashing() && !flashPainted) return true;
    if (!flashing() && flashPainted) return true;
    return hudDirty || !hudPainted;
  }

  function beginHud() {
    if (!hudCanvas) return null;
    if (!hudCtx) hudCtx = hudCanvas.getContext("2d");
    return hudCtx;
  }

  function finishHudPaint() {
    if (flashing()) {
      paintFlash();
      flashPainted = true;
    } else {
      flashPainted = false;
    }
    hudDirty = false;
    hudPainted = true;
    hudUploadDirty = true;
    stats.hudPaints += 1;
  }

  function beginFrame() {
    if (!screen) return false;
    if (!acquireGl() || contextDead) return false;
    try {
      if (!ensureOverlay()) return false;
    } catch (err) {
      return false;
    }
    if (backDirty && backCanvas) {
      if (uploadCanvas(backTex, backCanvas)) {
        stats.backUploads += 1;
        backDirty = false;
      }
    }
    gl.viewport(0, 0, screen.width, screen.height);
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.clearColor(0.957, 0.949, 0.925, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (backTex && backCanvas && backCanvas.width) drawOverlay(backTex, false);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    return true;
  }

  function endFrame() {
    if (!gl || contextDead || !screen) return;
    if (hudNeedsPaint() && hudCtx) finishHudPaint();
    if (hudUploadDirty && hudCanvas && hudTex) {
      if (uploadCanvas(hudTex, hudCanvas)) {
        stats.hudUploads += 1;
        hudUploadDirty = false;
      }
    }
    gl.viewport(0, 0, screen.width, screen.height);
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    if (hudTex && hudCanvas && hudCanvas.width) drawOverlay(hudTex, true);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    stats.frames += 1;
  }

  function composite() {
    beginFrame();
    if (global.FantasyCube && typeof global.FantasyCube.renderFrame === "function") {
      global.FantasyCube.renderFrame(typeof performance !== "undefined" ? performance.now() : Date.now());
    }
    endFrame();
  }

  function presentHud(painter) {
    if (hudNeedsPaint()) {
      var ctx = beginHud();
      if (ctx && typeof painter === "function") painter(ctx);
      finishHudPaint();
    }
  }

  function invalidate() {
    if (typeof invalidateFn === "function") invalidateFn();
  }

  function boot() {
    if (booted) return !!screen;
    screen = claimScreenCanvas();
    if (!screen) return false;
    try { screen.setAttribute("aria-label", "奇幻魔方"); } catch (err) {}
    bindContextEvents(screen);
    backCanvas = makeOffscreen();
    hudCanvas = makeOffscreen();
    hudCtx = hudCanvas.getContext("2d");
    resize(global.innerWidth, global.innerHeight, global.devicePixelRatio || 1);
    if (global.StageBackdrop) global.StageBackdrop.attach(backCanvas);
    backDirty = true;
    var cube = global.FantasyCube;
    var started = cube && cube.attach ? cube.attach(screen) : false;
    acquireGl();
    try { ensureOverlay(); } catch (err) {}
    if (cube && cube.idle) {
      Promise.resolve(cube.ready).then(function () {
        return cube.idle("natural");
      }).catch(function () {});
    }
    setSuite("title");
    if (hudCtx) {
      hudCtx.setTransform(1, 0, 0, 1, 0, 0);
      hudCtx.clearRect(0, 0, hudCanvas.width, hudCanvas.height);
    }
    composite();
    booted = true;
    readyResolve({ ok: !!started, canvas: screen });
    return !!started;
  }

  global.CubeHost = {
    ready: ready,
    boot: boot,
    resize: resize,
    composite: composite,
    beginFrame: beginFrame,
    endFrame: endFrame,
    presentHud: presentHud,
    setSuite: setSuite,
    flash: flash,
    flashing: flashing,
    invalidate: invalidate,
    setInvalidate: function (fn) { invalidateFn = fn; },
    markHudDirty: markHudDirty,
    hudNeedsPaint: hudNeedsPaint,
    finishHudPaint: finishHudPaint,
    canvas: function () { return screen; },
    context: function () { return beginHud(); },
    hudCanvas: function () { return hudCanvas; },
    backCanvas: function () { return backCanvas; },
    cssSize: function () { return { width: cssW, height: cssH, dpr: dpr }; },
    renderDpr: renderDpr,
    suite: function () { return suite; },
    stats: function () {
      return {
        frames: stats.frames,
        backUploads: stats.backUploads,
        hudUploads: stats.hudUploads,
        hudPaints: stats.hudPaints,
        overlayDraws: stats.overlayDraws,
        backDirty: backDirty,
        hudDirty: hudDirty
      };
    },
    gl: function () { return gl; }
  };
  if (typeof global.publishSceneModule === "function") global.publishSceneModule("CubeHost", global.CubeHost);

  if (document.getElementById && document.getElementById("game")) boot();
  else if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})(((typeof GameGlobal !== "undefined" && GameGlobal && typeof GameGlobal.SceneCubeRoot === "function" && GameGlobal.SceneCubeRoot()) || (typeof GameGlobal !== "undefined" && GameGlobal) || (typeof globalThis !== "undefined" && globalThis) || (typeof window !== "undefined" && window) || self));
