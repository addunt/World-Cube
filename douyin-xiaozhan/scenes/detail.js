import { drawButton, drawChip, drawPlaque, hit } from "../hud.js";

const root = (typeof GameGlobal !== "undefined" && GameGlobal && typeof GameGlobal.SceneCubeRoot === "function" && GameGlobal.SceneCubeRoot())
  || (typeof GameGlobal !== "undefined" && GameGlobal)
  || (typeof globalThis !== "undefined" && globalThis)
  || window;

export function createScene() {
  let app = null;
  let drag = null;
  let buttons = [];
  let lastHudKey = "";

  function layoutButtons() {
    buttons = [];
    if (!app || !app.box) return;
    const box = app.box;
    const state = root.FantasyCampaign.inspect();
    const bw = 200;
    const bh = 88;
    buttons.push({ id: "back", label: "返回", x: box.left, y: box.top, w: bw, h: bh });
    buttons.push({ id: "replay", label: "重玩", x: box.right - bw, y: box.top, w: bw, h: bh });
    if (state.mode === "idle") {
      const cw = Math.min(280, box.right - box.left);
      buttons.push({
        id: "continue",
        label: "继续游戏",
        x: (box.left + box.right - cw) / 2,
        y: Math.min(box.bottom - bh - 8, box.top + (box.bottom - box.top) * 0.68),
        w: cw,
        h: bh
      });
    }
    if (state.mode === "clear") {
      const cw = Math.min(280, box.right - box.left);
      buttons.push({
        id: "next",
        label: state.last ? "再玩一次" : "下一关",
        x: (box.left + box.right - cw) / 2,
        y: Math.min(box.bottom - bh - 8, box.top + (box.bottom - box.top) * 0.68),
        w: cw,
        h: bh
      });
    }
  }

  function cssFromDesign(p) {
    const view = app.view;
    return {
      x: (p.x * view.scale + view.ox) / view.dpr,
      y: (p.y * view.scale + view.oy) / view.dpr
    };
  }

  function ensurePlay() {
    const state = root.FantasyCampaign.inspect();
    if (state.mode === "idle" || state.mode === "loading") {
      root.FantasyCampaign.startOrContinue();
    }
  }

  return {
    mount(hostApp) {
      app = hostApp;
      drag = null;
      lastHudKey = "";
      ensurePlay();
      layoutButtons();
      if (app.invalidateHud) app.invalidateHud();
    },
    unmount() {
      drag = null;
      app = null;
    },
    onLayout() {
      drag = null;
      lastHudKey = "";
      layoutButtons();
      if (app && app.invalidateHud) app.invalidateHud();
    },
    cancelPress() { drag = null; },
    hudKey() {
      const state = root.FantasyCampaign.inspect();
      const fallback = root.FantasyCube && root.FantasyCube.fallback ? root.FantasyCube.fallback() : "";
      return [
        state.mode,
        state.currentLevel,
        state.hint ? 1 : 0,
        state.mode === "clear" ? state.moves : 0,
        state.mode === "clear" ? state.title : "",
        state.levelName,
        fallback
      ].join("|");
    },
    update() {
      const state = root.FantasyCampaign.inspect();
      if (state.mode === "play") root.FantasyCampaign.noteMove();
      const key = this.hudKey();
      if (key !== lastHudKey) {
        lastHudKey = key;
        layoutButtons();
        if (app && app.invalidateHud) app.invalidateHud();
      }
      return true;
    },
    onPointer(type, p, e) {
      if (!app || !p) return;
      const button = buttons.find((item) => hit(p, item));
      if (type === "pointerdown") {
        if (button) {
          drag = { id: e.pointerId, button: button.id, x: p.x, y: p.y };
          return;
        }
        const state = root.FantasyCampaign.inspect();
        if (state.mode !== "play") return;
        const css = cssFromDesign(p);
        drag = { id: e.pointerId, button: null, x: p.x, y: p.y };
        root.FantasyCube.handlePointer("pointerdown", css.x, css.y, e.pointerId);
        return;
      }
      if (!drag || e.pointerId !== drag.id) return;
      if (type === "pointermove") {
        if (drag.button) return;
        const css = cssFromDesign(p);
        root.FantasyCube.handlePointer("pointermove", css.x, css.y, e.pointerId);
        return;
      }
      const ended = drag;
      drag = null;
      if (ended.button) {
        const still = buttons.find((item) => item.id === ended.button && hit(p, item));
        if (!still || type !== "pointerup") return;
        app.vibrate();
        if (ended.button === "back") root.FantasyCampaign.backToIdle();
        else if (ended.button === "replay") root.FantasyCampaign.replayLevel();
        else if (ended.button === "next") root.FantasyCampaign.continueAfterClear();
        else if (ended.button === "continue") root.FantasyCampaign.startOrContinue();
        if (app.invalidateHud) app.invalidateHud();
        else app.invalidate();
        return;
      }
      const css = cssFromDesign(p);
      root.FantasyCube.handlePointer(type === "pointerup" ? "pointerup" : "pointercancel", css.x, css.y, e.pointerId);
    },
    render(ctx) {
      if (!app) return;
      app.applyDesignTransform(ctx);
      const box = app.box;
      if (!box) return;
      const state = root.FantasyCampaign.inspect();
      layoutButtons();
      buttons.forEach(function (btn) {
        if (btn.id === "next" || btn.id === "continue") drawButton(ctx, app.font, btn, btn.label);
        else drawChip(ctx, app.font, btn.x, btn.y, btn.w, btn.h, [btn.label]);
      });
      if (state.mode === "play" || state.mode === "loading" || state.mode === "clear") {
        const chipW = Math.min(280, box.right - box.left - 420);
        if (chipW > 120) {
          drawChip(ctx, app.font, (box.left + box.right - chipW) / 2, box.top, chipW, 88, [
            "关卡 " + Math.max(1, state.currentLevel) + " / 5",
            state.levelName || "奇幻魔方"
          ]);
        }
      }
      if (state.hint && state.mode === "play") {
        const hw = Math.min(520, box.right - box.left);
        drawChip(ctx, app.font, (box.left + box.right - hw) / 2, box.bottom - 100, hw, 88, [
          "拖动格子拧层，拖动空白旋转视角"
        ]);
      }
      if (state.mode === "loading") {
        drawChip(ctx, app.font, (box.left + box.right - 320) / 2, (box.top + box.bottom) / 2 - 44, 320, 88, ["正在进入关卡…"]);
      }
      if (state.mode === "clear") {
        const pw = Math.min(560, box.right - box.left);
        const ph = 280;
        const px = (box.left + box.right - pw) / 2;
        const py = (box.top + box.bottom - ph) / 2 - 40;
        drawPlaque(ctx, px, py, pw, ph);
        ctx.fillStyle = "#4a3018";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = "48px " + app.font;
        ctx.fillText(state.last ? "全部通关" : "过关", px + pw / 2, py + 58);
        ctx.font = "32px " + app.font;
        ctx.fillStyle = "#6a5740";
        ctx.fillText("步数 " + state.moves, px + pw / 2, py + 128);
        ctx.fillText("称号 " + state.title, px + pw / 2, py + 176);
        ctx.font = "28px " + app.font;
        ctx.fillText(state.last ? "五座世界都已重新拼齐" : "「" + state.levelName + "」已经重新拼齐", px + pw / 2, py + 226);
      }
      const fallback = root.FantasyCube && root.FantasyCube.fallback && root.FantasyCube.fallback();
      if (fallback) {
        drawChip(ctx, app.font, box.left, (box.top + box.bottom) / 2 - 60, box.right - box.left, 120, [fallback, "点一下重试"]);
      }
    }
  };
}
