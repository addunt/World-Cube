"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");

const rootDir = path.join(__dirname, "..");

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

function createSandbox() {
  const sandbox = {
    console,
    document: {
      hidden: false,
      addEventListener() {},
      getElementById() { return null; }
    },
    innerWidth: 390,
    innerHeight: 844,
    devicePixelRatio: 1,
    performance: { now: () => 1000 },
    requestAnimationFrame() { return 1; },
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
    Event: function Event() {},
    matchMedia() { return { matches: true }; },
    addEventListener() {}
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.GameGlobal = sandbox;
  sandbox.SceneCubeRoot = function () { return sandbox; };
  return sandbox;
}

function loadEngine() {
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
    "engine/cube.js"
  ];
  for (const file of files) loadClassic(sandbox, file);
  return sandbox;
}

function mockGl() {
  return new Proxy({
    getShaderParameter() { return true; },
    getProgramParameter() { return true; }
  }, {
    get(target, prop) {
      if (prop in target) return target[prop];
      return function () { return {}; };
    }
  });
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const hypot = (v) => Math.hypot(v[0], v[1], v[2]);
const finite = (v) => v.every((n) => Number.isFinite(n));

function assertOrthonormal(axes, label) {
  assert.ok(finite(axes.right) && finite(axes.up) && finite(axes.eye), label + " has NaN");
  assert.ok(Math.abs(hypot(axes.right) - 1) < 1e-6, label + " right length");
  assert.ok(Math.abs(hypot(axes.up) - 1) < 1e-6, label + " up length");
  assert.ok(Math.abs(hypot(axes.eye) - 1) < 1e-6, label + " eye length");
  assert.ok(Math.abs(dot(axes.right, axes.up)) < 1e-6, label + " right·up");
  assert.ok(Math.abs(dot(axes.right, axes.eye)) < 1e-6, label + " right·eye");
  assert.ok(Math.abs(dot(axes.up, axes.eye)) < 1e-6, label + " up·eye");
  const cx = axes.right[1] * axes.up[2] - axes.right[2] * axes.up[1];
  const cy = axes.right[2] * axes.up[0] - axes.right[0] * axes.up[2];
  const cz = axes.right[0] * axes.up[1] - axes.right[1] * axes.up[0];
  assert.ok(Math.hypot(cx - axes.eye[0], cy - axes.eye[1], cz - axes.eye[2]) < 1e-5, label + " handedness");
}

function inside(point, corners) {
  let sign = 0;
  for (let i = 0; i < corners.length; i++) {
    const a = corners[i], b = corners[(i + 1) % corners.length];
    const k = (b[0] - a[0]) * (point[1] - a[1]) - (b[1] - a[1]) * (point[0] - a[0]);
    if (Math.abs(k) < .01) continue;
    const direction = Math.sign(k);
    if (sign && direction !== sign) return false;
    sign = direction;
  }
  return true;
}

test("continuous downward orbit stays orthonormal past 90, 180 and 360 degrees", () => {
  const { GroundCamera } = loadEngine();
  let view = [0.16, 0.40, 1.08, 0, 0, 0.08, 0];
  const start = GroundCamera.axes(view);
  assertOrthonormal(start, "start");
  let previousUp = start.up;
  let rolled = 0;
  const marks = { 90: false, 180: false, 360: false };
  for (let step = 1; step <= 420; step++) {
    view = GroundCamera.orbit(view, 0, 2);
    const axes = GroundCamera.axes(view);
    assertOrthonormal(axes, "step " + step);
    const cosine = Math.max(-1, Math.min(1, dot(previousUp, axes.up)));
    const delta = Math.acos(cosine);
    assert.ok(delta > 0.01 && delta < 0.03, "rotation stays continuous at step " + step + " delta=" + delta);
    rolled += delta;
    previousUp = axes.up;
    const degrees = rolled * 180 / Math.PI;
    if (!marks[90] && degrees >= 90) {
      marks[90] = true;
      assert.ok(axes.eye[1] > start.eye[1], "past 90 degrees the camera has climbed");
    }
    if (!marks[180] && degrees >= 180) {
      marks[180] = true;
      assert.ok(axes.up[1] < 0, "180 degree roll inverts camera up");
    }
    if (!marks[360] && degrees >= 360) {
      marks[360] = true;
      assert.ok(dot(axes.eye, start.eye) > 0.98, "full roll returns near the start eye");
      assert.ok(dot(axes.up, start.up) > 0.98, "full roll returns near the start up");
    }
  }
  assert.equal(marks[90] && marks[180] && marks[360], true);
  assert.ok(rolled > Math.PI * 2, "downward drag is unlimited");
});

test("horizontal and diagonal orbit keep a free camera basis", () => {
  const { GroundCamera } = loadEngine();
  let view = GroundCamera.toRigid([0.16, 0.40, 1.08, 0, 0, 0.08, 0]);
  const start = GroundCamera.axes(view);
  view = GroundCamera.orbit(view, 40, 0);
  const right = GroundCamera.axes(view);
  assertOrthonormal(right, "right drag");
  assert.ok(right.eye[0] < start.eye[0], "right swipe turns the cube right");
  for (let i = 0; i < 80; i++) view = GroundCamera.orbit(view, 6, 5);
  assertOrthonormal(GroundCamera.axes(view), "diagonal drag");
});

test("inverted pose keeps sticker picking and moveForPick aligned with the screen swipe", () => {
  const engine = loadEngine();
  const { GroundCamera, CubeState, HabitatRenderer, FantasyCube } = engine;
  let view = [0.16, 0.40, 1.08, 0, 0, 0.08, 0];
  const target = Math.PI;
  let rolled = 0;
  let previousUp = GroundCamera.axes(view).up;
  while (rolled < target) {
    view = GroundCamera.orbit(view, 0, 4);
    const axes = GroundCamera.axes(view);
    rolled += Math.acos(Math.max(-1, Math.min(1, dot(previousUp, axes.up))));
    previousUp = axes.up;
  }
  const inverted = GroundCamera.axes(view);
  assert.ok(inverted.up[1] < -0.5, "camera is upside down");

  const getCamera = HabitatRenderer(mockGl(), engine.CubeHabitats, {}).getCamera;
  const camera = getCamera(view, 390, 844);
  const cubies = CubeState.create();
  const picks = [];
  for (const cubie of cubies) {
    for (const sticker of cubie.stickers) {
      const frame = CubeState.groundFrame(cubie, sticker.face);
      const incidence = dot(frame.normal, camera.eye);
      if (incidence <= .05) continue;
      const extent = .491;
      const anchor = frame.origin.map((n, i) => n + frame.normal[i] * extent);
      const points = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, y]) =>
        camera.project(anchor.map((n, i) => n + frame.right[i] * x * extent + frame.forward[i] * y * extent))
      );
      picks.push({ cubie, sticker, normal: frame.normal, points, anchor, depth: dot(anchor, camera.eye) });
    }
  }
  picks.sort((a, b) => b.depth - a.depth);
  assert.ok(picks.length >= 9, "inverted view still sees a face");
  const hit = picks[0];
  const center = camera.project(hit.anchor);
  assert.equal(inside(center, hit.points), true, "projected sticker center stays inside its pick quad");
  const owner = picks.find((item) => inside(center, item.points));
  assert.equal(owner.cubie.id, hit.cubie.id);
  assert.equal(owner.sticker.face, hit.sticker.face);

  const swipes = [[36, 0], [-36, 0], [0, 36], [0, -36]];
  for (const [dx, dy] of swipes) {
    const move = FantasyCube.moveForPick(hit, dx, dy, camera);
    assert.ok(move, "swipe " + dx + "," + dy + " resolves a layer");
    assert.notEqual(Math.abs(hit.normal["xyz".indexOf(move.axis)]), 1);
    assert.equal(move.layer, hit.cubie.pos["xyz".indexOf(move.axis)]);
    const moved = camera.project(CubeState.rotate(hit.anchor, move.axis, 0.12 * move.dir));
    const rx = moved[0] - center[0], ry = moved[1] - center[1];
    assert.ok(rx * dx + ry * dy > 0, "inverted swipe " + dx + "," + dy + " turns with the finger");
  }
});

test("camera SLERP takes the shortest path and stays orthonormal", () => {
  const { GroundCamera } = loadEngine();
  const from = [0.16, 0.40, 1.08, 0, 0, 0.08, 0];
  const to = GroundCamera.habitat("PX", -23, 40, 1.21, 1.43);
  const mid = GroundCamera.between(from, to, 0.5);
  assert.equal(mid.length, 8);
  assertOrthonormal(GroundCamera.axes(mid), "mid SLERP");
  assert.deepEqual(GroundCamera.between(from, to, 0), from);
  assert.deepEqual(GroundCamera.between(from, to, 1), to);

  let tumbled = from;
  for (let i = 0; i < 90; i++) tumbled = GroundCamera.orbit(tumbled, 0, 4);
  const recovered = [];
  for (const t of [0, 0.25, 0.5, 0.75, 1]) {
    const pose = GroundCamera.between(tumbled, from, t);
    assertOrthonormal(GroundCamera.axes(pose), "recover t=" + t);
    recovered.push(GroundCamera.axes(pose).eye);
  }
  const span = Math.acos(Math.max(-1, Math.min(1, dot(recovered[0], recovered[4]))));
  const walked = recovered.slice(1).reduce((sum, eye, i) =>
    sum + Math.acos(Math.max(-1, Math.min(1, dot(recovered[i], eye)))), 0);
  assert.ok(walked < span + 0.05, "SLERP follows the short arc");
  assert.ok(dot(GroundCamera.axes(GroundCamera.between(tumbled, from, 1)).eye, GroundCamera.axes(from).eye) > 0.999);
});

test("source drops the pitch clamp and keeps coalesced orbit updates", () => {
  const cube = fs.readFileSync(path.join(rootDir, "engine/cube.js"), "utf8");
  const camera = fs.readFileSync(path.join(rootDir, "engine/ground-camera.js"), "utf8");
  assert.doesNotMatch(cube, /1\.53/);
  assert.match(cube, /GroundCamera\.orbit\(view, ddx, ddy\)/);
  assert.match(camera, /function orbit\(/);
  const moveBlock = cube.slice(cube.indexOf('if (type === "pointermove")'), cube.indexOf("if (pointer && pointer.held && pointer.id === pointerId)"));
  assert.doesNotMatch(moveBlock, /draw\(/);
  assert.match(moveBlock, /wake\(\)/);
});
