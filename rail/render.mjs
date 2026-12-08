import './loopback.mjs';
import path from 'node:path';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {bundle} from '@remotion/bundler';
import {selectComposition,renderMedia,renderStill} from '@remotion/renderer';
const folder=path.resolve(process.argv[2]);
const plan=JSON.parse(fs.readFileSync(path.join(folder,'shot-plan.json'),'utf8'));
const entryPoint=fileURLToPath(new URL('./compose.tsx',import.meta.url));
const url=await bundle({entryPoint,publicDir:path.join(folder,'public')});
const traces=new Map();
const opts={serveUrl:url,id:'RailFull',inputProps:{plan},browserExecutable:process.env.CHROME,forceIPv4:true,timeoutInMilliseconds:90000,chromiumOptions:{gl:'swangle'},onBrowserLog:l=>{if(l.text.startsWith('RAIL_FULL ')){const x=JSON.parse(l.text.slice(10));traces.set(x.f,x);}}};
const composition=await selectComposition(opts);
if(process.env.CHECK_FRAMES){
 for(const frame of process.env.CHECK_FRAMES.split(',').map(Number))await renderStill({...opts,composition,frame,output:path.join(folder,'F'+frame+'.png')});
} else {
 await renderMedia({...opts,composition,codec:'h264',crf:17,concurrency:4,outputLocation:path.join(folder,'picture.mp4'),onProgress:({renderedFrames:f})=>{if(f%60===0)console.log('frame',f)}});
 fs.writeFileSync(path.join(folder,'render-trace.json'),JSON.stringify([...traces.values()].sort((a,b)=>a.f-b.f),null,2));
}
