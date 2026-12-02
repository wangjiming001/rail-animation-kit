# 上游 Rail 与审图代码

源码来自 [fahniazz/claude-shorts-skills](https://github.com/fahniazz/claude-shorts-skills) 的 `skills/cartoon-3d-short`，保留原目录结构和 [许可证](LICENSE)。

- [原始 Rail 模板](templates/rail) 包含场景、镜头、骨架动作、角色和渲染模块。原模板需要上游的 Remotion 工程和故事素材。
- [审核规程](references/QUALITY_ASSURANCE.md) 和 [美术评分表](presets/REVIEW_RUBRIC.md) 说明技术筛查、视觉模型审核和终审。
- [short_qa.py](templates/scripts/short_qa.py) 可直接审核导出的 MP4。[beat_sheet.py](templates/scripts/beat_sheet.py) 需要文案时间轴。[sbs_sheet.py](templates/scripts/sbs_sheet.py) 生成前后对照。
- [frame_check.mjs](templates/scripts/frame_check.mjs) 和 [fx_gate.mjs](templates/scripts/fx_gate.mjs) 依赖上游 Remotion 工程的组件、日志和目录结构。当前可运行的独立 WebGL 示例见 [根目录 README](../../README.md)。
