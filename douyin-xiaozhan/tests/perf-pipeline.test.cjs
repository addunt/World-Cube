"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");
const { pathToFileURL } = require("node:url");

const rootDir = path.join(__dirname, "..");

function read(rel) {
  return fs.readFileSync(path.join(rootDir, rel), "utf8");
}

test("coordinate mapping stays aligned at DPR 1 and DPR 2", async () => {
  const coords = await import(pathToFileURL(path.join(rootDir, "pointer-coordinates.js")).href);
  const designW = 720;
  const designH = 1560;
  for (const dpr of [1, 2]) {
    const cssW = 390;
    const cssH = 844;
    const canvas = { width: Math.round(cssW * dpr), height: Math.round(cssH * dpr) };
    const view = {
      dpr,
      canvasWidth: canvas.width,
      canvasHeight: canvas.height
    };
    const samples = [
      [0, 0],
      [cssW / 2, cssH / 2],
      [cssW - 1, cssH - 1],
      [56, 196],
      [cssW * 0.8, cssH * 0.75]
    ];
    for (const [cssX, cssY] of samples) {
      const design = coords.cssToDesign(cssX, cssY, view, canvas, designW, designH);
      const back = coords.designToCss(design.x, design.y, view, designW, designH);
      assert.ok(Math.abs(back.x - cssX) < 1e-6, "dpr " + dpr + " x " + cssX);
      assert.ok(Math.abs(back.y - cssY) < 1e-6, "dpr " + dpr + " y " + cssY);
    }
    const mid = coords.cssToDesign(cssW / 2, cssH / 2, view, canvas, designW, designH);
    const midDpr1 = coords.cssToDesign(cssW / 2, cssH / 2, {
      dpr: 1,
      canvasWidth: cssW,
      canvasHeight: cssH
    }, { width: cssW, height: cssH }, designW, designH);
    assert.ok(Math.abs(mid.x - midDpr1.x) < 0.75, "cube/HUD center x stays stable across DPR");
    assert.ok(Math.abs(mid.y - midDpr1.y) < 0.75, "cube/HUD center y stays stable across DPR");
  }
});

test("source keeps Douyin canvas, ready, sandbox, and perf constraints", () => {
  const html = read("index.html");
  const host = read("host.js");
  const main = read("main.js");
  const cube = read("engine/cube.js");
  const hud = read("hud.js");
  const renderer = read("engine/habitat-renderer.js");
  const detail = read("scenes/detail.js");
  const feed = read("scenes/feed.js");

  assert.match(html, /<canvas id="game"/);
  assert.ok(html.indexOf('<canvas id="game"') < html.indexOf("host.js"));
  assert.match(main, /const ready = dy\.deferFeedReady\(\);/);
  assert.doesNotMatch(host, /screen\.getContext\("2d"\)/);
  assert.match(host, /getContext\("webgl2"/);
  assert.match(host, /UNPACK_FLIP_Y_WEBGL/);
  assert.match(host, /UNPACK_PREMULTIPLY_ALPHA_WEBGL/);
  assert.match(host, /hudCanvas/);
  assert.match(host, /hudUploadDirty/);
  assert.doesNotMatch(host, /drawImage\(cubeCanvas/);
  assert.match(cube, /getContext\("webgl2"/);
  assert.doesNotMatch(cube, /requestAnimationFrame/);
  assert.match(cube, /FantasyCube\.renderFrame = renderFrame/);
  assert.match(cube, /wake\(\);/);
  const moveBlock = cube.slice(cube.indexOf('if (type === "pointermove")'), cube.indexOf("if (pointer && pointer.held && pointer.id === pointerId)"));
  assert.doesNotMatch(moveBlock, /draw\(/);
  assert.match(renderer, /gl\.clear\(gl\.DEPTH_BUFFER_BIT\)/);
  assert.doesNotMatch(renderer, /COLOR_BUFFER_BIT/);
  assert.match(hud, /buttonFill/);
  assert.equal((main.match(/requestAnimationFrame/g) || []).length, 2);
  assert.doesNotMatch(detail, /CubeHost\.composite/);
  assert.doesNotMatch(feed, /CubeHost\.composite/);
  assert.doesNotMatch(read("engine/stage-backdrop.js"), /ctx\.filter/);
  assert.doesNotMatch(host + cube + main, /__viewWidth|__viewHeight/);
});

function createMockCanvas(id) {
  const listeners = {};
  const canvas = {
    id: id || "",
    width: 300,
    height: 150,
    clientWidth: 300,
    clientHeight: 150,
    style: {},
    getContext(type) {
      canvas.lastContext = type;
      if (type === "2d") {
        const ctx = {
          canvas,
          fillStyle: "",
          strokeStyle: "",
          lineWidth: 1,
          font: "",
          textAlign: "",
          textBaseline: "",
          globalAlpha: 1,
          globalCompositeOperation: "source-over",
          imageSmoothingEnabled: true,
          setTransform() {},
          fillRect() {},
          clearRect() {},
          drawImage() {},
          save() {},
          restore() {},
          beginPath() {},
          closePath() {},
          moveTo() {},
          lineTo() {},
          arcTo() {},
          fill() {},
          stroke() {},
          fillText() {},
          translate() {},
          scale() {},
          transform() {},
          rect() {},
          clip() {},
          createLinearGradient() {
            return { addColorStop() {} };
          },
          createImageData(w, h) {
            return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
          },
          getImageData(x, y, w, h) {
            return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
          },
          putImageData() {},
          measureText() { return { width: 10 }; }
        };
        return ctx;
      }
      if (type === "webgl2" || type === "webgl" || type === "experimental-webgl") {
        return createMockGl(canvas);
      }
      return null;
    },
    setAttribute() {},
    addEventListener(type, fn) {
      listeners[type] = listeners[type] || [];
      listeners[type].push(fn);
    },
    getBoundingClientRect() {
      return { left: 0, top: 0, width: 390, height: 844 };
    }
  };
  return canvas;
}

function createMockGl(canvas) {
  const constants = {
    VERTEX_SHADER: 35633,
    FRAGMENT_SHADER: 35632,
    COMPILE_STATUS: 35713,
    LINK_STATUS: 35714,
    ARRAY_BUFFER: 34962,
    STATIC_DRAW: 35044,
    DYNAMIC_DRAW: 35048,
    TEXTURE_2D: 3553,
    TEXTURE0: 33984,
    RGBA: 6408,
    RGB: 6407,
    UNSIGNED_BYTE: 5121,
    TEXTURE_WRAP_S: 10242,
    TEXTURE_WRAP_T: 10243,
    CLAMP_TO_EDGE: 33071,
    TEXTURE_MIN_FILTER: 10241,
    TEXTURE_MAG_FILTER: 10240,
    LINEAR: 9729,
    NEAREST: 9728,
    UNPACK_FLIP_Y_WEBGL: 37440,
    UNPACK_PREMULTIPLY_ALPHA_WEBGL: 37441,
    COLOR_BUFFER_BIT: 16384,
    DEPTH_BUFFER_BIT: 256,
    DEPTH_TEST: 2929,
    LEQUAL: 515,
    BLEND: 3042,
    ONE: 1,
    SRC_ALPHA: 770,
    ONE_MINUS_SRC_ALPHA: 771,
    TRIANGLE_STRIP: 5,
    TRIANGLES: 4,
    FLOAT: 5126
  };
  const target = {
    canvas,
    uploads: 0,
    createShader() { return {}; },
    shaderSource() {},
    compileShader() {},
    getShaderParameter() { return true; },
    getShaderInfoLog() { return ""; },
    createProgram() { return {}; },
    attachShader() {},
    bindAttribLocation() {},
    linkProgram() {},
    getProgramParameter() { return true; },
    getProgramInfoLog() { return ""; },
    getAttribLocation() { return 0; },
    getUniformLocation() { return {}; },
    createBuffer() { return {}; },
    bindBuffer() {},
    bufferData() {},
    createTexture() { return {}; },
    bindTexture() {},
    texParameteri() {},
    pixelStorei() {},
    texImage2D() { target.uploads += 1; },
    getShaderParameter() { return true; }
  };
  return new Proxy(target, {
    get(obj, prop) {
      if (prop in obj) return obj[prop];
      if (prop in constants) return constants[prop];
      if (typeof prop === "string") return function () {};
      return undefined;
    }
  });
}

function createSandbox() {
  const game = createMockCanvas("game");
  const created = [];
  const documentElement = { style: {} };
  const document = {
    readyState: "complete",
    hidden: false,
    body: {
      appendChild() {},
      getAttribute() { return null; }
    },
    documentElement,
    querySelector(sel) { return sel === "canvas" ? game : null; },
    getElementById(id) { return id === "game" ? game : null; },
    createElement(tag) {
      if (tag !== "canvas") return { style: {}, setAttribute() {} };
      const canvas = createMockCanvas("");
      created.push(canvas);
      return canvas;
    },
    addEventListener() {},
    fonts: null
  };
  const raf = [];
  const sandbox = {
    console,
    document,
    innerWidth: 390,
    innerHeight: 844,
    devicePixelRatio: 2,
    performance: { now: () => 1000 },
    requestAnimationFrame(fn) { raf.push(fn); return raf.length; },
    cancelAnimationFrame() {},
    setTimeout,
    clearTimeout,
    Promise,
    WeakMap,
    Date,
    Math,
    JSON,
    Object,
    Array,
    Map,
    Float32Array,
    Uint8Array,
    Uint8ClampedArray,
    Event: function Event() {},
    matchMedia() { return { matches: false }; },
    addEventListener() {},
    removeEventListener() {}
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.GameGlobal = sandbox;
  sandbox.createdCanvases = created;
  sandbox.gameCanvas = game;
  sandbox.rafQueue = raf;
  sandbox.SceneCubeRoot = function () { return sandbox; };
  return sandbox;
}

function loadClassic(sandbox, rel) {
  const filename = path.join(rootDir, rel);
  const source = fs.readFileSync(filename, "utf8");
  const module = { exports: {} };
  const wrapper = vm.runInNewContext(
    "(function (module, exports, require, GameGlobal, window, document, self, globalThis) { with (GameGlobal) {\n" +
      source +
      "\n} })",
    sandbox,
    { filename }
  );
  wrapper(module, module.exports, function () {
    throw new Error("require is not available in the Douyin sandbox");
  }, sandbox, sandbox, sandbox.document, sandbox, sandbox);
}

test("CommonJS with(scope) sandbox boots WebGL host without 2d on the main canvas", () => {
  const sandbox = createSandbox();
  const files = [
    "engine/polyfills.js",
    "engine/cube-state.js",
    "engine/ground-camera.js",
    "engine/ground-water.js",
    "engine/ground-valley.js",
    "engine/ground-night.js",
    "engine/ground-natural.js",
    "engine/ground-surfaces.js",
    "engine/suite-catalog.js",
    "engine/eastern-world.js",
    "engine/ground-eastern.js",
    "engine/fantasy-world.js",
    "engine/ground-fantasy.js",
    "engine/civilization-world.js",
    "engine/ground-civilizations.js",
    "engine/cube-habitats.js",
    "engine/habitat-renderer.js",
    "engine/habitat-framing.js",
    "engine/cube.js",
    "engine/stage-backdrop.js",
    "campaign.js",
    "host.js"
  ];
  for (const file of files) loadClassic(sandbox, file);
  assert.equal(sandbox.gameCanvas.lastContext, "webgl2");
  assert.equal(typeof sandbox.CubeHost.boot, "function");
  assert.equal(sandbox.CubeHost.canvas(), sandbox.gameCanvas);
  assert.ok(sandbox.CubeHost.hudCanvas());
  assert.notEqual(sandbox.CubeHost.hudCanvas(), sandbox.gameCanvas);
  assert.equal(sandbox.CubeCanvasView.stored(sandbox.gameCanvas).w, 390);
  assert.equal(sandbox.CubeCanvasView.stored(sandbox.gameCanvas).h, 844);
  const stats = sandbox.CubeHost.stats();
  assert.ok(stats.frames >= 1);
  const hudUploads = stats.hudUploads;
  sandbox.CubeHost.beginFrame();
  sandbox.CubeHost.endFrame();
  sandbox.CubeHost.beginFrame();
  sandbox.CubeHost.endFrame();
  const after = sandbox.CubeHost.stats();
  assert.equal(after.hudUploads, hudUploads, "clean HUD frames must not upload again");
  sandbox.CubeHost.markHudDirty();
  sandbox.CubeHost.presentHud(function (ctx) {
    ctx.clearRect(0, 0, 1, 1);
  });
  sandbox.CubeHost.beginFrame();
  sandbox.CubeHost.endFrame();
  assert.equal(sandbox.CubeHost.stats().hudUploads, hudUploads + 1);
  assert.equal(typeof sandbox.FantasyCube.renderFrame, "function");
  assert.equal(typeof sandbox.FantasyCube.needsFrame, "function");
});

test("pointermove orbit marks a dirty frame without requiring a nested cube RAF", () => {
  const cube = read("engine/cube.js");
  assert.match(cube, /function wake\(\)/);
  assert.match(cube, /if \(!pointer \|\| !pointer\.held \|\| pointer\.id !== pointerId \|\| pointer\.done\) return;/);
  assert.doesNotMatch(cube, /draw\(now\(\)\);\s*schedule\(\);/);
});
