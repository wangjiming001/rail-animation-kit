import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
const demand=(ok,why)=>{if(!ok)throw new Error(why)};
const natural=n=>Number.isInteger(n)&&n>=0;
export function validateBridge(plan,t){
 const {cue,notice,handoff,close}=t;
 const frames=[cue.readable,cue.settled,notice.eyes,notice.head,notice.body,handoff.firstMotion,handoff.endExclusive,close.readable,close.endExclusive];
 demand(plan.fps===t.fps&&t.fps>0&&frames.every(natural),'帧号无效或分镜帧率与动作卡不一致');
 const ds=plan.decisions;
 demand(Array.isArray(ds)&&ds.length>0&&ds.at(-1).out===close.endExclusive,'样例完结帧应与分镜一致');
 demand(cue.readable<=notice.eyes&&notice.eyes<=notice.head&&notice.head<=notice.body,'该样例的表演顺序应为：线索可读、视线、头、身体。若是先有预期的故事，请不用此子模板');
 demand(cue.readable<=cue.settled,'线索至少先可辨、再稳定');
 demand(notice.body<=handoff.firstMotion&&handoff.firstMotion<handoff.endExclusive&&handoff.endExclusive<=close.readable&&close.readable<close.endExclusive,'动作或回收顺序不连续');
 const i=ds.findIndex(d=>d.id===handoff.from);const a=ds[i],b=ds[i+1];
 demand(a&&b&&b.id===handoff.to&&a.out===b.in,'交接不是相邻镜头');
 demand(a.view!==b.view&&handoff.firstMotion<b.in&&b.in<handoff.endExclusive,'切点未落在同一动作的可见进行段内');
 demand(handoff.action?.trim()&&handoff.anchor?.trim(),'写明同一个动作与可追踪物');
 return {plan:'结构通过',cutFrame:b.in,cameraTransition:[a.view,b.view],visualReview:'仍须检查成片触发、脚步相位、道具挂接与方向'};
}
if(process.argv[1]&&fs.realpathSync(process.argv[1])===fileURLToPath(import.meta.url)){
 try {
  const [p,t]=process.argv.slice(2).map(q=>JSON.parse(fs.readFileSync(q,'utf8')));
  console.log(JSON.stringify(validateBridge(p,t),null,2));
 }catch(e){console.error(e.message);process.exitCode=1}
}
