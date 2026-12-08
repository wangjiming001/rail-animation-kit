import './loopback.mjs';
import path from 'node:path';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
import {preflight} from './preflight.mjs';
import {compileShotSkill} from './shot-skills/pov.mjs';
const {values}=parseArgs({args:process.argv.slice(3),options:{baseline:{type:'string'},change:{type:'string'},reference:{type:'string'},'check-only':{type:'boolean'}}});
const folder=path.resolve(process.argv[2]);
const reportPath=path.join(folder,'skill-preflight.json');
if(values.baseline&&path.resolve(values.baseline)===reportPath)throw Error('基准不能与本轮输出用同一目录');
if(!values['check-only']&&!process.env.CHECK_FRAMES&&fs.existsSync(path.join(folder,'picture.mp4')))throw Error('请复制分镜与素材到新的目录，保留原成片');
const plan=compileShotSkill(JSON.parse(fs.readFileSync(path.join(folder,'shot-plan.json'),'utf8')));
const report=preflight(folder,plan,values);
fs.writeFileSync(reportPath,JSON.stringify(report,null,2)+'\n');
fs.writeFileSync(path.join(folder,'resolved-shot-plan.json'),JSON.stringify(plan,null,2)+'\n');
if(values['check-only']){console.log('七项技术预检通过；画面待审');process.exit(0);}
const {bundle}=await import('@remotion/bundler');
const {selectComposition,renderMedia,renderStill}=await import('@remotion/renderer');
const entryPoint=fileURLToPath(new URL('./compose.tsx',import.meta.url));
const url=await bundle({entryPoint,publicDir:path.join(folder,'public')});
const traces=new Map(), volume=new Map();
const opts={serveUrl:url,id:'RailFull',inputProps:{plan},browserExecutable:process.env.CHROME,forceIPv4:true,timeoutInMilliseconds:90000,chromiumOptions:{gl:'swangle'},onBrowserLog:l=>{if(l.text.startsWith('RAIL_FULL ')){const x=JSON.parse(l.text.slice(10));traces.set(x.f,x);}else if(l.text.startsWith('ROLE_VOLUME ')){const x=JSON.parse(l.text.slice(12));volume.set(x.f,x);}}};
const composition=await selectComposition(opts);
if(process.env.CHECK_FRAMES){
 for(const frame of process.env.CHECK_FRAMES.split(',').map(Number))await renderStill({...opts,composition,frame,output:path.join(folder,'F'+frame+'.png')});
} else {
 const pending=path.join(folder,'picture-pending.mp4');
 await renderMedia({...opts,composition,codec:'h264',crf:17,concurrency:3,outputLocation:pending,onProgress:({renderedFrames:f})=>{if(f%60===0)console.log('frame',f)}});
 if(['top-hat.v1','miner-sifting.v1'].includes(plan.setConfig.characterFit?.solid)){if(volume.size!==plan.frames)throw Error('人物体积记录未覆盖全片');fs.writeFileSync(path.join(folder,'role-volume.json'),JSON.stringify([...volume.values()].sort((a,b)=>a.f-b.f),null,2));}
 fs.writeFileSync(path.join(folder,'render-trace.json'),JSON.stringify([...traces.values()].sort((a,b)=>a.f-b.f),null,2));
 fs.renameSync(pending,path.join(folder,'picture.mp4'));
}
