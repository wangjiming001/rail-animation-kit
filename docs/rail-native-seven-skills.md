# 七项接到原 Rail 底座（工作间切片）
原仓库次序：SCRIPT/录音词轴 → director/animation-plan.json → story.ts 镜头时间轴 → build/rail/world 场景 → cast 人物和动作、lights/shade/grade 光色 → Bridge 后期 → render_draft → FX gate → render_final 和解码复查。源仓库导演计划原本由制作员手工传到 story.ts；文本计划不会自动原生生效。

入口接法：
1. 用现有导演的 animation-plan.json 调用 `node scripts/rail-native-plan.mjs <原计划> <七项计划>`。首个适配仅为原 Rail 工作间的软管镜头；其他活动不冒用。
2. 把路径交给原库脚本的 `RAIL_SKILL_PLAN`，用 `RAIL_REQUIRE_SKILLS=1` 方式阻止缺计划。配好原库真实词轴与资产；符合原库的 Remotion 项目需要 `@react-three/postprocessing@3.0.4` 及一份 Three/R3F 实例。
3. 原 cast 消费人物位置、原生持物和表演；原 World 消费道具曝光、前景、镜头推进、灯光和配色，在原时间轴跟进原生 HOSE_UP。原 Bridge 的后期保留。映射保留原计划触发词与相对时间作记录；当前动作实际使用原生锚点，并不声称任意新旁白的时间轴已接通。
4. 原草稿输出实际轨迹，用 `node scripts/rail-native-check.mjs <七项计划> <输出_rail-native-trace.json>` 核查。自动检查不代表视觉审核通过；跨角度验收需另做，当前单镜适配不能走正式整片出口。未提供此扩展时，原仓库的标准命令保持原状。
5. 原 checkout 未附对应的完整词轴/声音和部分模型，私下技术试验用明确标记的时间/静音替身；不作为正式片、审美证据或源码附件。

这里不引入新的渲染器，也不将先前摇盘试验的布景、人物或配色移植成默认。
