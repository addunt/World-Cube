import { pointerToCanvasUV, canvasPixelToDesign } from "./pointer-coordinates.js";
import { createCloudProgress } from "./cloud-progress.js";
import { createScene as createFeedScene } from "./scenes/feed.js";

const root = (typeof GameGlobal !== "undefined" && GameGlobal && typeof GameGlobal.SceneCubeRoot === "function" && GameGlobal.SceneCubeRoot())
  || (typeof GameGlobal !== "undefined" && GameGlobal)
  || (typeof globalThis !== "undefined" && globalThis)
  || window;
const ready = dy.deferFeedReady();

const W = 720;
const H = 1560;
const MIN_HIT = 88;
const FALLBACK = { left: 56, top: 196, right: W * 0.8, bottom: H * 0.75 };

let canvas = null;
let ctx = null;
const view = { dpr: 1, scale: 1, ox: 0, oy: 0, canvasWidth: 1, canvasHeight: 1 };
let snapshot = null;
let box = FALLBACK;
let font = '"LXGW WenKai", "WenQuanYi Micro Hei", "Noto Serif CJK SC", serif';
let lastVibrateAt = 0;
let paused = true;
let last = 0;
let frameId = null;
let readyCalled = false;
let wanted = "feed";
let active = null;
let activeName = "";
let switching = null;
let loadFailed = false;
const loaded = { feed: createFeedScene };

const progress = createCloudProgress(
  function () {
    const state = root.FantasyCampaign.inspect();
    return { v: 1, cleared: state.cleared };
  },
  function (record) {
    if (!record || typeof record.cleared !== "number") throw new Error("无效的进度");
  }
);

function applyCanvasSize() {
  if (!canvas) return false;
  const nextDpr = root.CubeHost && root.CubeHost.renderDpr
    ? root.CubeHost.renderDpr(window.devicePixelRatio || 1)
    : Math.min(window.devicePixelRatio || 1, 1.5);
  if (root.CubeHost) root.CubeHost.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1);
  canvas = root.CubeHost.canvas();
  ctx = root.CubeHost.context();
  const hostSize = root.CubeHost && root.CubeHost.cssSize ? root.CubeHost.cssSize() : null;
  const usedDpr = hostSize && hostSize.dpr ? hostSize.dpr : nextDpr;
  const nextW = Math.max(1, Math.round(window.innerWidth * usedDpr));
  const nextH = Math.max(1, Math.round(window.innerHeight * usedDpr));
  const changed = view.dpr !== usedDpr || canvas.width !== nextW || canvas.height !== nextH;
  view.dpr = usedDpr;
  view.canvasWidth = canvas.width;
  view.canvasHeight = canvas.height;
  view.scale = Math.min(canvas.width / W, canvas.height / H);
  view.ox = (canvas.width - W * view.scale) / 2;
  view.oy = (canvas.height - H * view.scale) / 2;
  if (changed && root.CubeHost && root.CubeHost.markHudDirty) root.CubeHost.markHudDirty();
  return changed;
}

function toDesign(x, y) {
  return canvasPixelToDesign(x * view.dpr, y * view.dpr, view, W, H);
}

function pointerToDesign(e) {
  const point = pointerToCanvasUV(e, canvas);
  if (!point) return null;
  return canvasPixelToDesign(point.x * canvas.width, point.y * canvas.height, view, W, H);
}

function designRect(rect) {
  const a = toDesign(rect.left, rect.top);
  const b = toDesign(rect.right, rect.bottom);
  return { left: a.x, top: a.y, right: b.x, bottom: b.y };
}

function usable(rect) {
  return rect.right - rect.left >= MIN_HIT * 2 && rect.bottom - rect.top >= MIN_HIT * 3;
}

function layoutBox() {
  if (!snapshot || !snapshot.safeArea) return FALLBACK;
  const safe = designRect(snapshot.safeArea);
  let candidates = [{
    left: Math.max(0, safe.left),
    top: Math.max(0, safe.top),
    right: Math.min(W, safe.right),
    bottom: Math.min(H, safe.bottom)
  }];
  (snapshot.avoidAreas || []).forEach(function (raw) {
    const avoid = designRect(raw);
    candidates = candidates.flatMap(function (r) {
      const left = Math.max(r.left, avoid.left);
      const top = Math.max(r.top, avoid.top);
      const right = Math.min(r.right, avoid.right);
      const bottom = Math.min(r.bottom, avoid.bottom);
      if (left >= right || top >= bottom) return [r];
      return [
        { left: r.left, top: r.top, right: left, bottom: r.bottom },
        { left: right, top: r.top, right: r.right, bottom: r.bottom },
        { left: r.left, top: r.top, right: r.right, bottom: top },
        { left: r.left, top: bottom, right: r.right, bottom: r.bottom }
      ];
    }).filter(usable);
  });
  return candidates.reduce(function (best, r) {
    return !best || (r.right - r.left) * (r.bottom - r.top) > (best.right - best.left) * (best.bottom - best.top) ? r : best;
  }, null) || FALLBACK;
}

const app = {
  title: "奇幻魔方",
  W: W,
  H: H,
  get canvas() { return canvas; },
  get view() { return view; },
  get dpr() { return view.dpr || 1; },
  get font() { return font; },
  get box() { return box; },
  invalidate: invalidate,
  invalidateHud() {
    if (root.CubeHost && root.CubeHost.markHudDirty) root.CubeHost.markHudDirty();
    invalidate();
  },
  applyDesignTransform(target) {
    target.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
  },
  vibrate() {
    if (typeof dy === "undefined" || typeof dy.vibrateShort !== "function") return;
    const now = performance.now();
    if (now - lastVibrateAt < 70) return;
    lastVibrateAt = now;
    dy.vibrateShort({});
  }
};

function loadDetailModule() {
  return import("./scenes/detail.js");
}

function paintHud(target) {
  if (!target) return;
  target.setTransform(1, 0, 0, 1, 0, 0);
  target.clearRect(0, 0, canvas.width, canvas.height);
  if (active) active.render(target);
  if (wanted !== "detail" || activeName === wanted || !box) return;
  app.applyDesignTransform(target);
  target.fillStyle = "#f3e6c8";
  target.fillRect(box.left, box.bottom - MIN_HIT, box.right - box.left, MIN_HIT);
  target.fillStyle = "#3c2a16";
  target.textAlign = "center";
  target.textBaseline = "middle";
  target.font = "28px " + font;
  target.fillText(loadFailed ? "详情加载失败，点此重试" : "正在加载详情…", (box.left + box.right) / 2, box.bottom - MIN_HIT / 2);
}

function render() {
  if (paused || !ctx || !canvas) return;
  if (root.CubeHost && root.CubeHost.hudNeedsPaint && root.CubeHost.hudNeedsPaint()) {
    paintHud(ctx);
    if (root.CubeHost.finishHudPaint) root.CubeHost.finishHudPaint();
  }
  if (root.CubeHost && root.CubeHost.beginFrame) {
    root.CubeHost.beginFrame();
    if (root.FantasyCube && root.FantasyCube.renderFrame) {
      root.FantasyCube.renderFrame(performance.now());
    }
    root.CubeHost.endFrame();
  } else if (root.CubeHost) {
    root.CubeHost.composite();
  }
}

function markReady() {
  if (readyCalled || paused || !active || activeName !== wanted || !box) return;
  readyCalled = true;
  ready();
  setTimeout(function () {
    void root.FantasyCampaign.load();
    void progress.start();
    loadFont().catch(function (err) { console.warn("[font] 中文字体加载失败", err); });
  }, 0);
}

function switchScene(name) {
  if (name !== wanted) {
    active?.cancelPress?.();
    loadFailed = false;
    if (root.CubeHost && root.CubeHost.markHudDirty) root.CubeHost.markHudDirty();
    invalidate();
  }
  wanted = name;
  if (switching || name === activeName || loadFailed) return;
  if (loaded[name]) {
    if (active) active.unmount();
    active = loaded[name]();
    activeName = name;
    active.mount(app);
    render();
    markReady();
    invalidate();
    return;
  }
  if (root.CubeHost && root.CubeHost.markHudDirty) root.CubeHost.markHudDirty();
  switching = loadDetailModule()
    .then(function (mod) { return mod.createScene; })
    .then(function (createScene) { loaded[name] = createScene; })
    .catch(function (err) {
      console.warn("[scene] 加载失败", name, err);
      if (wanted === name) {
        loadFailed = true;
        invalidate();
      }
    })
    .then(function () {
      switching = null;
      switchScene(wanted);
    });
}

function relayout(sizeChanged) {
  box = layoutBox();
  if (active && typeof active.onLayout === "function") active.onLayout(sizeChanged);
  render();
  markReady();
}

function resize() {
  const sizeChanged = applyCanvasSize();
  relayout(sizeChanged);
}

function bindInput() {
  ["pointerdown", "pointermove", "pointerup", "pointercancel"].forEach(function (type) {
    canvas.addEventListener(type, function (e) {
      const point = pointerToDesign(e);
      if (paused || !point) return;
      if (loadFailed && wanted === "detail" && box && type === "pointerup" &&
          point.x >= box.left && point.x <= box.right && point.y >= box.bottom - MIN_HIT && point.y <= box.bottom) {
        loadFailed = false;
        switchScene(wanted);
        invalidate();
      } else if (active && activeName === wanted) {
        active.onPointer(type, point, e);
        invalidate();
      }
    });
  });
}

function invalidate() {
  if (paused || frameId !== null) return;
  last = performance.now();
  frameId = requestAnimationFrame(frame);
}

function frame(now) {
  frameId = null;
  if (paused) return;
  last = now;
  const cubeInfo = root.FantasyCube && root.FantasyCube.inspect ? root.FantasyCube.inspect() : null;
  if (cubeInfo && cubeInfo.qualityTier === "low" && view.dpr > 1) applyCanvasSize();
  if (active?.update) active.update();
  render();
  markReady();
  const cubeBusy = root.FantasyCube && root.FantasyCube.needsFrame ? root.FantasyCube.needsFrame() : true;
  const hudBusy = root.CubeHost && root.CubeHost.hudNeedsPaint ? root.CubeHost.hudNeedsPaint() : false;
  const flashBusy = root.CubeHost && root.CubeHost.flashing ? root.CubeHost.flashing() : false;
  if ((cubeBusy || hudBusy || flashBusy || switching) && frameId === null) frameId = requestAnimationFrame(frame);
}

async function loadFont() {
  const path = "fonts/LXGWWenKai-Subset.ttf";
  let family = typeof dy !== "undefined" && dy.loadFont ? dy.loadFont(path) : null;
  if (!family && typeof FontFace === "function" && typeof document !== "undefined" && document.fonts) {
    const face = await new FontFace("LXGW WenKai", "url(" + path + ")").load();
    document.fonts.add(face);
    family = face.family;
  }
  if (family) {
    font = JSON.stringify(family) + ', "WenQuanYi Micro Hei", serif';
    if (root.CubeHost && root.CubeHost.markHudDirty) root.CubeHost.markHudDirty();
    invalidate();
  }
}

function onLifecycle(state) {
  paused = !state.visible;
  if (paused) {
    active?.cancelPress?.();
    if (root.FantasyCube && root.FantasyCube.pause) root.FantasyCube.pause();
    if (frameId !== null) cancelAnimationFrame(frameId);
    frameId = null;
    return;
  }
  if (root.FantasyCube && root.FantasyCube.resume) root.FantasyCube.resume();
  if (state.type === "show") {
    void root.FantasyCampaign.retryLoad();
    void progress.start();
  }
  switchScene(state.scene ?? "feed");
  invalidate();
}

function start() {
  if (root.CubeHost && root.CubeHost.boot && !root.CubeHost.canvas()) root.CubeHost.boot();
  canvas = root.CubeHost.canvas();
  ctx = root.CubeHost.context();
  if (root.CubeHost.setInvalidate) root.CubeHost.setInvalidate(invalidate);
  applyCanvasSize();
  bindInput();
  window.addEventListener("resize", resize);
  if (typeof dy !== "undefined" && typeof dy.watchSafeArea === "function") {
    dy.watchSafeArea(function (next) {
      snapshot = next;
      relayout(applyCanvasSize());
    });
  } else if (typeof dy !== "undefined") {
    snapshot = dy.getSafeArea ? dy.getSafeArea() : null;
    if (dy.onSafeAreaChange) {
      dy.onSafeAreaChange(function (next) {
        snapshot = next;
        relayout(applyCanvasSize());
      });
    }
  }
  if (typeof dy !== "undefined" && typeof dy.setPreferredFramesPerSecond === "function") {
    dy.setPreferredFramesPerSecond(60);
  }
  const previewScene = new URLSearchParams(location.search).get("scene");
  if (typeof dy !== "undefined" && typeof dy.onLifecycleChange === "function") {
    dy.onLifecycleChange(onLifecycle);
  } else {
    onLifecycle({ type: "init", visible: true, scene: previewScene === "detail" ? "detail" : "feed" });
  }
  if (previewScene === "detail" && wanted !== "detail") {
    onLifecycle({ type: "scene", visible: true, scene: "detail" });
  }
  if (!paused) invalidate();
}

if (root.CubeHost && root.CubeHost.canvas && root.CubeHost.canvas()) {
  start();
} else if (root.CubeHost && root.CubeHost.ready) {
  root.CubeHost.ready.then(start);
} else {
  start();
}
