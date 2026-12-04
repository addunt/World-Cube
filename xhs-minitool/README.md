# 奇幻魔方 · 小红书小工具本地包

独立改造目录。成品玩法是五关战役「奇幻魔方」，源码与包体只放在本目录。

线上站 https://world-cube.vercel.app/ 与仓库产品树未被修改。这是已发布的小红书小工具「奇幻魔方」的源码目录，和网站版分开。已发布版本 V1.0.0，AppID 6b111c45ebbfa50015cd0c73。这也不是官方 Skill 打包结果。

## 本地构建

在本目录下运行：

```bash
npm install
npm run build
npm run check
python3 -m http.server 8765 --directory package
```

产物在 `package/`（zip 根结构）和 `world-cube-xhs.zip`。

普通浏览器预览会把关卡进度只记在内存里（没有容器 `setStorage`）。小红书 9.46+ 才会写入容器存储；不会回退到 localStorage。

## 还不能做的事

- 没有当次创服改写口令，因此未跑官方 Skill 门禁。
