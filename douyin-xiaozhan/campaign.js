"use strict";
/* Five-level 奇幻魔方 campaign. Canvas UI lives in the scenes; this module owns rules and cloud progress. */
(function (global) {
  var LEVELS = [
    { key: "natural", name: "自然奇境" },
    { key: "eastern", name: "东方山水" },
    { key: "fantasy", name: "奇幻秘境" },
    { key: "civilizations", name: "微缩文明" },
    { key: "original", name: "原版六面" }
  ];
  var TOTAL = LEVELS.length;
  var cleared = 0;
  var currentLevel = 0;
  var moves = 0;
  var mode = "idle";
  var starting = false;
  var hintUntil = 0;
  var loaded = false;
  var loadFailed = false;
  var memoryArchive = "";
  var dirty = false;
  var saving = false;

  function engine() { return global.FantasyCube || null; }

  function titleFor(count) {
    if (count <= 18) return "奇境宗师";
    if (count <= 36) return "拼合巧手";
    if (count <= 64) return "旅人";
    return "初见世界";
  }

  function snapshot() {
    return { v: 1, cleared: cleared };
  }

  function applyArchive(raw) {
    if (!raw) return;
    try {
      var data = typeof raw === "string" ? JSON.parse(raw) : raw;
      var value = data && typeof data.cleared === "number" ? data.cleared : 0;
      if (value < 0) value = 0;
      if (value > TOTAL) value = TOTAL;
      if (value > cleared) cleared = value;
    } catch (err) {}
  }

  function persistLocal(text) {
    memoryArchive = text;
    try {
      if (global.localStorage) global.localStorage.setItem("qihuanMofang.dy.progress", text);
    } catch (err) {}
  }

  function readLocal() {
    if (memoryArchive) return memoryArchive;
    try {
      if (global.localStorage) return global.localStorage.getItem("qihuanMofang.dy.progress") || "";
    } catch (err) {}
    return "";
  }

  function saveCloud() {
    if (!loaded || loadFailed || saving || !dirty) return Promise.resolve(false);
    var text = JSON.stringify(snapshot());
    persistLocal(text);
    dirty = false;
    var api = global.dy;
    if (!api || typeof api.saveArchive !== "function") return Promise.resolve(true);
    saving = true;
    return Promise.resolve(api.saveArchive(text)).then(function (result) {
      saving = false;
      if (!result || !result.ok) {
        dirty = true;
        if (result) console.warn("[云存档] 保存失败", result.code, result.logid || "");
        return false;
      }
      return true;
    }).catch(function () {
      saving = false;
      dirty = true;
      return false;
    });
  }

  function loadCloud() {
    var api = global.dy;
    var fallback = function () {
      applyArchive(readLocal());
      loaded = true;
      loadFailed = false;
    };
    if (!api || typeof api.loadArchive !== "function") {
      fallback();
      return Promise.resolve(cleared);
    }
    return Promise.resolve(api.loadArchive()).then(function (result) {
      if (!result || !result.ok) {
        loadFailed = true;
        applyArchive(readLocal());
        return cleared;
      }
      loadFailed = false;
      loaded = true;
      if (result.exist) applyArchive(result.archive);
      persistLocal(JSON.stringify(snapshot()));
      return cleared;
    }).catch(function () {
      loadFailed = true;
      applyArchive(readLocal());
      return cleared;
    });
  }

  function retryLoad() {
    if (!loadFailed) return Promise.resolve(cleared);
    loadFailed = false;
    return loadCloud();
  }

  function markCleared(level) {
    if (level > cleared) {
      cleared = level;
      dirty = true;
      if (loaded && !loadFailed) saveCloud();
      else persistLocal(JSON.stringify(snapshot()));
    }
  }

  function showClear(level) {
    moves = engine() && engine().inspect ? engine().inspect().historyLength : moves;
    markCleared(level);
    mode = "clear";
    if (global.dy && typeof global.dy.vibrateShort === "function") {
      try { global.dy.vibrateShort({}); } catch (err) {}
    }
  }

  function enterLevel(level) {
    var cube = engine();
    var def = LEVELS[level - 1];
    if (!cube || !def || starting) return Promise.resolve();
    starting = true;
    currentLevel = level;
    moves = 0;
    mode = "loading";
    hintUntil = level === 1 ? Date.now() + 6000 : 0;
    if (global.CubeHost) global.CubeHost.setSuite(def.key);
    return cube.play({
      suite: def.key,
      scramble: true,
      idle: false,
      onClear: function () { showClear(level); },
      onInteract: function () { hintUntil = 0; }
    }).then(function () {
      mode = "play";
    }).catch(function () {
      mode = "idle";
      if (global.CubeHost) global.CubeHost.setSuite("title");
    }).then(function () {
      starting = false;
    });
  }

  function startOrContinue() {
    if (cleared >= TOTAL) {
      cleared = 0;
      dirty = true;
      persistLocal(JSON.stringify(snapshot()));
      if (loaded && !loadFailed) saveCloud();
      return enterLevel(1);
    }
    return enterLevel(Math.max(1, cleared + 1));
  }

  function continueAfterClear() {
    if (currentLevel >= TOTAL) {
      cleared = 0;
      dirty = true;
      persistLocal(JSON.stringify(snapshot()));
      if (loaded && !loadFailed) saveCloud();
      return enterLevel(1);
    }
    return enterLevel(currentLevel + 1);
  }

  function replayLevel() {
    if (mode !== "play" && mode !== "clear") return Promise.resolve();
    return enterLevel(currentLevel || 1);
  }

  function backToIdle() {
    hintUntil = 0;
    mode = "idle";
    currentLevel = 0;
    if (global.CubeHost) global.CubeHost.setSuite("title");
    var cube = engine();
    if (cube) cube.idle("natural");
  }

  function noteMove() {
    if (mode !== "play") return;
    var cube = engine();
    moves = cube && cube.inspect ? cube.inspect().historyLength : moves + 1;
  }

  global.FantasyCampaign = {
    levels: LEVELS,
    total: TOTAL,
    load: loadCloud,
    retryLoad: retryLoad,
    startOrContinue: startOrContinue,
    continueAfterClear: continueAfterClear,
    replayLevel: replayLevel,
    backToIdle: backToIdle,
    enterLevel: enterLevel,
    noteMove: noteMove,
    titleFor: titleFor,
    inspect: function () {
      var cube = engine();
      var liveMoves = cube && cube.inspect ? cube.inspect().historyLength : moves;
      return {
        mode: mode,
        cleared: cleared,
        currentLevel: currentLevel,
        moves: liveMoves,
        title: titleFor(liveMoves),
        hint: hintUntil > Date.now(),
        levelName: currentLevel ? LEVELS[currentLevel - 1].name : "",
        last: currentLevel >= TOTAL,
        starting: starting
      };
    }
  };
  if (typeof global.publishSceneModule === "function") global.publishSceneModule("FantasyCampaign", global.FantasyCampaign);
})(((typeof GameGlobal !== "undefined" && GameGlobal && typeof GameGlobal.SceneCubeRoot === "function" && GameGlobal.SceneCubeRoot()) || (typeof GameGlobal !== "undefined" && GameGlobal) || (typeof globalThis !== "undefined" && globalThis) || (typeof window !== "undefined" && window) || self));
