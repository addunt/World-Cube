import { drawChip } from "../hud.js";

const root = (typeof GameGlobal !== "undefined" && GameGlobal && typeof GameGlobal.SceneCubeRoot === "function" && GameGlobal.SceneCubeRoot())
  || (typeof GameGlobal !== "undefined" && GameGlobal)
  || (typeof globalThis !== "undefined" && globalThis)
  || window;

export function createScene() {
  let app = null;
  let press = null;
  let hint = "点一下开始拼";

  function cubeHit(p) {
    if (!app || !p) return false;
    const box = app.box;
    if (!box) return false;
    return p.x >= box.left && p.x <= box.right && p.y >= box.top && p.y <= box.bottom;
  }

  return {
    mount(hostApp) {
      app = hostApp;
      press = null;
      if (root.FantasyCampaign) root.FantasyCampaign.backToIdle();
      if (root.CubeHost) root.CubeHost.setSuite("title");
      if (app.invalidateHud) app.invalidateHud();
    },
    onLayout() {
      if (app && app.invalidateHud) app.invalidateHud();
    },
    unmount() {
      app = null;
      press = null;
    },
    cancelPress() { press = null; },
    update() { return true; },
    onPointer(type, p, e) {
      if (!app) return;
      if (type === "pointerdown") {
        press = cubeHit(p) ? { id: e.pointerId, x: p.x, y: p.y } : null;
        return;
      }
      if (!press || e.pointerId !== press.id) return;
      if (type === "pointermove") return;
      const tapped = press;
      press = null;
      if (type !== "pointerup" || !cubeHit(p)) return;
      if (Math.hypot(p.x - tapped.x, p.y - tapped.y) > 22) return;
      const cube = root.FantasyCube;
      if (cube && cube.nudge) cube.nudge();
      if (root.CubeHost) root.CubeHost.flash();
      hint = "已拧一层";
      app.vibrate();
      if (app.invalidateHud) app.invalidateHud();
      else app.invalidate();
    },
    hudKey() {
      return hint;
    },
    render(ctx) {
      if (!app) return;
      app.applyDesignTransform(ctx);
      const box = app.box;
      if (!box) return;
      const chipW = Math.min(420, box.right - box.left);
      const chipH = 96;
      const x = (box.left + box.right - chipW) / 2;
      const y = Math.min(box.bottom - chipH - 12, box.top + (box.bottom - box.top) * 0.72);
      drawChip(ctx, app.font, x, y, chipW, chipH, ["奇幻魔方", hint]);
    }
  };
}
