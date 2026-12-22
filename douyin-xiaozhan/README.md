# 奇幻魔方 · 抖音小站

独立维护目录。玩法来自仓库里已发布的竖屏触屏版《奇幻魔方》，按抖音小站CLI（`douyin-interact-bridge-cli`）v1.2.0 与 `douyin-interact-bridge-skill` 规范改写成 Feed / 详情双场景互动内容。

`scene-cube/`、`xhs-minitool/` 和现有站点部署配置未被修改。

主屏幕 `#game` 使用 WebGL2 直接出画。背景和 HUD 画在离屏 2D 画布上，再作为纹理叠加；滑动拧层时 HUD 纹理按 dirty flag 跳过重绘和上传。`main.js` 维护唯一的 `requestAnimationFrame` 主循环。

## 目录

```
douyin-xiaozhan/
  index.html              H5 入口，CLI check 从这里转换
  openplay.json           详情分包入口 scenes/detail.js
  main.js                 场景切换、安全区、Ready、生命周期
  scenes/feed.js          Feed：竖屏点按，缓慢旋转的 3D 魔方
  scenes/detail.js        详情：五关拖动拧层、空白处转视角、画布成绩
  campaign.js             五关进度与称号
  host.js                 主画布 WebGL2 直出（背景/HUD 离屏纹理叠加）
  hud.js                  画布 UI
  engine/                 从 xhs-minitool 迁入并适配离屏画布的渲染源码
  fonts/                  霞鹜文楷子集 TTF（替换原 woff2）
  cloud-progress.js       云存档辅助
  pointer-coordinates.js  点按坐标
  douyin-interact-bridge-sdk.js  本地预览 SDK；check 时由 CLI 换成官方版本
```

`check` 通过后，官方产物在 `.douyin-interact-bridge-cli/build/`，根目录含 `game.js`、`game.json`、`project.config.json`。不要手改该目录。

## 开发 / 校验 / 打包

需要 Node.js 22+，以及已安装的抖音小站CLI v1.2.0。`check`、`preview`、`pack` 需要本机已完成抖音授权。登录、上传和投稿须由账号本人完成，本目录不执行 `login`、`upload`、`publish`。

```bash
# 校验并生成产物
douyin-interact-bridge-cli check douyin-xiaozhan --json

# 无头自检（需先通过 check）
bash ~/.agents/skills/douyin-interact-bridge-skill/scripts/web-preview.sh selftest \
  douyin-xiaozhan --scene feed

# 打包 ZIP（不要把 ZIP 提交进 git）
douyin-interact-bridge-cli pack douyin-xiaozhan --json
```

本地浏览器也可直接打开本目录的 `index.html` 做源码预览；容器行为以 CLI 模拟器和真机为准。

## 场景

- **Feed**：打开即显示缓慢旋转的 3D 奇幻魔方和「点一下开始拼」。信息流只支持单击，点魔方会立刻拧一层并高亮。进入详情使用平台主按钮。
- **详情**：五关拖动拧层、空白处旋转视角。过关或全部通关时，步数和称号画在画布上，便于截图。返回、重玩、下一关也画在画布内。

跨次进度走 `dy.loadArchive` / `dy.saveArchive`。读档失败时进度留在内存（预览环境可落到本地），不阻断游玩。
