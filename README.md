# Rail 2.5D 动画工具包

这个项目包含从 [fahniazz/claude-shorts-skills](https://github.com/fahniazz/claude-shorts-skills) 适配的 Rail 模块、太空舱试拍源码，以及已审核的本地美术规则。上游版权和许可见 `LICENSE` 和 `LICENSE.bridge`。

## 入口

- [Rail 美术技能](.agents/skills/rail-art-direction/SKILL.md) 记录道具造型、灯光流程、审核方法和 `bright-cabin` 参数。
- `src/rail-kit/` 包含纸片角色、描边、材质和调色模块。
- `src/rick-space-study.ts` 是 WebGL 试拍。默认使用审核通过的灯光、道具和选定的脸型。
- `examples/` 包含本项目自渲染的审核画面。
- [上游 Rail 模板与审图代码](upstream/fahniazz/README.md) 收录原始模块、技术筛查和美术审核规则。

## 本地渲染

需要 Node.js 24、npm、Chromium 和 FFmpeg。Linux 默认查找 `/usr/bin/chromium`。其他安装位置请设置环境变量 `CHROMIUM_PATH`。

```sh
npm install
npm run check
npm run render
```

关键帧保存在 `out/rick-space-study/current-look/`，完整试拍保存在 `out/rick-space-study/space-cabin-current.mp4`。

上传到 GitHub 时，解压后提交目录里的文件和子目录，包括隐藏的 `.agents/`。

## 自动技术审图

需要 Python 3、NumPy、Pillow、FFmpeg 和 FFprobe。先安装 Python 依赖，再运行 `npm run render` 生成试拍 MP4。

```sh
python3 -m pip install numpy pillow
npm run qa -- out/rick-space-study/space-cabin-current.mp4 out/rick-space-study/qa --meta examples/space-cabin-shots.json
```

审核脚本生成带帧号的黑帧、白帧、冻结和画面突跳报告，以及亮度、饱和度统计和逐帧缩略图。审核其他视频时，换成对应的 MP4 和分镜 JSON，也可以省略 `--meta`。

[上游审核规程](upstream/fahniazz/references/QUALITY_ASSURANCE.md) 另外说明如何让视觉模型审查美术和表演。当前 `npm run qa` 运行本地技术检测。

## 完整上游源码

[`upstream/claude-shorts-skills/`](upstream/claude-shorts-skills/) 是上游提交 `7dfca4c70964270880b3e34922a01ca5faef53a7` 的完整源码快照，含原始目录、示例与许可证。

- [文案制作规范](upstream/claude-shorts-skills/skills/cartoon-3d-short/references/STORYTELLING.md)
- [导演分镜流程](upstream/claude-shorts-skills/skills/cartoon-3d-short/references/DIRECTOR.md)
- [上游技能目录](upstream/claude-shorts-skills/skills/) 和 [引擎源码](upstream/claude-shorts-skills/engines/)

导演文档中的 `npm run director -- plan` 面向其配套 Remotion 工程。公开快照带有 Minecraft 导演相关源码，根目录的 Rail 试拍沿用本页的渲染和审核命令。
