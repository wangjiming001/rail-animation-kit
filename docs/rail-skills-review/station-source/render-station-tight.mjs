import path from "node:path";
import os from "node:os";
import fs from "node:fs";
import {bundle} from "@remotion/bundler";
import {selectComposition,renderStill,renderMedia} from "@remotion/renderer";
const n=os.networkInterfaces.bind(os);os.networkInterfaces=()=>{try{return n()}catch{return {lo:[{address:'127.0.0.1',netmask:'255.255.255.255',family:'IPv4',internal:true,cidr:'127.0.0.1/8',mac:'00:00:00:00:00:00'}]}}};
const b=process.env.BUNDLE||await bundle({entryPoint:path.resolve("src/sandboxes/r-station-tight/index.tsx"),publicDir:path.resolve("public")});
console.log("BUNDLE",b);
const trace=new Map();
const opts={serveUrl:b,id:"Station",browserExecutable:process.env.CHROME||"/tmp/chromium",forceIPv4:true,timeoutInMilliseconds:90000,chromiumOptions:{gl:"swangle"},onBrowserLog:l=>{if(l.text.startsWith("CHECKOUT_QA ")){const d=JSON.parse(l.text.slice(12));trace.set(d.f,d);}}};
const composition=await selectComposition(opts);
const out=path.resolve("../../out/r-station-tight");fs.mkdirSync(out,{recursive:true});
if(process.env.STILLS){for(const f of [0,21,25,36,48,51,52,76,101])await renderStill({...opts,composition,frame:f,output:out+'/F'+f+'.png'});}
else{
 await renderMedia({...opts,composition,codec:"h264",crf:18,concurrency:4,outputLocation:out+"/picture.mp4",onProgress:({renderedFrames:f})=>{if(f%24===0)console.log("FRAME",f);}});
 fs.writeFileSync(out+'/render-trace.json',JSON.stringify([...trace.values()].sort((a,b)=>a.f-b.f),null,2));
}
