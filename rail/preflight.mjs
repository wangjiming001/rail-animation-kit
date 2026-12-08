import fs from 'node:fs';
import {verifyShotSkill} from './shot-skills/pov.mjs';
import {auditRig} from './head-rig.mjs';
import {checkPerformance,performanceAt} from './performance.mjs';
import path from 'node:path';
import {createHash} from 'node:crypto';

const ok=(condition,message)=>{if(!condition)throw Error(message);};
const present=v=>typeof v==='string'&&v.trim().length>0;
const object=v=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length>0;
const hash=v=>createHash('sha256').update(v).digest('hex');
function canonical(v){
 if(Array.isArray(v))return v.map(canonical);
 if(object(v))return Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])]));
 return v;
}
export const names=['story','prop','space','dressing','light','palette','continuity'];
const intents=JSON.parse(fs.readFileSync(new URL('./styles.json',import.meta.url),'utf8')).intents;
const labels=['文案/表演/运镜','关键道具','空间/人物站位','环境道具','灯光','配色','换机位复验'];

export function preflight(folder,plan,{baseline,change,reference}={}){
 verifyShotSkill(plan);
 checkPerformance(plan);
 const picked=intents[plan.selection?.intent];
 ok(picked&&picked.set===plan.set&&picked.lighting===plan.lightingId&&picked.palette===plan.paletteId,'出片被拦：场景、灯光和配色未按剧情用途选定');
 if(picked.set==='set.cave_recess')ok(plan.setConfig?.type==='mine'&&plan.setConfig.receiver==='r-mine-wood-barrel'&&plan.setConfig.receiverColors?.length>=3&&Array.isArray(plan.lights?.lampTarget)&&plan.lights.lampIntensity>0,'矿道镜头缺接砂桶或盘内照明');
 if(plan.performance&&!['top-hat.v1','miner-sifting.v1'].includes(plan.setConfig.characterFit?.solid))throw Error('AI 表演必须绑定经本次适配的立体角色');
 if(plan.handledProp){
  const s=plan.handledProp;
  ok(s.style==='white-saucer'&&plan.propId==='r-study-white-saucer'&&s.scale?.length===3&&s.scale.every(x=>Number.isFinite(x)&&x>=.7&&x<=1),'道具未在双手托持能力范围内');
 }
 const frame=n=>Number.isInteger(n)&&n>=0&&n<plan.frames;
 ok(Number.isInteger(plan.frames)&&plan.frames>0&&[24,30].includes(plan.fps),'时间轴：缺片长或帧率不受当前入口支持');
 for(const [keys,label] of [[['actorId','set','setConfig','cameras'],'空间/人物站位'],[['lightingId','lights'],'灯光'],[['paletteId','palette'],'配色'],[['propId'],'关键道具'],[['actionId','curves','eventFrames'],'动作']]){
  for(const k of keys)ok(present(plan[k])||object(plan[k]),label+'：缺 '+k);
 }
 ok(Array.isArray(plan.surroundIds)&&plan.surroundIds.every(present),'环境道具：缺资产清单');
 ok(Array.isArray(plan.decisions)&&plan.decisions.length>0,'文案与运镜：缺镜头');
 ok(Array.isArray(plan.voices)&&plan.voices.length===3&&plan.voices.every(v=>present(v.text)&&frame(v.start)&&Number.isInteger(v.frames)&&v.frames>0&&v.start+v.frames<=plan.frames),'声音：缺可用旁白时间轴');
 ok(Array.isArray(plan.sounds)&&plan.sounds.every(s=>/^[a-z][a-z0-9-]*$/.test(s.id)&&frame(s.frame)),'声音：缺有效提示音时间轴');
 for(const e of ['reach','held','rock','reveal','settle','look'])ok(frame(plan.eventFrames[e]),'动作：缺事件 '+e);
 ok(plan.actionId==='two_hand_sift','动作：本渲染器只实现已绑定的双手摇盘，不替用');
 ok(['reach','held','rock','reveal','settle','look'].every((e,i,a)=>i===0||plan.eventFrames[e]>=plan.eventFrames[a[i-1]]),'动作：事件顺序错误');
 let end=0;
 for(const d of plan.decisions){
  ok(d.in===end&&Number.isInteger(d.out)&&d.out>d.in&&d.out<=plan.frames,'换机位：镜头不连续 '+d.id);
  ok(['setup','hands','detail','reaction'].includes(d.view)&&object(plan.cameras[d.view])&&present(d.newInfo)&&d.mustShow?.length,'运镜：镜头缺必看信息或可用机位 '+d.id);
  if(d.event)ok(plan.eventFrames[d.event]===d.eventFrame&&d.eventFrame>=d.in&&d.readUntil>=d.eventFrame&&d.readUntil<=d.out,'运镜：事件偏离镜头 '+d.id);
  end=d.out;
 }
 ok(end===plan.frames,'换机位：镜头未覆盖全片');
 const asset=n=>{
  let bytes;
  try{bytes=fs.readFileSync(path.join(folder,'public',n));}catch{throw Error('缺实际素材：'+n);}
  ok(bytes.length>0,'素材为空：'+n);
  return [n,hash(bytes)];
 };
 const heads=Array.from({length:13},(_,i)=>asset('head-'+i+'.svg'));
 const context=plan.surroundIds.map((_,i)=>asset('context-'+i+'.svg'));
 const audio=[...plan.voices.map((_,i)=>asset('voice-'+i+'.wav')),...plan.sounds.map(s=>asset(s.id+'.wav'))];
 const collision=plan.performance?auditRig(plan,performanceAt):null;
 const sections=[
  {decisions:plan.decisions,action:plan.actionId,curves:plan.curves,performance:plan.performance,events:plan.eventFrames,voices:plan.voices,sounds:plan.sounds,heads,audio},
  {id:plan.propId,treatment:plan.propTreatment,profile:plan.handledProp,asset:asset('hero.svg')},
  {id:plan.set,role:plan.actorId,setConfig:Object.fromEntries(Object.entries(plan.setConfig).filter(([k])=>k!=='contextProps')),cameras:plan.cameras,cameraPush:plan.cameraPush,body:asset('body.svg')},
  {ids:plan.surroundIds,context},
  {id:plan.lightingId,settings:plan.lights},
  {id:plan.paletteId,settings:plan.palette},
  {fps:plan.fps,frames:plan.frames,cuts:plan.decisions.map(d=>[d.in,d.out,d.view])}
 ];
 const checks=sections.map((value,i)=>({key:names[i],label:labels[i],digest:hash(JSON.stringify(canonical(value)))}));
 let comparison=null;
 if(baseline||change){
  ok(baseline&&names.includes(change)&&present(reference),'单项对比须同时指定基准、改动项和 R 原片时码');
  const ref=JSON.parse(fs.readFileSync(baseline,'utf8'));
  ok(ref.schema===1&&Array.isArray(ref.checks)&&ref.checks.length===7,'基准不是本入口的七项记录');
  const changed=checks.filter(x=>x.digest!==ref.checks.find(b=>b.key===x.key)?.digest);
  ok(!changed.some(x=>x.key!==change),'拒绝出片：发现非本轮改动：'+changed.filter(x=>x.key!==change).map(x=>x.label).join('、'));
  ok(changed.length===1,'没有检测到指定项的实际变化，不能作为新旧对比');
  comparison={changed:change,original:reference,baseline:path.basename(path.dirname(path.resolve(baseline)))};
 }
 return {schema:1,shotSkill:plan.appliedShotSkill,collision,title:plan.title,sourceReference:reference??null,comparison,checks,
  selection:plan.selection,applied:{receiver:plan.setConfig.receiver??null,actor:plan.actorId,action:plan.actionId,prop:plan.propId,set:plan.set,dressing:plan.surroundIds,lighting:plan.lightingId,palette:plan.paletteId},
  shots:plan.decisions.map(({id,in:a,out:b,view,newInfo})=>({id,in:a,out:b,view,newInfo})),
  status:'preflight-passed-visual-review-required',
  note:'技术检查只锁定计划与素材，不证明实际画面、风格、头部体积和操作因果已通过。'};
}
