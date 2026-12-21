/* Local H5 stand-in for douyin-interact-bridge-sdk.
   Official CLI check replaces this file with the bundled SDK.
   Browser preview must keep playing when cloud archive APIs fail. */
(function (root) {
  if (root.dy && typeof root.dy.deferFeedReady === "function") return;

  var listeners = [];
  var life = { type: "init", visible: true, scene: "feed" };
  var memory = null;
  var screenCanvas = null;

  function safeSnapshot() {
    var w = root.innerWidth || 390;
    var h = root.innerHeight || 844;
    return {
      safeArea: { left: 0, top: 0, right: w, bottom: h, width: w, height: h },
      avoidAreas: [],
      hasAvoidAreas: false
    };
  }

  var snapshot = safeSnapshot();

  function emitLife(next) {
    life = next;
    listeners.forEach(function (fn) {
      try { fn(life); } catch (err) {}
    });
  }

  var dy = {
    createCanvas: function () {
      if (!screenCanvas) {
        screenCanvas = root.document.querySelector("canvas") || root.document.getElementById("game");
        if (!screenCanvas) {
          screenCanvas = root.document.createElement("canvas");
          screenCanvas.id = "game";
          root.document.body.appendChild(screenCanvas);
        }
      }
      return screenCanvas;
    },
    createImage: function () { return new root.Image(); },
    loadFont: function () { return null; },
    deferFeedReady: function () {
      var called = false;
      return function () { called = true; };
    },
    getSafeArea: function () { return snapshot; },
    onSafeAreaChange: function () {},
    offSafeAreaChange: function () {},
    watchSafeArea: function (cb) {
      try { cb(snapshot); } catch (err) {}
      var onResize = function () {
        snapshot = safeSnapshot();
        try { cb(snapshot); } catch (err) {}
      };
      root.addEventListener("resize", onResize);
      return {
        supportsChanges: true,
        unsubscribe: function () { root.removeEventListener("resize", onResize); }
      };
    },
    refreshSafeArea: function () {
      snapshot = safeSnapshot();
      return snapshot;
    },
    onLifecycleChange: function (fn) {
      if (listeners.indexOf(fn) < 0) listeners.push(fn);
      try { fn(life); } catch (err) {}
    },
    offLifecycleChange: function (fn) {
      listeners = listeners.filter(function (item) { return item !== fn; });
    },
    loadArchive: function () {
      return Promise.resolve({
        ok: true,
        code: 0,
        exist: !!memory,
        archive: memory,
        updateTime: memory ? Date.now() : null
      });
    },
    saveArchive: function (text) {
      memory = String(text || "");
      return Promise.resolve({ ok: true, code: 0, updateTime: Date.now() });
    },
    vibrateShort: function () {},
    setPreferredFramesPerSecond: function () {},
    getLongArticleInfo: function () { return Promise.resolve({ aid: "local-preview" }); }
  };

  root.dy = dy;
  root.document.addEventListener("visibilitychange", function () {
    emitLife({
      type: root.document.hidden ? "hide" : "show",
      visible: !root.document.hidden,
      scene: life.scene
    });
  });
})(((typeof GameGlobal !== "undefined" && GameGlobal && typeof GameGlobal.SceneCubeRoot === "function" && GameGlobal.SceneCubeRoot()) || (typeof GameGlobal !== "undefined" && GameGlobal) || (typeof globalThis !== "undefined" && globalThis) || (typeof window !== "undefined" && window) || self));
