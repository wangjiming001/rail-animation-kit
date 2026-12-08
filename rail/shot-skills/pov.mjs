import * as T from 'three';
export const skillId='r.mine.eyeline-follow-and-push.v1';
const source={video:'TRUkQ1wbV2E',establish:27.49,wholePan:28.89,nearPush:[29.875,30.125],returnForNewAction:31.02};
export function compileShotSkill(plan){
 if(plan.selection?.intent!=='sift-over-bucket'||plan.actionId!=='two_hand_sift'||!plan.performance)
  throw Error('未找到可执行的原片运镜技能，禁止改用手设通用镜头');
 const [intro,pov,returnShot]=plan.decisions??[];
 if(plan.decisions?.length!==3||intro?.view!=='setup'||pov?.view!=='hands'||returnShot?.view!=='reaction')
  throw Error('必须先交代人物，整盘镜内连续推进，再回人物；不允许另切盘底视角');
 const e=plan.eventFrames;
 if(!(e.held<intro.out && e.reveal>pov.in && e.reveal+Math.round(.31*plan.fps)<pov.out))
  throw Error('人物、手与盘没有接住同一动作，无法使用原片运镜');
 const {cameraPush:ignored,...p}=plan;
 return {...p,appliedShotSkill:{id:skillId,source,view:'hands',in:pov.in,out:pov.out,
  anchor:'actor-eye-to-pan',pushIn:e.reveal,pushOut:e.reveal+Math.round(.31*plan.fps),hold:'same-camera'}};
}
export function verifyShotSkill(plan){
 if(plan.appliedShotSkill?.id!==skillId)throw Error('原片运镜规则没有接入，禁止渲染');
 const s=compileShotSkill(plan).appliedShotSkill;
 if(JSON.stringify(s)!==JSON.stringify(plan.appliedShotSkill))throw Error('原片运镜依据与实际镜头不一致');
}
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const ease=u=>{u=Math.max(0,Math.min(1,u));return u*u*(3-2*u);};
export function runPov(camera,world,plan,f){
 const s=plan.appliedShotSkill, eye=world.head.localToWorld(V(.10,2.139,.298));
 const center=world.prop.localToWorld(V(0,-.053,0));
 const lead=center.clone().sub(eye).setY(0).normalize();
 const at=world.prop.localToWorld(V(.175,-.066,.07));
 const q=ease((f-s.pushIn)/(s.pushOut-s.pushIn));
 const open=eye.clone().addScaledVector(lead,-.24).add(V(0,.68,0));
 camera.position.copy(open).lerp(at,.36*q);
 camera.lookAt(center.clone().lerp(at,q));
 camera.updateMatrixWorld(true);
 let bound=0;
 const grip=world.hands.map(h=>h.getWorldPosition(V()));
 const rims=Array.from({length:24},(_,i)=>world.prop.localToWorld(V(.56*Math.cos(i*Math.PI/12),0,.56*Math.sin(i*Math.PI/12))));
 for(const p of [...rims,...grip]){
  const a=camera.worldToLocal(p.clone());const z=-a.z;
  if(z<=.05)throw Error('主观镜头跳到容器背后');
  bound=Math.max(bound, Math.abs(a.x)/(.86*z*camera.aspect),Math.abs(a.y)/(.84*z));
 }
 const whole=2*Math.atan(bound)*180/Math.PI;
 camera.fov=whole*(1-.24*q);
 camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
 return {rule:s.id,progress:q,eye:eye.toArray(),pan:center.toArray(),camera:camera.position.toArray(),
  hands:grip.map(x=>x.clone().project(camera).toArray().slice(0,2)),target:at.toArray()};
}
