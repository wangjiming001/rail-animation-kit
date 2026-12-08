export const channels={
 lean:[-.27,.08], weight:[-.13,.13], pitch:[-.12,.38], yaw:[-.2,.2],
 expression:[0,12], lift:[0,1], slide:[-.18,.18], roll:[-.17,.17]
};
export function checkPerformance(plan){
 const score=plan.performance;
 if(!score)return;
 if(score.schema!==1||typeof score.story!=='string'||!score.story.trim()||!Array.isArray(score.keys)||score.keys.length<6)throw Error('AI 表演计划无效');
 const e=plan.eventFrames, keys=score.keys;
 if(keys[0].frame!==0||keys.at(-1).frame!==plan.frames-1)throw Error('表演曲线未覆盖全片');
 let prev=-1;
 for(const k of keys){
  if(!Number.isInteger(k.frame)||k.frame<=prev||k.frame>=plan.frames)throw Error('表演时间不连续');
  prev=k.frame;
  for(const [name,[lo,hi]] of Object.entries(channels))if(!Number.isFinite(k[name])||k[name]<lo||k[name]>hi)throw Error('表演参数越界：'+name);
  if(k.frame<e.held&&k.lift!==0)throw Error('还没托住，不得提盘');
  if(k.frame>=e.look&&(Math.abs(k.roll)>.02||Math.abs(k.slide)>.03))throw Error('角色确认时盘未稳住');
  if(k.frame<=e.reveal&&k.expression>7)throw Error('金粒出现前不能提前表现出发现结果');
 }
 const spans=keys.filter(k=>k.frame>=e.rock&&k.frame<e.settle);
 if(!spans.some(k=>k.roll<-.04)||!spans.some(k=>k.roll>.04))throw Error('缺少两个方向的有效摇动');
 if(!keys.some(k=>k.frame<e.reach&&k.pitch>.16)||!keys.some(k=>k.frame>=e.look&&k.pitch>.24&&k.expression>=8))throw Error('缺少先看盘和最后确认的表演');
}
export function performanceAt(score,f){
 if(!score)return null;
 const keys=score.keys;
 const i=keys.findIndex(k=>k.frame>=f);
 if(i<=0)return keys[i<0?keys.length-1:0];
 const a=keys[i-1],b=keys[i],u=(f-a.frame)/(b.frame-a.frame),w=u*u*(3-2*u);
 return Object.fromEntries(Object.keys(channels).map(k=>[k,a[k]+(b[k]-a[k])*w]));
}
