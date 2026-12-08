// Sample the same native Bridge/draft inputs. This runner creates diagnostic stills only.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {bundle} from '@remotion/bundler';
import {renderStill,selectComposition} from '@remotion/renderer';
import {railSkills,railWebpack} from '../upstream/claude-shorts-skills/skills/cartoon-3d-short/templates/scripts/rail-skills-input.mjs';
import {validateRailSkills} from '../upstream/claude-shorts-skills/skills/cartoon-3d-short/templates/rail/rail-skills.mjs';
import {verifyMineSkillFrame,sevenNames} from '../upstream/claude-shorts-skills/skills/cartoon-3d-short/templates/rail/mine-seven.mjs';
const out=process.argv[2];if(!out)throw Error('Provide a diagnostic output directory');
const {railSkills:base}=railSkills();
if(base?.shot!=='mine-sift')throw Error('This diagnostic profile is scoped to the supported native mine renderer');
fs.mkdirSync(out,{recursive:true});
const cases=[
 ['story',40,p=>{p.story.setupFov=28;}],
 ['prop',40,p=>{p.prop.rimColor='#b68852';}],
 ['space',40,p=>{p.space.actorOrigin[0]=-.92;}],
 ['environment',40,p=>{p.environment.cratePosition=[1.3,.55,.64];}],
 ['lighting',40,p=>{p.lighting.keyIntensity=.55;}],
 ['color',40,p=>{p.color.floor='#647685';}],
 ['continuity',119,p=>{Object.assign(p.continuity,{restOut:251,releaseOut:262,inspectOut:289});}],
];
for(const x of sevenNames){
 const q=structuredClone(base);delete q[x];assert.throws(()=>validateRailSkills(q),new RegExp('\\['+x+'\\]'));
}
const serveUrl=await bundle({entryPoint:path.resolve('native-mine-entry.tsx'),publicDir:path.resolve('public'),webpackOverride:railWebpack});
const browserExecutable=process.env.CHROME_PATH||null,chromiumOptions={gl:process.env.REMOTION_GL||'angle'};
const composition=await selectComposition({serveUrl,id:'NativeRailMine',inputProps:{railSkills:base},browserExecutable,chromiumOptions});
async function still(label,frame,profile){
 validateRailSkills(profile);
 let raw,post;
 await renderStill({composition,serveUrl,inputProps:{railSkills:profile},output:path.join(out,label+'.png'),frame,scale:.3,browserExecutable,chromiumOptions,timeoutInMilliseconds:300000,
  onBrowserLog(l){if(l.text.startsWith('RAIL_NATIVE ')){const f=JSON.parse(l.text.slice(12));if(f.frame===frame)raw=f;}
   if(l.text.startsWith('RAIL_POST ')){const f=JSON.parse(l.text.slice(10));if(f.frame===frame)post=f;}}
 });
 assert(raw&&post,label+' lacks runtime evidence');
 Object.assign(raw.executed.color,post);
 verifyMineSkillFrame(profile,raw);
 return raw;
}
const b40=await still('baseline-40',40,base),b119=await still('baseline-119',119,base);
const metric=(k,z)=>{
 switch(k){
  case 'story':return z.executed.story.fov;
  case 'prop':return z.executed.prop.rimColor;
  case 'space':return z.executed.space.actorOrigin;
  case 'environment':return z.executed.environment[0].world;
  case 'lighting':return z.executed.lighting.key;
  case 'color':return z.executed.color.floor;
  case 'continuity':return z.inspection;
 }
};
const evidence={};
for(const [k,frame,change] of cases){
 const p=structuredClone(base);change(p);
 assert.deepEqual(Object.keys(p).filter(x=>JSON.stringify(p[x])!==JSON.stringify(base[x])),[k]);
 const actual=await still(k,frame,p),before=metric(k,frame===40?b40:b119),after=metric(k,actual);
 assert.notDeepEqual(after,before,k+' ignored its parameters');
 evidence[k]={frame,before,after};console.log(k,JSON.stringify(evidence[k]));
}
fs.writeFileSync(path.join(out,'runtime.json'),JSON.stringify(evidence,null,2)+'\n');
