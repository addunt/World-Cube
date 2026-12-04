"use strict";

function ownKeys(e, r) { var t = Object.keys(e); if (Object.getOwnPropertySymbols) { var o = Object.getOwnPropertySymbols(e); r && (o = o.filter(function (r) { return Object.getOwnPropertyDescriptor(e, r).enumerable; })), t.push.apply(t, o); } return t; }
function _objectSpread(e) { for (var r = 1; r < arguments.length; r++) { var t = null != arguments[r] ? arguments[r] : {}; r % 2 ? ownKeys(Object(t), !0).forEach(function (r) { _defineProperty(e, r, t[r]); }) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(t)) : ownKeys(Object(t)).forEach(function (r) { Object.defineProperty(e, r, Object.getOwnPropertyDescriptor(t, r)); }); } return e; }
function _defineProperty(e, r, t) { return (r = _toPropertyKey(r)) in e ? Object.defineProperty(e, r, { value: t, enumerable: !0, configurable: !0, writable: !0 }) : e[r] = t, e; }
function _toPropertyKey(t) { var i = _toPrimitive(t, "string"); return "symbol" == typeof i ? i : i + ""; }
function _toPrimitive(t, e) { if ("object" != typeof t || !t) return t; var r; if ("undefined" != typeof Symbol && void 0 !== (r = t[Symbol.toPrimitive])) { var i = r.call(t, e || "default"); if ("object" != typeof i) return i; throw new TypeError("@@toPrimitive must return a primitive value."); } return ("string" === e ? String : Number)(t); }
(() => {
  const SCRAMBLE_DEPTH = 8;
  const AXES = ["x", "y", "z"];
  const LAYERS = [-1, 0, 1];
  const DIRS = [-1, 1];
  const stageCanvas = document.getElementById("world");
  const fallbackEl = document.getElementById("fallback");
  const retryButton = document.getElementById("retry-webgl");
  let resolveStartup;
  const startupReady = new Promise(resolve => {
    resolveStartup = resolve;
  });
  let qualityTier = "standard";
  let recoverCount = 0;
  const MAX_RECOVER = 3;
  let pageHidden = !!document.hidden;
  let hiddenAt = 0;
  let mainGl = null;
  let mainRenderer = null;
  let contextDead = false;
  let booted = false;
  let listenersBound = false;
  let restoreWorld = null;
  let pauseActivity = null;
  let resumeActivity = null;
  let stopLoop = null;
  const frameSamples = [];
  function $(id) {
    return document.getElementById(id);
  }
  function fallbackMessage(text) {
    const node = fallbackEl && fallbackEl.querySelector(".fallback-message");
    if (node) node.textContent = text;
  }
  function showFallback(text) {
    if (text) fallbackMessage(text);
    if (fallbackEl) fallbackEl.hidden = false;
  }
  function hideFallback() {
    if (fallbackEl) fallbackEl.hidden = true;
  }
  function createGl(antialias) {
    if (!stageCanvas) return null;
    const opts = {
      alpha: true,
      antialias: !!antialias,
      premultipliedAlpha: true
    };
    try {
      return stageCanvas.getContext("webgl", opts) || stageCanvas.getContext("experimental-webgl", opts);
    } catch (err) {
      return null;
    }
  }
  function densityFor(width, height) {
    const w = Math.max(1, width),
      h = Math.max(1, height);
    const cap = qualityTier === "low" ? 1 : 1.5;
    const budget = qualityTier === "low" ? 1000000 : 2000000;
    return Math.min(window.devicePixelRatio || 1, cap, Math.sqrt(budget / (w * h)));
  }
  function capturePointer(target, id) {
    try {
      if (target && typeof target.setPointerCapture === "function") target.setPointerCapture(id);
    } catch (err) {}
  }
  function releaseCaptured(target, id) {
    try {
      if (!target || typeof target.releasePointerCapture !== "function") return;
      if (typeof target.hasPointerCapture === "function") {
        if (id !== undefined && target.hasPointerCapture(id)) target.releasePointerCapture(id);
      } else if (id !== undefined) {
        target.releasePointerCapture(id);
      }
    } catch (err) {}
  }
  function cloneValue(value) {
    try {
      return JSON.parse(JSON.stringify(value));
    } catch (err) {
      return null;
    }
  }
  let suite = "natural";
  let mode = "idle";
  let interactive = false;
  let onClear = null;
  let onInteract = null;
  let solvedThisScramble = false;
  let playRequest = 0;
  const state = CubeState;
  const art = CubeHabitats;
  const faces = Object.entries(state.faces);
  const atlasOf = _objectSpread({}, art.suites.natural && art.suites.natural.atlasOf || {});
  let sceneById = new Map((art.suites.natural && art.suites.natural.scenes || []).map(scene => [scene.id, scene]));
  const portrait = GroundCamera.habitat;
  const azimuth = {
    PY: 24,
    PZ: 16,
    PX: -23,
    NX: 18,
    NZ: 26,
    NY: -16
  };
  const naturalAngles = {
    PY: [12, 34],
    PZ: [14, 42],
    PX: [40, 32],
    NX: [-12, 32],
    NZ: [22, 40],
    NY: [-24, 38]
  };
  const faceOrder = ["PZ", "PX", "PY", "NX", "NZ", "NY"];
  const axisIndex = {
    x: 0,
    y: 1,
    z: 2
  };
  const quarter = Math.PI / 2;
  const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
  const now = () => performance.now() / 1000;
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const ease = t => {
    const q = clamp(t);
    return q * q * (3 - 2 * q);
  };
  const turnEase = t => {
    const q = ease(t);
    return ease(q * .7 + t * .3);
  };
  let renderer = null;
  let lastView,
    pickable = [];
  let cubies = state.create();
  let view = [.12, .42, 1.05, 0, 0, .08, 0];
  let closeView = false,
    focusedFace = null,
    pendingFit = false;
  let animation = null,
    cameraMove = null;
  let lastManualTime = 0,
    manualStart = 0,
    raf = 0,
    lastFrameClock = 0;
  let pointer = null;
  const history = [];
  let idleOffset = 0;
  function getCamera(viewArg, w, h) {
    return renderer.getCamera(viewArg, w, h);
  }
  function sceneView(face, low) {
    const original = portrait(face, azimuth[face] + (low ? 16 : 0), low ? 26 : 40, low ? 1.40 : 1.21, low ? 1.78 : 1.43);
    let candidate = original;
    if (art.suites[suite] && art.suites[suite].angles) {
      const [a, h, la, lh, x, y] = art.suites[suite].angles[face];
      candidate = portrait(face, low ? la : a, low ? lh : h, low ? 1.30 : 1.21, low ? 1.78 : 1.43, low ? x : 0, low ? y : 0);
    } else if (suite === "natural" && !low) {
      const [a, h] = naturalAngles[face];
      candidate = portrait(face, a, h, 1.21, 1.43);
    }
    return HabitatFraming.fit(candidate, HabitatFraming.points(art, atlasOf, cubies, low ? face : null), stageCanvas.clientWidth, stageCanvas.clientHeight, getCamera);
  }

  // Title (idle) only: raise the cube so it sits between the top of the
  // stage and the bottom title plaque, not in the geometric center of the
  // full canvas. Play mode keeps the default fit.
  const TITLE_CUBE_LIFT = 0.10;
  function overviewCamera() {
    const base = [.16, .40, 1.08, 0, 0, .08, 0];
    if (!renderer) return base.slice();
    const width = stageCanvas.clientWidth;
    const height = stageCanvas.clientHeight;
    const result = HabitatFraming.fit(base, HabitatFraming.points(art, atlasOf, cubies), width, height, getCamera);
    if (mode === "idle" && width > 0 && height > 0) {
      const unitScale = Math.min(width, height) * 0.166 * (result[2] || 1);
      const dy = height * TITLE_CUBE_LIFT / unitScale;
      const {
        up
      } = GroundCamera.axes(result);
      for (let k = 0; k < 3; k++) result[k + 4] -= up[k] * dy;
    }
    return result;
  }
  function paint(model, move, angle, camera, t) {
    if (!renderer || contextDead) return {
      camera: lastView,
      picks: pickable
    };
    const result = renderer.paint(model, move, angle, camera, t, stageCanvas, densityFor(stageCanvas.clientWidth, stageCanvas.clientHeight));
    lastView = result.camera;
    pickable = result.picks;
  }
  function visibleFace(camera) {
    if (suite !== "original" && focusedFace) return focusedFace;
    const focus = camera.slice(4, 7);
    const dir = Math.hypot(...focus) > .65 ? focus : getCamera(camera, 1, 1).eye;
    return faces.reduce((best, item) => dot(item[1].normal, dir) > dot(best[1].normal, dir) ? item : best)[0];
  }
  function readFace(model, name) {
    const stickers = state.faceLayout(model, name);
    const counts = new Map();
    for (const sticker of stickers) counts.set(sticker.face, (counts.get(sticker.face) || 0) + 1);
    const lead = [...counts].sort((a, b) => b[1] - a[1])[0];
    if (!lead) return {
      id: null,
      count: 0,
      parts: 0,
      aligned: false
    };
    const anchor = stickers[0];
    const aligned = lead[1] === 9 && stickers.every(sticker => {
      if (sticker.turns !== anchor.turns) return false;
      let {
        col,
        row
      } = sticker;
      for (let i = 0; i < sticker.turns; i++) [col, row] = [2 - row, col];
      return col === sticker.targetCol && row === sticker.targetRow;
    });
    return {
      id: atlasOf[lead[0]],
      count: lead[1],
      parts: counts.size,
      aligned
    };
  }
  function isCubeAligned(model) {
    return faceOrder.every(name => readFace(model, name).aligned);
  }
  function randomMove(previous) {
    for (let i = 0; i < 48; i++) {
      const move = {
        axis: AXES[Math.floor(Math.random() * AXES.length)],
        layer: LAYERS[Math.floor(Math.random() * LAYERS.length)],
        dir: DIRS[Math.floor(Math.random() * DIRS.length)]
      };
      if (previous && previous.axis === move.axis && previous.layer === move.layer) continue;
      return move;
    }
    return {
      axis: "y",
      layer: 1,
      dir: 1
    };
  }
  function makeScramble() {
    for (let attempt = 0; attempt < 16; attempt++) {
      let next = state.create();
      let last = null;
      for (let i = 0; i < SCRAMBLE_DEPTH; i++) {
        const move = randomMove(last);
        next = state.turn(next, move);
        last = move;
      }
      if (!isCubeAligned(next)) return next;
    }
    let fallback = state.create();
    fallback = state.turn(fallback, {
      axis: "x",
      layer: 1,
      dir: 1
    });
    fallback = state.turn(fallback, {
      axis: "y",
      layer: 0,
      dir: -1
    });
    fallback = state.turn(fallback, {
      axis: "z",
      layer: -1,
      dir: 1
    });
    fallback = state.turn(fallback, {
      axis: "x",
      layer: 0,
      dir: -1
    });
    fallback = state.turn(fallback, {
      axis: "y",
      layer: 1,
      dir: 1
    });
    fallback = state.turn(fallback, {
      axis: "z",
      layer: 1,
      dir: -1
    });
    fallback = state.turn(fallback, {
      axis: "x",
      layer: -1,
      dir: 1
    });
    fallback = state.turn(fallback, {
      axis: "y",
      layer: -1,
      dir: -1
    });
    return fallback;
  }
  function markUndo() {
    const button = $("undo");
    if (button) button.disabled = animation !== null || history.length === 0 || !interactive || mode !== "play";
  }
  function markCloseView() {
    const button = $("close-view");
    if (button) button.setAttribute("aria-pressed", String(closeView));
  }
  function applyPendingFit() {
    if (!pendingFit || cameraMove || animation) return;
    pendingFit = false;
    if (!focusedFace || closeView && !(art.suites[suite] && art.suites[suite].angles)) return;
    if (art.suites[suite] && art.suites[suite].angles) {
      view = sceneView(focusedFace, closeView);
      return;
    }
    const resizeView = view.slice();
    resizeView[2] = 1.21;
    view = HabitatFraming.fit(resizeView, HabitatFraming.points(art, atlasOf, cubies), stageCanvas.clientWidth, stageCanvas.clientHeight, getCamera);
  }
  function maybeDeclareClear() {
    if (mode !== "play" || solvedThisScramble || animation || !isCubeAligned(cubies)) return;
    solvedThisScramble = true;
    interactive = false;
    markUndo();
    try {
      document.dispatchEvent(new Event("fantasycube:cleared"));
    } catch (err) {}
    if (typeof onClear === "function") onClear();
  }
  function draw(clock, advanceCamera = true) {
    const modelTime = lastManualTime + (motionPreference.matches ? 0 : clock - manualStart);
    if (cameraMove && advanceCamera) {
      const u = clamp((clock - cameraMove.start) / cameraMove.duration);
      view = GroundCamera.between(cameraMove.from, cameraMove.to, ease(u));
      if (u === 1) cameraMove = null;
    }
    if (animation) {
      const active = animation;
      const u = clamp((clock - active.start) / active.duration);
      if (u === 1) {
        cubies = state.turn(cubies, active.move);
        if (active.remember) history.push(active.move);
        animation = null;
        applyPendingFit();
        paint(cubies, null, 0, view, modelTime);
        markUndo();
        maybeDeclareClear();
        return;
      }
      applyPendingFit();
      paint(cubies, active.move, active.move.dir * quarter * turnEase(u), view, modelTime);
    } else {
      applyPendingFit();
      const idleView = view.slice();
      if (mode === "idle" && !motionPreference.matches) {
        idleView[0] = view[0] + Math.sin((clock + idleOffset) * 0.22) * 0.28;
        idleView[1] = view[1] + Math.cos((clock + idleOffset) * 0.16) * 0.06;
      }
      paint(cubies, null, 0, idleView, modelTime);
    }
    markUndo();
  }
  function shiftClocks(seconds) {
    if (!seconds) return;
    manualStart += seconds;
    if (animation) animation.start += seconds;
    if (cameraMove) cameraMove.start += seconds;
    idleOffset -= seconds;
  }
  function considerDowngrade(dtMs) {
    if (qualityTier === "low" || !(dtMs > 0) || dtMs > 250) return;
    frameSamples.push(dtMs);
    if (frameSamples.length > 90) frameSamples.shift();
    if (frameSamples.length >= 45) {
      const sorted = frameSamples.slice().sort((a, b) => a - b);
      const median = sorted[Math.floor(sorted.length / 2)];
      if (median > 42) {
        qualityTier = "low";
        frameSamples.length = 0;
      }
    }
  }
  function refresh(clock) {
    raf = 0;
    if (pageHidden || contextDead) return;
    if (lastFrameClock) considerDowngrade(clock - lastFrameClock);
    lastFrameClock = clock;
    draw(clock / 1000);
    if (mode === "idle" || animation || cameraMove || mode === "play" && !motionPreference.matches) schedule();
  }
  function schedule() {
    if (pageHidden || contextDead) return;
    if (!raf) raf = requestAnimationFrame(refresh);
  }
  function look(face, near) {
    if (mode !== "play") return;
    if (animation) return;
    closeView = near;
    focusedFace = face;
    pendingFit = false;
    markCloseView();
    const goal = near ? sceneView(face, true) : overviewCamera();
    if (motionPreference.matches) {
      view = goal;
      draw(now(), false);
    } else {
      cameraMove = {
        from: view,
        to: goal,
        start: now(),
        duration: .64
      };
      schedule();
    }
  }
  function turn(move, remember = true) {
    if (mode !== "play" || !interactive || animation) return false;
    cameraMove = null;
    if (motionPreference.matches) {
      cubies = state.turn(cubies, move);
      if (remember) history.push(move);
      draw(now());
      maybeDeclareClear();
    } else {
      animation = {
        move,
        remember,
        start: now(),
        duration: .55
      };
      schedule();
    }
    markUndo();
    return true;
  }
  function applyLevelState(options) {
    if (renderer && renderer.release && suite) renderer.release();
    const key = options.suite || "natural";
    suite = key;
    Object.assign(atlasOf, art.suites[key].atlasOf);
    sceneById = new Map(art.suites[key].scenes.map(scene => [scene.id, scene]));
    mode = options.idle ? "idle" : "play";
    interactive = !options.idle;
    onClear = options.onClear || null;
    onInteract = options.onInteract || null;
    solvedThisScramble = false;
    closeView = false;
    focusedFace = null;
    pendingFit = false;
    animation = null;
    cameraMove = null;
    history.length = 0;
    if (pointer && pointer.held) {
      releaseCaptured(stageCanvas, pointer.id);
      pointer = null;
    }
    cubies = options.scramble ? makeScramble() : state.create();
    lastManualTime = 0;
    manualStart = now();
    idleOffset = 0;
    view = overviewCamera();
    markCloseView();
    markUndo();
    draw(manualStart, false);
    if (!motionPreference.matches) schedule();
  }
  function play(options) {
    const request = ++playRequest;
    const key = options.suite || "natural";
    const begin = () => {
      if (request !== playRequest) return;
      applyLevelState(options);
    };
    if (art.isReady(key)) {
      begin();
      return Promise.resolve();
    }
    return art.ensureSuite(key).then(() => {
      if (request === playRequest) begin();
    });
  }
  function rescramble() {
    if (mode !== "play") return;
    applyLevelState({
      suite,
      scramble: true,
      idle: false,
      onClear,
      onInteract
    });
  }
  function undoMove() {
    if (mode !== "play" || !interactive || animation) return;
    const move = history.at(-1);
    if (move && turn(state.inverse(move), false)) history.pop();
    markUndo();
  }
  function toggleCloseView() {
    if (mode !== "play") return;
    const face = visibleFace(view);
    look(face, !closeView);
  }
  function inside([x, y], points) {
    let sign = 0;
    for (let i = 0; i < points.length; i++) {
      const a = points[i],
        b = points[(i + 1) % points.length];
      const k = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
      if (Math.abs(k) < .01) continue;
      const direction = Math.sign(k);
      if (sign && direction !== sign) return false;
      sign = direction;
    }
    return true;
  }
  function moveForPick(hit, dx, dy) {
    const base = lastView.project(hit.anchor);
    const options = [];
    for (const [axis, index] of Object.entries(axisIndex)) {
      if (Math.abs(hit.normal[index]) > .9) continue;
      const moved = lastView.project(state.rotate(hit.anchor, axis, .12));
      const rx = moved[0] - base[0],
        ry = moved[1] - base[1];
      const length = Math.hypot(rx, ry);
      if (length < .01) continue;
      const agreement = (rx * dx + ry * dy) / length;
      options.push({
        axis,
        layer: hit.cubie.pos[index],
        dir: agreement < 0 ? -1 : 1,
        score: Math.abs(agreement)
      });
    }
    options.sort((a, b) => b.score - a.score);
    return options[0];
  }
  function bindStage() {
    if (listenersBound) return;
    listenersBound = true;
    stageCanvas.addEventListener("pointerdown", event => {
      if (mode !== "play" || !interactive || animation || pointer && pointer.held) return;
      if (event.button > 0) return;
      const rect = stageCanvas.getBoundingClientRect();
      const point = [event.clientX - rect.left, event.clientY - rect.top];
      const hit = pickable.find(item => inside(point, item.points));
      cameraMove = null;
      if (typeof onInteract === "function") onInteract();
      pointer = {
        held: true,
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        view: view.slice(),
        hit,
        done: false
      };
      capturePointer(stageCanvas, event.pointerId);
    });
    stageCanvas.addEventListener("pointermove", event => {
      if (!pointer || !pointer.held || pointer.id !== event.pointerId || pointer.done) return;
      const dx = event.clientX - pointer.x,
        dy = event.clientY - pointer.y;
      if (pointer.hit) {
        if (Math.hypot(dx, dy) < 12) return;
        const move = moveForPick(pointer.hit, dx, dy);
        if (move) {
          pointer.done = true;
          turn({
            axis: move.axis,
            layer: move.layer,
            dir: move.dir
          });
        }
      } else {
        view = [pointer.view[0] - dx * .009, clamp(pointer.view[1] + dy * .009, -1.53, 1.53), ...pointer.view.slice(2)];
        closeView = false;
        focusedFace = null;
        markCloseView();
        draw(now());
        schedule();
      }
    });
    for (const eventName of ["pointerup", "pointercancel", "lostpointercapture"]) {
      stageCanvas.addEventListener(eventName, event => {
        if (pointer && pointer.held && pointer.id === event.pointerId) pointer = null;
      });
    }
    function onStageResize() {
      if (focusedFace && closeView) pendingFit = true;
      if (mode === "idle" || !closeView && !cameraMove && !animation) view = overviewCamera();
      draw(now(), false);
    }
    new ResizeObserver(onStageResize).observe(stageCanvas.parentElement || stageCanvas);
    window.addEventListener("xhs:content-resize", onStageResize);
  }
  function createRenderer() {
    renderer = HabitatRenderer(mainGl, art, atlasOf);
    mainRenderer = renderer;
  }
  function boot() {
    if (!mainGl) mainGl = createGl(qualityTier !== "low");
    if (!mainGl) {
      showFallback("当前环境无法绘制三维画面。可点击重试；若仍失败，请换一台支持 WebGL 的设备。");
      resolveStartup();
      return false;
    }
    hideFallback();
    contextDead = false;
    try {
      createRenderer();
    } catch (err) {
      mainGl = null;
      showFallback("画面初始化失败。可点击重试。");
      resolveStartup();
      return false;
    }
    bindStage();
    cubies = state.create();
    view = overviewCamera();
    lastManualTime = 0;
    manualStart = now();
    draw(manualStart, false);
    booted = true;
    restoreWorld = function () {
      if (!mainGl) mainGl = createGl(qualityTier !== "low");
      if (!mainGl) {
        contextDead = true;
        showFallback("画面恢复失败。可点击重试。");
        return false;
      }
      try {
        createRenderer();
        contextDead = false;
        hideFallback();
        draw(now(), false);
        schedule();
        return true;
      } catch (err) {
        contextDead = true;
        showFallback("画面恢复失败。可点击重试。");
        return false;
      }
    };
    pauseActivity = function () {
      pageHidden = true;
      hiddenAt = performance.now();
      lastFrameClock = 0;
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };
    resumeActivity = function () {
      if (pageHidden && hiddenAt) shiftClocks((performance.now() - hiddenAt) / 1000);
      pageHidden = false;
      hiddenAt = 0;
      lastFrameClock = 0;
      if (!contextDead) {
        draw(now(), false);
        schedule();
      }
    };
    stopLoop = function () {
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
      lastFrameClock = 0;
    };
    if (!motionPreference.matches) schedule();
    resolveStartup();
    return true;
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (pauseActivity) pauseActivity();else {
        pageHidden = true;
        hiddenAt = performance.now();
      }
    } else if (resumeActivity) {
      resumeActivity();
    } else {
      pageHidden = false;
      hiddenAt = 0;
    }
  });
  if (stageCanvas) {
    stageCanvas.addEventListener("webglcontextlost", event => {
      try {
        event.preventDefault();
      } catch (err) {}
      contextDead = true;
      if (stopLoop) stopLoop();
      if (mainRenderer && mainRenderer.lost) mainRenderer.lost();
      mainRenderer = null;
      mainGl = null;
    });
    stageCanvas.addEventListener("webglcontextrestored", () => {
      if (recoverCount >= MAX_RECOVER) {
        contextDead = true;
        showFallback("画面已中断。可点击重试，不会自动循环恢复。");
        return;
      }
      recoverCount += 1;
      contextDead = false;
      if (restoreWorld) restoreWorld();else boot();
    });
  }
  if (retryButton) {
    retryButton.addEventListener("click", () => {
      recoverCount = 0;
      contextDead = false;
      hideFallback();
      if (restoreWorld) {
        mainGl = createGl(qualityTier !== "low");
        restoreWorld();
      } else boot();
    });
  }
  window.FantasyCube = {
    ready: startupReady,
    scrambleDepth: SCRAMBLE_DEPTH,
    play,
    idle(suiteKey) {
      return play({
        suite: suiteKey || "natural",
        scramble: false,
        idle: true
      });
    },
    rescramble,
    undo: undoMove,
    toggleCloseView,
    debugSolve() {
      if (mode !== "play") return false;
      cubies = state.create();
      history.length = 0;
      animation = null;
      cameraMove = null;
      view = overviewCamera();
      markUndo();
      draw(now(), false);
      maybeDeclareClear();
      return true;
    },
    inspect() {
      return {
        suite,
        mode,
        interactive,
        aligned: isCubeAligned(cubies),
        qualityTier,
        closeView,
        historyLength: history.length,
        scrambleDepth: SCRAMBLE_DEPTH,
        view: view.slice(),
        cubies: cloneValue(cubies)
      };
    }
  };
  window.sceneCube = {
    ready: startupReady,
    inspect: () => window.FantasyCube.inspect()
  };
  boot();
})();