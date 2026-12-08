# Rail 技能与试片交接（仅供审查，未接入主渲染入口）
 
1. [导演技能入口](../../.agents/skills/direct-story-camera/SKILL.md)：叙事、站位与多角度、接动作切镜、操作因果、灯光与配色及七项验收。示例和独立校验器随附。
2. [人物调用规则](library-rules/人物调用规则.md)、[道具调用规则](library-rules/道具调用规则.md)：资产按 ID 复用。包含人物和道具索引、表情调用样例代码、动作卡、头部体积示例、环境配置候选。两个 SVG 生成器作为独立备选：[人物](../../.agents/skills/make-r-style-character-svg/SKILL.md)、[道具](../../.agents/skills/make-r-style-prop-v2/SKILL.md)。没有资产不能静默替换。
3. [站台试片源码与计划](station-source/src/sandboxes/r-station-tight/)：已在独立 Three.js + Remotion 工程试拍，4.25 秒、102 帧、24 fps。此处是供读代码的副本，未附私有素材、成片或外部原片证据图片，不是独立可渲染包。部分原始规则中的相对媒体链接、索引中的资产路径，只在制作工作区适用。

## 给 Codex 的核对任务
 
先只读。把这批文件与主分支的 `animation-plan.json`、入口映射和渲染器对照，指出哪些规则已有执行代码、哪些只有样片实现、哪些仍需接线，附路径和行号。优先复用现有计划格式；第一条接线目标是复现站台，之后只在计划移动切点 3 帧，验证总帧数不变、动作及道具连续。不要把测试通过写成批量渲染就绪。未附素材或证据不能靠猜测补全。
