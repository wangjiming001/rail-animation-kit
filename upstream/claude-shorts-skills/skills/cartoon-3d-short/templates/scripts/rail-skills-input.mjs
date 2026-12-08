import {createHash} from "node:crypto";
import fs from 'node:fs';
import path from 'node:path';
import {validateRailSkills} from '../rail/rail-skills.mjs';
export const railSkills = () => {
 const p=process.env.RAIL_SKILL_PLAN;
 if(!p){if(process.env.RAIL_REQUIRE_SKILLS==='1')throw Error('先生成七项计划；不回退旧渲染');return {};}
 const railSkills=validateRailSkills(JSON.parse(fs.readFileSync(p,'utf8')));
 if(railSkills.shot==='mine-sift'){
  const actor=railSkills.assets.character;
  for(const x of [actor.clothing,...actor.expressions,...Object.values(railSkills.assets.cave)]){
   const filename=path.resolve('public',x.file);
   if(!fs.existsSync(filename)||createHash('sha256').update(fs.readFileSync(filename)).digest('hex')!==x.sha256)
    throw Error('库里的人物或环境文件与绑定不符，禁止替换：'+x.file);
  }
   for(const part of railSkills.assets.panSurface.parts){
     const item=path.resolve('public',part.file);
     if(!fs.existsSync(item))throw Error('Rail 素材文件缺失 '+part.id+'，禁止换成临时图');
     const markup=fs.readFileSync(item,'utf8');
     for(const id of part.layers)if(!markup.includes('id="'+id+'"')&&!markup.includes("id='"+id+"'"))
       throw Error('Rail 素材 '+part.id+' 缺出镜图层 '+id);
   }
 }
 return {railSkills};
};

// Keep one R3F/Three context when native dependencies are workspace-linked.
export const railWebpack = (conf) => ({...conf,resolve:{...conf.resolve,alias:{...conf.resolve?.alias,
 ...Object.fromEntries(['three','react','react-dom','postprocessing','@react-three/fiber','@remotion/three','@react-three/postprocessing'].map(x=>[x,process.cwd()+'/node_modules/'+x]))
}}});
