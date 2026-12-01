# Rail 2.5D 动画工具包

这个项目包含从 [fahniazz/claude-shorts-skills](https://github.com/fahniazz/claude-shorts-skills) 适配的 Rail 模块、太空舱试拍源码，以及已审核的本地美术规则。上游版权和许可见 `LICENSE` 和 `LICENSE.bridge`。

## 入口

- [Rail 美术技能](.agents/skills/rail-art-direction/SKILL.md) 记录道具造型、灯光流程、审核方法和 `bright-cabin` 参数。
- `src/rail-kit/` 包含纸片角色、描边、材质和调色模块。
- `src/rick-space-study.ts` 是 WebGL 试拍。默认使用审核通过的灯光、道具和选定的脸型。
- `examples/` 包含本项目自渲染的审核画面。

## 本地渲染

需要 Node.js 24、npm、Chromium 和 FFmpeg。Linux 默认查找 `/usr/bin/chromium`。其他安装位置请设置环境变量 `CHROMIUM_PATH`。

```sh
npm install
npm run check
npm run render
```

关键帧保存在 `out/rick-space-study/current-look/`，完整试拍保存在 `out/rick-space-study/space-cabin-current.mp4`。

上传到 GitHub 时，解压后提交目录里的文件和子目录，包括隐藏的 `.agents/`。
