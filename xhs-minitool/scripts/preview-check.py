#!/usr/bin/env python3
"""Local Chrome portrait preview for the finished 奇幻魔方 flow. Not a Xiaohongshu WebView measurement."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

URL = "http://127.0.0.1:45135/index.html"
VIEW = {"width": 390, "height": 844}
SHOT_DIR = Path("/workspace/world-cube-natural-notes/xhs-minitool-20261201")

def visible(page, selector):
    return page.evaluate(
        """(sel) => {
          const el = document.querySelector(sel);
          if (!el || el.hidden) return false;
          const r = el.getBoundingClientRect();
          const vw = window.innerWidth, vh = window.innerHeight;
          return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw;
        }""",
        selector,
    )

def box(page, selector):
    return page.evaluate(
        """(sel) => {
          const el = document.querySelector(sel);
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height),
                   bottom: Math.round(r.bottom), hidden: !!el.hidden, text: (el.textContent||'').trim() };
        }""",
        selector,
    )

def main():
    result = {"kind": "local-browser-preview", "notXiaohongshuWebView": True, "viewport": VIEW}
    with sync_playwright() as p:
        try:
            browser = p.chromium.launch(channel="chrome", headless=True, args=["--use-gl=angle", "--ignore-gpu-blocklist"])
            result["browser"] = "chrome-channel"
        except Exception as exc:
            result["chromeChannelError"] = str(exc)
            browser = p.chromium.launch(headless=True, args=["--use-gl=angle", "--ignore-gpu-blocklist"])
            result["browser"] = "playwright-chromium"
        context = browser.new_context(viewport=VIEW, device_scale_factor=3)
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda err: errors.append(str(err)))
        page.goto(URL, wait_until="load", timeout=20000)
        page.wait_for_function("() => window.sceneCube && window.sceneCube.ready", timeout=15000)
        page.wait_for_timeout(500)
        title = {
            "titleVisible": visible(page, "#title-screen"),
            "cta": box(page, "#title-cta"),
            "heading": page.locator("h1").inner_text(),
            "hudHidden": not visible(page, "#game-hud"),
            "dockAbsent": page.locator("#game-dock, #undo, #reset, #close-view").count() == 0,
            "noDemo": page.locator("#play, #seek, .demo-panel").count() == 0,
            "noSuiteSwitch": page.locator(".suite-switch").count() == 0,
            "inspect": page.evaluate("() => window.sceneCube.inspect()"),
        }
        page.screenshot(path=str(SHOT_DIR / "preview-ui-style-title-390x844.png"), full_page=False)

        page.click("#title-cta")
        page.wait_for_function("() => document.body.getAttribute('data-mode') === 'play'", timeout=10000)
        page.wait_for_timeout(400)
        level1 = {
            "mode": page.evaluate("() => document.body.getAttribute('data-mode')"),
            "dataSuite": page.evaluate("() => document.body.getAttribute('data-suite')"),
            "hud": box(page, "#game-hud"),
            "level": box(page, "#level-label"),
            "suite": box(page, "#suite-label"),
            "hint": box(page, "#control-hint"),
            "dockAbsent": page.locator("#game-dock, #undo, #reset, #close-view").count() == 0,
            "hintBottom": box(page, "#control-hint"),
            "titleHidden": not visible(page, "#title-screen"),
            "inspect": page.evaluate("() => window.sceneCube.inspect()"),
        }
        page.screenshot(path=str(SHOT_DIR / "preview-ui-style-level1-390x844.png"), full_page=False)

        # RAF pause while playing
        page.evaluate(
            """
            () => {
              window.__rafCount = 0;
              if (!window.__rafWrapped) {
                const orig = window.requestAnimationFrame.bind(window);
                window.requestAnimationFrame = function(cb) {
                  return orig(function(t){ window.__rafCount = (window.__rafCount||0)+1; return cb(t); });
                };
                window.__rafWrapped = true;
              }
            }
            """
        )
        page.wait_for_timeout(300)
        before = page.evaluate("() => window.__rafCount")
        page.wait_for_timeout(700)
        visible_delta = page.evaluate("() => window.__rafCount") - before
        page.evaluate(
            """
            () => {
              window.__hiddenForTest = true;
              Object.defineProperty(document, 'hidden', { configurable: true, get(){ return !!window.__hiddenForTest; } });
              document.dispatchEvent(new Event('visibilitychange'));
            }
            """
        )
        page.wait_for_timeout(150)
        hidden_start = page.evaluate("() => window.__rafCount")
        page.wait_for_timeout(700)
        hidden_delta = page.evaluate("() => window.__rafCount") - hidden_start
        page.evaluate(
            """
            () => {
              window.__hiddenForTest = false;
              document.dispatchEvent(new Event('visibilitychange'));
            }
            """
        )
        page.wait_for_timeout(150)
        resume_start = page.evaluate("() => window.__rafCount")
        page.wait_for_timeout(700)
        resume_delta = page.evaluate("() => window.__rafCount") - resume_start

        # Internal rescramble still leaves the cube unaligned (no player UI for 复位)
        after_reset = page.evaluate(
            """() => {
              if (window.FantasyCube && window.FantasyCube.rescramble) window.FantasyCube.rescramble();
              return window.sceneCube.inspect();
            }"""
        )

        # Force a clear to verify overlay and progress (test hook, not in UI)
        page.evaluate("() => window.FantasyCube.debugSolve()")
        page.wait_for_function("() => document.body.getAttribute('data-mode') === 'clear'", timeout=5000)
        page.wait_for_timeout(200)
        clear1 = {
            "mode": page.evaluate("() => document.body.getAttribute('data-mode')"),
            "title": box(page, "#clear-title"),
            "cta": box(page, "#clear-cta"),
            "cleared": page.evaluate("() => window.FantasyCampaign.getCleared()"),
        }
        page.screenshot(path=str(SHOT_DIR / "preview-ui-style-clear-390x844.png"), full_page=False)

        page.click("#clear-cta")
        page.wait_for_function("() => document.body.getAttribute('data-mode') === 'play' && window.sceneCube.inspect().suite === 'eastern'", timeout=10000)
        page.wait_for_timeout(400)
        level2 = {
            "mode": page.evaluate("() => document.body.getAttribute('data-mode')"),
            "suite": page.evaluate("() => window.sceneCube.inspect().suite"),
            "dataSuite": page.evaluate("() => document.body.getAttribute('data-suite')"),
            "aligned": page.evaluate("() => window.sceneCube.inspect().aligned"),
            "levelText": page.locator("#level-label").inner_text(),
            "suiteText": page.locator("#suite-label").inner_text(),
            "hintHidden": not visible(page, "#control-hint"),
        }
        page.screenshot(path=str(SHOT_DIR / "preview-ui-style-level2-390x844.png"), full_page=False)

        # Mid-campaign return to title should offer 继续游戏
        page.click("#btn-menu")
        page.wait_for_function("() => document.body.getAttribute('data-mode') === 'title'", timeout=5000)
        mid_title = {
            "cta": page.locator("#title-cta").inner_text(),
            "cleared": page.evaluate("() => window.FantasyCampaign.getCleared()"),
        }

        page.click("#title-cta")
        page.wait_for_function("() => document.body.getAttribute('data-mode') === 'play'", timeout=10000)
        continued = {
            "suite": page.evaluate("() => window.sceneCube.inspect().suite"),
            "levelText": page.locator("#level-label").inner_text(),
            "aligned": page.evaluate("() => window.sceneCube.inspect().aligned"),
        }

        # Advance to 奇幻秘境 and 微缩文明 for in-play backdrop shots
        page.evaluate("() => window.FantasyCube.debugSolve()")
        page.wait_for_function("() => document.body.getAttribute('data-mode') === 'clear'", timeout=5000)
        page.click("#clear-cta")
        page.wait_for_function("() => document.body.getAttribute('data-mode') === 'play' && window.sceneCube.inspect().suite === 'fantasy'", timeout=10000)
        page.wait_for_timeout(400)
        level3 = {
            "mode": page.evaluate("() => document.body.getAttribute('data-mode')"),
            "suite": page.evaluate("() => window.sceneCube.inspect().suite"),
            "dataSuite": page.evaluate("() => document.body.getAttribute('data-suite')"),
            "levelText": page.locator("#level-label").inner_text(),
            "suiteText": page.locator("#suite-label").inner_text(),
        }
        page.screenshot(path=str(SHOT_DIR / "preview-ui-style-level3-390x844.png"), full_page=False)

        page.evaluate("() => window.FantasyCube.debugSolve()")
        page.wait_for_function("() => document.body.getAttribute('data-mode') === 'clear'", timeout=5000)
        page.click("#clear-cta")
        page.wait_for_function("() => document.body.getAttribute('data-mode') === 'play' && window.sceneCube.inspect().suite === 'civilizations'", timeout=10000)
        page.wait_for_timeout(400)
        level4 = {
            "mode": page.evaluate("() => document.body.getAttribute('data-mode')"),
            "suite": page.evaluate("() => window.sceneCube.inspect().suite"),
            "dataSuite": page.evaluate("() => document.body.getAttribute('data-suite')"),
            "levelText": page.locator("#level-label").inner_text(),
            "suiteText": page.locator("#suite-label").inner_text(),
        }
        page.screenshot(path=str(SHOT_DIR / "preview-ui-style-level4-390x844.png"), full_page=False)

        # Fast-forward remaining clears to check final CTA
        for _ in range(2):
            page.evaluate("() => window.FantasyCube.debugSolve()")
            page.wait_for_function("() => document.body.getAttribute('data-mode') === 'clear'", timeout=5000)
            cta_text = page.locator("#clear-cta").inner_text()
            if cta_text == "再玩一次":
                break
            page.click("#clear-cta")
            page.wait_for_function("() => document.body.getAttribute('data-mode') === 'play'", timeout=10000)
        final_clear = {
            "cta": page.locator("#clear-cta").inner_text(),
            "title": page.locator("#clear-title").inner_text(),
            "cleared": page.evaluate("() => window.FantasyCampaign.getCleared()"),
        }
        page.screenshot(path=str(SHOT_DIR / "preview-ui-style-allclear-390x844.png"), full_page=False)
        page.locator("#btn-menu").click(force=True)
        page.wait_for_function("() => document.body.getAttribute('data-mode') === 'title'", timeout=5000)
        page.wait_for_timeout(300)
        finished_title = {
            "cta": page.locator("#title-cta").inner_text(),
            "cleared": page.evaluate("() => window.FantasyCampaign.getCleared()"),
        }
        page.screenshot(path=str(SHOT_DIR / "preview-ui-style-replay-title-390x844.png"), full_page=False)

        result.update({
            "pageErrors": [e for e in errors if e],
            "title": title,
            "level1": level1,
            "raf": {
                "visibleDelta": visible_delta,
                "hiddenDelta": hidden_delta,
                "resumeDelta": resume_delta,
            },
            "afterResetAligned": after_reset.get("aligned"),
            "scrambleDepth": after_reset.get("scrambleDepth"),
            "clear1": clear1,
            "level2": level2,
            "midTitle": mid_title,
            "continued": continued,
            "level3": level3,
            "level4": level4,
            "finalClear": final_clear,
            "finishedTitle": finished_title,
            "shots": [
                "preview-ui-style-title-390x844.png",
                "preview-ui-style-level1-390x844.png",
                "preview-ui-style-level2-390x844.png",
                "preview-ui-style-level3-390x844.png",
                "preview-ui-style-level4-390x844.png",
                "preview-ui-style-clear-390x844.png",
                "preview-ui-style-allclear-390x844.png",
                "preview-ui-style-replay-title-390x844.png",
            ],
        })
        context.close()
        browser.close()
    out = json.dumps(result, ensure_ascii=False, indent=2)
    print(out)
    (SHOT_DIR / "preview-ui-style-390x844.json").write_text(out, encoding="utf-8")

if __name__ == "__main__":
    main()
