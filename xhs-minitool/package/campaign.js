"use strict";

/* Campaign flow for 奇幻魔方: five fixed levels, progress only, no mid-twist save. */
(function (global) {
  var LEVELS = [{
    key: "natural",
    name: "自然奇境"
  }, {
    key: "eastern",
    name: "东方山水"
  }, {
    key: "fantasy",
    name: "奇幻秘境"
  }, {
    key: "civilizations",
    name: "微缩文明"
  }, {
    key: "original",
    name: "原版六面"
  }];
  var STORAGE_KEY = "qihuanMofang.progress";
  var TOTAL = LEVELS.length;
  var cleared = 0;
  var currentLevel = 0;
  var hintTimer = 0;
  var starting = false;
  function $(id) {
    return document.getElementById(id);
  }
  function host() {
    return global.XhsHost || null;
  }
  function engine() {
    return global.FantasyCube || null;
  }
  function show(el, on) {
    if (!el) return;
    el.hidden = !on;
  }
  function titleCta() {
    if (cleared <= 0) return {
      label: "开始游戏",
      level: 1,
      reset: false
    };
    if (cleared >= TOTAL) return {
      label: "再玩一次",
      level: 1,
      reset: true
    };
    return {
      label: "继续游戏",
      level: cleared + 1,
      reset: false
    };
  }
  function refreshTitleButton() {
    var cta = titleCta();
    var button = $("title-cta");
    if (button) button.textContent = cta.label;
    return cta;
  }
  function parseProgress(raw) {
    if (!raw) return 0;
    try {
      var data = JSON.parse(raw);
      var value = data && typeof data.cleared === "number" ? data.cleared : 0;
      if (value < 0) return 0;
      if (value > TOTAL) return TOTAL;
      return value;
    } catch (err) {
      return 0;
    }
  }
  function persist() {
    var payload = JSON.stringify({
      v: 1,
      cleared: cleared
    });
    var api = host();
    if (!api || typeof api.setStorage !== "function") return Promise.resolve(false);
    return api.setStorage(STORAGE_KEY, payload);
  }
  function loadProgress() {
    var api = host();
    if (!api || typeof api.getStorage !== "function") return Promise.resolve(0);
    return api.getStorage(STORAGE_KEY).then(parseProgress).catch(function () {
      return 0;
    });
  }
  function setSuite(key) {
    if (key) document.body.setAttribute("data-suite", key);else document.body.removeAttribute("data-suite");
  }
  function setMode(mode) {
    var title = $("title-screen");
    var hud = $("game-hud");
    var overlay = $("clear-overlay");
    var hint = $("control-hint");
    var loading = $("loading-mask");
    show(title, mode === "title");
    show(hud, mode === "play" || mode === "clear");
    show(overlay, mode === "clear");
    if (mode !== "play") show(hint, false);
    if (mode !== "play") show(loading, false);
    document.body.setAttribute("data-mode", mode);
  }
  function hideHint() {
    if (hintTimer) {
      clearTimeout(hintTimer);
      hintTimer = 0;
    }
    show($("control-hint"), false);
  }
  function showLevelHint(level) {
    hideHint();
    if (level !== 1) return;
    show($("control-hint"), true);
    hintTimer = setTimeout(function () {
      hintTimer = 0;
      show($("control-hint"), false);
    }, 6000);
  }
  function updateHud(level) {
    var def = LEVELS[level - 1];
    var levelLabel = $("level-label");
    var suiteLabel = $("suite-label");
    if (levelLabel) levelLabel.textContent = "关卡 " + level + " / " + TOTAL;
    if (suiteLabel) suiteLabel.textContent = def ? def.name : "";
  }
  function showClear(level) {
    hideHint();
    if (level > cleared) {
      cleared = level;
      persist();
    }
    var last = level >= TOTAL;
    var title = $("clear-title");
    var copy = $("clear-copy");
    var cta = $("clear-cta");
    if (title) title.textContent = last ? "全部通关" : "过关";
    if (copy) {
      copy.textContent = last ? "五座世界都已重新拼齐。再玩一次将从第一关重新打乱。" : "「" + LEVELS[level - 1].name + "」已经重新拼齐。";
    }
    if (cta) cta.textContent = last ? "再玩一次" : "下一关";
    setMode("clear");
    var api = host();
    if (api && typeof api.vibrateShort === "function") api.vibrateShort("light");
  }
  function enterLevel(level) {
    var cube = engine();
    if (!cube || starting) return Promise.resolve();
    var def = LEVELS[level - 1];
    if (!def) return Promise.resolve();
    starting = true;
    currentLevel = level;
    hideHint();
    show($("clear-overlay"), false);
    show($("title-screen"), false);
    show($("loading-mask"), true);
    updateHud(level);
    setSuite(def.key);
    return cube.play({
      suite: def.key,
      scramble: true,
      idle: false,
      onClear: function () {
        showClear(level);
      },
      onInteract: hideHint
    }).then(function () {
      setMode("play");
      showLevelHint(level);
    }).catch(function () {
      setSuite("title");
      setMode("title");
    }).then(function () {
      starting = false;
      show($("loading-mask"), false);
    });
  }
  function startFromTitle() {
    var cta = titleCta();
    if (cta.reset) {
      cleared = 0;
      persist();
    }
    return enterLevel(cta.level);
  }
  function continueAfterClear() {
    if (currentLevel >= TOTAL) {
      cleared = 0;
      persist();
      return enterLevel(1);
    }
    return enterLevel(currentLevel + 1);
  }
  function backToTitle() {
    hideHint();
    setSuite("title");
    setMode("title");
    refreshTitleButton();
    var cube = engine();
    if (cube) cube.idle("natural");
  }
  function bind() {
    var titleButton = $("title-cta");
    var clearButton = $("clear-cta");
    var menu = $("btn-menu");
    if (titleButton) titleButton.addEventListener("click", function () {
      startFromTitle();
    });
    if (clearButton) clearButton.addEventListener("click", function () {
      continueAfterClear();
    });
    if (menu) menu.addEventListener("click", function () {
      backToTitle();
    });
  }
  function boot() {
    bind();
    setSuite("title");
    setMode("title");
    var ready = engine() && engine().ready ? engine().ready : Promise.resolve();
    return loadProgress().then(function (value) {
      cleared = value;
      refreshTitleButton();
      return ready;
    }).then(function () {
      refreshTitleButton();
      var cube = engine();
      if (cube) return cube.idle("natural");
    }).catch(function () {
      refreshTitleButton();
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);else boot();
  global.FantasyCampaign = {
    levels: LEVELS,
    total: TOTAL,
    getCleared: function () {
      return cleared;
    },
    enterLevel: enterLevel,
    titleCta: titleCta
  };
})(typeof window !== "undefined" ? window : self);