#!/usr/bin/env python3
"""Subset LXGW WenKai (OFL) to player-visible 奇幻魔方 glyphs. Not packed into the XHS zip."""
from pathlib import Path
from fontTools.subset import main as subset_main

ROOT = Path(__file__).resolve().parents[1]
FONTS = ROOT / "src" / "fonts"
SRC = Path("/tmp/lxgw-wenkai")

PHRASES = [
    "奇幻魔方",
    "开始游戏",
    "继续游戏",
    "再玩一次",
    "关卡",
    "自然奇境",
    "东方山水",
    "奇幻秘境",
    "微缩文明",
    "原版六面",
    "过关",
    "全部通关",
    "下一关",
    "拖动格子拧层，拖动空白旋转视角",
    "正在进入关卡…",
    "重试画面",
    "「自然奇境」已经重新拼齐。",
    "「东方山水」已经重新拼齐。",
    "「奇幻秘境」已经重新拼齐。",
    "「微缩文明」已经重新拼齐。",
    "「原版六面」已经重新拼齐。",
    "五座世界都已重新拼齐。再玩一次将从第一关重新打乱。",
    "这一座世界已经重新拼齐。",
    "当前环境无法绘制三维画面。可点击重试；若仍失败，请换一台支持 WebGL 的设备。",
    "画面初始化失败。可点击重试。",
    "画面恢复失败。可点击重试。",
    "画面已中断。可点击重试，不会自动循环恢复。",
    "三维场景魔方。拖动格子拧层，拖动空白旋转视角。",
    "三维魔方舞台",
]

def glyph_text():
    chars = set("…—–·“”‘’「」『』《》！？、，。：；／")
    for s in PHRASES:
        chars.update(s)
    for cp in range(0x20, 0x7F):
        chars.add(chr(cp))
    return "".join(sorted(chars, key=ord))

def subset(src, dest):
    text_file = SRC / "glyphs.txt"
    text_file.write_text(glyph_text(), encoding="utf-8")
    subset_main([
        str(src),
        "--text-file=" + str(text_file),
        "--output-file=" + str(dest),
        "--flavor=woff2",
        "--layout-features=*",
        "--legacy-cmap",
        "--notdef-outline",
        "--recommended-glyphs",
        "--name-legacy",
        "--no-prune-unicode-ranges",
    ])
    print(dest, dest.stat().st_size)

def main():
    FONTS.mkdir(parents=True, exist_ok=True)
    subset(SRC / "LXGWWenKai-Regular.ttf", FONTS / "lxgw-wenkai-regular.woff2")
    subset(SRC / "LXGWWenKai-Medium.ttf", FONTS / "lxgw-wenkai-medium.woff2")

if __name__ == "__main__":
    main()
