import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const valid=(ok,msg)=>{if(!ok)throw Error(msg)};
export function plan(input){
 const {fps, timing, events={}, views, beats}=input;
 const isFrame=x=>Number.isInteger(x)&&x>=0;
 valid([24,25,30].includes(fps)&&['estimate','voice-aligned'].includes(timing),'必须写帧率和时间码来源');
 valid(Object.values(events).every(isFrame),'事件帧不可假定');
 valid(Array.isArray(views)&&views.length&&Array.isArray(beats)&&beats.length,'缺镜头候选或叙事拍');
 valid(new Set(views.map(v=>v.id)).size===views.length && views.every(v=>v.id&&v.angle&&v.size&&Array.isArray(v.sees)&&Array.isArray(v.leads)),'机位缺失或重复');
 let end=0, current; const decisions=[];
 for(const b of beats){
  valid(b.id&&b.phase&&b.lead&&typeof b.newInfo==='string'&&b.newInfo.trim(),'每拍要有新的观众信息、信息阶段和拍摄主体');
  valid(isFrame(b.in)&&isFrame(b.out)&&b.in===end&&b.out>b.in,b.id+' 帧区间必须连续');
  valid(Array.isArray(b.mustShow)&&b.mustShow.length&&Array.isArray(b.mustHide),b.id+' 缺必拍／禁露项');
  const matches=views.filter(v=>v.leads.includes(b.lead)&&b.mustShow.every(x=>v.sees.includes(x))&&!b.mustHide.some(x=>v.sees.includes(x)));
  valid(matches.length,b.id+' 找不到能看清又不剧透的机位；先补走位或素材，不套默认');
  if(b.when){
   const f=events[b.when];
   valid(Number.isInteger(b.readFrames)&&b.readFrames>0&&isFrame(f),b.id+' 证据事件未落帧或未给阅读时间');
   valid(f>=b.in&&f+b.readFrames<=b.out,b.id+' 证据来不及看完，先不要切结果');
  }
  const old=current;current=matches.some(v=>v.id===old?.id)?old:matches[0];
  decisions.push({id:b.id,in:b.in,out:b.out,view:current.id,angle:current.angle,size:current.size,transition:!old?'start':old.id===current.id?'hold':'change-view',lead:b.lead,mustShow:b.mustShow,mustHide:b.mustHide,newInfo:b.newInfo,...(b.when?{event:b.when,eventFrame:events[b.when],readUntil:events[b.when]+b.readFrames}:{})});
  end=b.out;
 }
 return {title:input.title,fps,timing,decisions,visualReview:'pending-render-no-sound',note:'候选顺序由导演给优先级；change-view 可执行为切、叠或可读的连续重构。'};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{console.log(JSON.stringify(plan(JSON.parse(readFileSync(process.argv[2],'utf8'))),null,2))}
 catch(e){console.error(e.message);process.exitCode=1}
}
