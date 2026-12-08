# Rail 2.5D 动画工具包

这个项目包含从 [fahniazz/claude-shorts-skills](https://github.com/fahniazz/claude-shorts-skills) 适配的 Rail 模块、太空舱试拍源码，以及已审核的本地美术规则。上游版权和许可见 `LICENSE` 和 `LICENSE.bridge`。

## 入口

- [项目交接](PROJECT_CONTEXT.md) 和 [逐轮调试记录](TUNING_LOG.md) 记录当前版本、已通过的设置和试过的方案。
- [Rail 美术技能](.agents/skills/rail-art-direction/SKILL.md) 记录道具造型、灯光流程、审核方法和 `bright-cabin` 参数。
- `src/rail-kit/` 包含纸片角色、描边、材质和调色模块。
- `src/rick-space-study.ts` 是 WebGL 试拍。默认使用审核通过的灯光、道具和选定的脸型。
- `examples/` 包含本项目自渲染的审核画面。
- [上游 Rail 模板与审图代码](upstream/fahniazz/README.md) 收录原始模块、技术筛查和美术审核规则。

## 新文案到导演分镜

先写一份 `BRIEF.md`，注明题材、语言、目标时长和希望观众看到的关键动作。`script` 写稿，`director` 根据旁白拆镜并校验。两条命令默认调用已登录的 Codex CLI，也可用 `RAIL_AI_BASE_URL`（填到 `/v1` 或服务商给出的兼容入口）、`RAIL_AI_MODEL` 和 `RAIL_AI_API_KEY` 配置兼容模型。密钥从环境变量读取。

```sh
npm run script -- BRIEF.md --fiction --seconds 30 --out out/my-story/SCRIPT.md
npm run director -- plan out/my-story/SCRIPT.md --seconds 30
npm run director -- validate out/my-story/SCRIPT.md
```

纪实题材用 `--sources sources.json` 提供资料，格式为 `[{"title":"资料名","url":"https://example.com","note":"资料中可核对的内容"}]`。有现成旁白时直接从 `director plan` 开始，Markdown 可把源稿正文放在 `## 旁白` 下，一段一行。给 `plan` 和 `validate` 都加上 `--words words.json` 可用录音词轴对齐，格式是 `[{"w":"词","s":0.1,"e":0.3}]`，单位为秒。词轴模式以录音长度为准，估时模式用 `--seconds` 指定目标时长。两条生成命令都可以用 `--draft 文件.json` 导入草案，跳过模型调用。

分镜输出在 `out/director/my-story/`。先看 `review.md` 的逐镜旁白、触发帧、动作、运镜、灯光和道具，`animation-plan.json` 是机器可读计划，`shots.json` 可直接给技术审图。原文变动后，`validate` 会拒绝旧计划。

模型自动分镜时，可加 `--direction '本片的素材和镜头限制'`。已确定旁白分组时，可以传入 `--groups 1,1,1,2`，表示五段旁白分四组，模型继续设计每组的景别、运镜和动作。配合 `--shot-guides` 逐组提供素材提示，可填字符串，或用 `{description, choices}` 限定现有素材和可选运镜。见 [腰椎示例](examples/lumbar-walk/shot-guides.json)。输出目录中的 `model-draft-*.json` 保存模型原稿。使用支持 JSON Schema 的兼容接口时，可设 `RAIL_AI_JSON_SCHEMA=1`。

### 分镜接渲染

当前 WebGL 示例支持把分镜帧数用到现成太空舱镜头。用映射文件把每个计划镜头的 `id` 对到示例的 `sceneShot`（0–3）。可选的 `from`、`to` 在 0–1 内，取用对应镜头的部分过程。新题材需要按 `review.md` 制作或复用实际角色、道具、场景和动作，再接到渲染器。分镜中的文字描述不会直接改变 WebGL 示例的几何或镜头轨迹。

下面是无需模型密钥的四镜复现，复用了仓库中审核通过的灯光和道具：

```sh
npm run script -- examples/director-demo/BRIEF.md --fiction --draft examples/director-demo/script-draft.json --out out/director-demo/SCRIPT.md
npm run director -- plan out/director-demo/SCRIPT.md --draft examples/director-demo/shot-draft.json --seconds 4 --fps 12
npm run director -- validate out/director-demo/SCRIPT.md
npm run render -- --plan out/director/director-demo/animation-plan.json --map examples/director-demo/scene-map.json
```

视频写入 `out/director/director-demo/rail-preview.mp4`。可用 `--output 路径.mp4` 指定位置。

### 正走与倒走运镜示例

使用 [腰椎与骨盆文案](examples/lumbar-walk/SCRIPT.md) 和同角度的上下对照。先由同一个 Rail 角色演示两种走法，再切到腰椎和骨盆、推近示意肌群、拉回呈现研究结果。步态和肌群颜色均为示意。

```sh
npm run director -- plan examples/lumbar-walk/SCRIPT.md --draft examples/lumbar-walk/shot-draft.json --seconds 30 --fps 15
npm run director -- validate examples/lumbar-walk/SCRIPT.md
node_modules/.bin/esbuild src/lumbar-walk.ts --bundle --format=esm --outfile=lumbar-walk.bundle.js
node render-lumbar-walk.mjs out/director/lumbar-walk/animation-plan.json
```

输出位于 `out/director/lumbar-walk/lumbar-walk.mp4`。给渲染命令追加 `--check` 可只出四张关键帧。

要让这套解剖示例执行计划中的景别和运镜，渲染时加 `--plan-camera`。仍使用四个现有画面阶段，第一镜是侧面纸片人物，可平移、跟拍、推拉或固定机位。三维解剖镜头可环绕。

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

上游导演文档描述的是配套 Remotion 工程。仓库根目录的同名命令是本项目依照公开规范编写的 Rail 分镜入口，使用本页的参数和输出格式。

### 站台接动作计划（Remotion）

站台场景沿用审查分支的源码，读取所选导演计划。原制作工程的
`public/r-station/` 应含 vest.svg、hair-edges.svg、case.svg 及
face-0.svg 至 face-14.svg。缺原素材会列出文件并退出。
从仓库根目录运行（public 也可通过 `--public /路径/public` 指定）：

```bash
npm ci
npm run render:station -- --out out/station-f52
npm run render:station -- --plan docs/rail-skills-review/station-source/src/sandboxes/r-station-tight/director-plan-f55.json --out out/station-f55
```

两次分别输出 picture.mp4 及从该视频解码的 F51–F56 PNG。需要 FFmpeg；
可用 CHROME 指定 Chromium 可执行文件。验收时用 ffprobe 核对两个视频均为
102 帧、24 fps、4.25 秒。同看 F51、F55、F56，再核对 F52–F54：
两版此处视角不同，右门开度、灯亮度、迈步相位、箱相对持箱手的位置应延续。
