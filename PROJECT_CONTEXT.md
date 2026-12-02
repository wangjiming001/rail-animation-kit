# Rail 动画项目交接

仓库为 `wangjiming001/rail-animation-kit`。本项目的脚本、渲染和 QA 位于仓库根目录。完整上游公开快照在 [`upstream/claude-shorts-skills/`](upstream/claude-shorts-skills/)，较早复制的 Rail 模板和技术审图源码在 [`upstream/fahniazz/`](upstream/fahniazz/)。改自己的功能时从根目录及 `src/` 下手。

## 当前版本

| 项目 | 现状 |
|---|---|
| 人物 | 用户退回了重画棱角脸的试验。预演默认使用上一版的 Rail 脸型和动态表情，搭配近白底色和定制帽子。 |
| 道具 | 用户已通过。手持物采用软袋、折角清单和水壶，舱壁上的工具箱、软袋、急救包各有用途和剪影。拉杆护壳重做，握点和转轴沿用原位。 |
| 灯光 | `bright-cabin` 是用户确认过的室内关键帧基线。视频默认 `bright-cabin-preview` 在此基础上分别补亮舱门、拉杆和舱外船体。新版已渲染和技术检查，用户尚未明确审核新版整段视频。 |
| 文案与分镜 | `npm run script`、`npm run director -- plan`、`npm run director -- validate` 可运行。导入草案的流程已经实测。实时模型调用依赖本机 Codex 登录或兼容模型配置，当前云端的 Codex CLI 曾返回 401。 |
| 渲染与审图 | `npm run check` 渲染关键帧，`npm run render` 输出视频，`npm run qa` 生成技术报告。声音、表情、构图和道具读图性按技能规则审核。 |

## 从哪里改

- [美术技能](.agents/skills/rail-art-direction/SKILL.md) 记录可复用流程、通过的画面和实测灯光参数。人物、道具或灯光的试验先用同机位 A/B 验证。
- [`src/rick-space-study.ts`](src/rick-space-study.ts) 定义太空舱、角色、道具、灯光和相机。`drawSpacePreview()` 是当前成片与关键帧的绘制入口。`drawSpaceShot()` 也用于历史 A/B。
- [`src/rail-kit/`](src/rail-kit/) 是共享绘制模块。角色纸片材质、`twoTone` 和标准材质对光源的响应不同。
- [`scripts/story-pipeline.mjs`](scripts/story-pipeline.mjs) 写文案和导演计划，[`scripts/story-plan.mjs`](scripts/story-plan.mjs) 校验分镜并生成渲染时间表。新故事要把分镜绑定到实际可执行的场景和动作。
- [`render-rick-space-study.mjs`](render-rick-space-study.mjs) 调用 Chromium 和 FFmpeg。快速样片的四镜是舱内全景、靠近舱门、拉杆特写和舱外船体。
- [`examples/lumbar-walk/`](examples/lumbar-walk/) 是正走与倒走的解剖运镜预演，场景由 [`src/lumbar-walk.ts`](src/lumbar-walk.ts) 绘制。复现步骤见 [README](README.md#正走与倒走运镜示例)。

## 上游制作与灯光调试

上游的 [`cartoon-3d-short`](upstream/claude-shorts-skills/skills/cartoon-3d-short/SKILL.md) 有 Rail、Bridge、Palace、Court、Diorama 五套可选模板。按题材选模板，按文案和词轴在 `story.ts` 中安排镜头，参照角色和环境手册制作角色与主道具。腰椎示例的自动分镜只绑定该例的现有素材与镜头接口。

仅调灯光时，使用指定样片的已有场景和机位，固定文案、人物、动作、道具、布景、镜头轨迹及时间表，在同一镜头进度输出 A/B。太空舱视频预演的最近一次灯光改动是 `6100d8f`，前后对照用 `6100d8f^` 和 `6100d8f` 的四镜。

## 复现和交接

从 [README 的离线示例](README.md#分镜接渲染) 复现 408×726、12 fps、48 帧的四镜样片。生成目录在 `out/`。仓库里的 [`examples/`](examples/) 保存可跨工作区查看的关键帧和对照图。

改动前先看 [TUNING_LOG.md](TUNING_LOG.md)。这里只记录当前状态。每轮的对照、结论、失败尝试和对应提交见日志。
