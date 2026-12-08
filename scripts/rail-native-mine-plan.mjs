import fs from 'node:fs';
import {compileRailSkills,validateRailSkills,seven} from '../upstream/claude-shorts-skills/skills/cartoon-3d-short/templates/rail/rail-skills.mjs';
const [source,out,inventoryFile,characterFile,caveFile]=process.argv.slice(2);
if(!source||!out||!inventoryFile||!characterFile||!caveFile)throw Error('Expected reviewed mine performance-plan JSON, output filename, asset inventory JSON, character binding JSON, and saved cave layers JSON');
const plan=JSON.parse(fs.readFileSync(source,'utf8'));
plan.lights.ambient=1.02;plan.lights.key='#fff1dc';plan.lights.lamp='#ffe7c3';plan.lights.wallLantern.color='#ffeccc';
plan.lights.keyIntensity=.79;
plan.lights.wallLantern.intensity=36;
plan.palette.floor='#987e68';
plan.palette.wall='#71503a';
plan.cameras.setup={p:[-2.74,2.98,6.60],t:[-.21,1.46,.08],fov:34};
plan.cameras.reaction={p:[-2.75,2.98,6.35],t:[-.18,1.43,.12],fov:35};
const p=compileRailSkills({intent:'sift-over-bucket',narration:'他把盘里的砂石轻轻摇开。看盘底，几粒金色碎屑露出来了。',plan,inventory:JSON.parse(fs.readFileSync(inventoryFile,'utf8')),character:JSON.parse(fs.readFileSync(characterFile,'utf8')),cave:JSON.parse(fs.readFileSync(caveFile,'utf8'))});
for(const key of seven){
 const bad={...p};delete bad[key];let blocked=false;
 try{validateRailSkills(bad);}catch{blocked=true;}
 if(!blocked)throw Error('Missing skill did not block render: '+key);
}
fs.writeFileSync(out,JSON.stringify(p)+'\n');
