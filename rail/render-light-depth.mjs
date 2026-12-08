import './loopback.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {bundle} from '@remotion/bundler';
import {selectComposition,renderMedia,renderStill} from '@remotion/renderer';
import {reviewHead,visualFrames} from './head-review.mjs';
const dest=path.resolve(process.argv[2]||'out/depth-audit');fs.mkdirSync(dest,{recursive:true});
const url=await bundle({entryPoint:fileURLToPath(new URL('./light-depth.tsx',import.meta.url))});
const trace=new Map();
const base={serveUrl:url,id:'RailLightDepth',browserExecutable:process.env.CHROME,forceIPv4:true,timeoutInMilliseconds:90000,chromiumOptions:{gl:'swangle'},onBrowserLog:l=>{if(l.text.startsWith('HEAD_REVIEW ')){const d=JSON.parse(l.text.slice(12));trace.set(d.f,d);}}};
const before=async (props,frame,name)=>{
 const cfg={...base,inputProps:props};const composition=await selectComposition(cfg);
 await renderStill({...cfg,composition,frame,output:path.join(dest,name+'.png')});
 return {cfg,composition};
};
trace.clear();
await before({solid:true,flatHead:true},39,'negative-F39');
let rejected=false;
try{reviewHead(trace,[39]);}catch(e){if(!String(e).includes('头部无足够实体厚度'))throw e;rejected=true;console.log(e.message);}
if(!rejected)throw Error('Negative fixture unexpectedly passed');
for(const [name,solid] of [['A',false],['B',true]]){
 trace.clear();
 const {cfg,composition}=await before({solid,flatHead:false},39,name+'-probe');
 reviewHead(trace,[39]);
 const wip=path.join(dest,name+'.unreviewed.mp4');
 await renderMedia({...cfg,composition,codec:'h264',crf:18,concurrency:6,outputLocation:wip,onProgress:({renderedFrames:n})=>{if(n===48||n===96)console.log(name,n);}});
 const rows=reviewHead(trace,Array.from({length:composition.durationInFrames},(_,i)=>i));
 const checkpoints = reviewHead(trace);
 if(checkpoints[3].view===checkpoints[4].view||checkpoints[2].headYaw<.55||checkpoints[2].headPitch<.22)throw Error('HEAD_REVIEW: 缺斜侧、低头或换机位动作证据');
 const film=path.join(dest,name+'.mp4');
 execFileSync('ffmpeg',['-v','error','-i',wip,'-f','null','-']);
 for(const f of visualFrames){
   execFileSync('ffmpeg',['-v','error','-ss',(f/24).toFixed(8),'-i',wip,'-frames:v','1','-threads','1','-y',path.join(dest,name+'-F'+f+'.png')]);
 }
 fs.writeFileSync(path.join(dest,name+'-review.json'),JSON.stringify({negativeRejected:rejected,frames:rows.length,checkpoints,scope:'几何与风险帧门槛；另需看片确认造型，不等同于自动人眼验收。'},null,2));
 fs.renameSync(wip,film);
}
