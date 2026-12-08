import fs from 'node:fs';
import {validateRailSkills} from '../rail/rail-skills.mjs';
export const railSkills = () => {
 const p=process.env.RAIL_SKILL_PLAN;
 if(!p){if(process.env.RAIL_REQUIRE_SKILLS==='1')throw Error('先生成七项计划；不回退旧渲染');return {};}
 return {railSkills:validateRailSkills(JSON.parse(fs.readFileSync(p,'utf8')))};
};

// Keep one R3F/Three context when native dependencies are workspace-linked.
export const railWebpack = (conf) => ({...conf,resolve:{...conf.resolve,alias:{...conf.resolve?.alias,
 ...Object.fromEntries(['three','react','react-dom','postprocessing','@react-three/fiber','@remotion/three','@react-three/postprocessing'].map(x=>[x,process.cwd()+'/node_modules/'+x]))
}}});
