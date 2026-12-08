import * as T from 'three';
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export const contour=[[0,-.142],[.26,-.142],[.39,-.125],[.47,-.088],[.54,-.026],[.56,.014]];
export const faceCenter=v(0,2.021,-.026);
export const faceRadii=v(.491,.467,.301);
export const rimRadius=.554,rimTube=.017,rimY=.015;
const anchor=v(0,1.62,-.034);
const points=[];
for(let i=0;i<128;i++){
 const a=2*Math.PI*i/128;
 for(let j=0;j<12;j++){
  const b=j/12*2*Math.PI,r=rimRadius+rimTube*Math.cos(b);
  points.push(v(r*Math.cos(a),rimY+rimTube*Math.sin(b),r*Math.sin(a)));
 }
 for(let j=1;j<contour.length;j++)for(let k=0;k<=4;k++){
  const t=k/4,r=contour[j-1][0]*(1-t)+contour[j][0]*t,h=contour[j-1][1]*(1-t)+contour[j][1]*t;
  points.push(v(r*Math.cos(a),h,r*Math.sin(a)));
 }
}
export function neckPose(head,pitch,yaw,expression){
 head.rotation.set(pitch,yaw,0);
 head.position.copy(anchor).sub(anchor.clone().applyQuaternion(head.quaternion));
 head.position.y-=.010+.010*expression/12;
}
export function headPropClearance(head,prop,center=faceCenter,radii=faceRadii){
 head.updateWorldMatrix(true,false);prop.updateWorldMatrix(true,false);
 const matrix=head.matrixWorld.clone().invert().multiply(prop.matrixWorld);
 let nearest=Infinity;const x=v();
 for(const p of points){x.copy(p).applyMatrix4(matrix).sub(center).divide(radii);nearest=Math.min(nearest,x.length());}
 return nearest;
}
export function requireClearance(clearance,frame){
 if(!Number.isFinite(clearance)||clearance<1.12)throw Error('头部与容器安全间隙不足：F'+frame);
}
export function auditRig(plan,readAt){
 const fit=plan.setConfig.characterFit,e=plan.eventFrames, actor=new T.Group(),pivot=new T.Group(),pose=new T.Group(),head=new T.Group(),prop=new T.Group();
 actor.position.fromArray(fit.position);actor.rotation.y=fit.yaw;actor.scale.setScalar(fit.scale);
 actor.add(pivot);pivot.add(pose);pose.position.y=-.6;pose.add(head);
 if(plan.handledProp)prop.scale.fromArray(plan.handledProp.scale);
 let min=Infinity;
 for(let f=0;f<plan.frames;f++){
  const b=readAt(plan.performance,f);
  const u=Math.max(0,Math.min(1,(f-e.held)/(e.rock+4-e.held))), up=u*u*(3-2*u);
  pivot.position.set(b.weight,.60,0);pivot.rotation.z=b.lean;
  neckPose(head,b.pitch,b.yaw,b.expression);
  prop.position.set(b.slide,1.252+.142*(prop.scale.y-1)+.206*b.lift,.67-.40*b.lift);
  prop.rotation.set(.042*up,.02*up,b.roll);
  const gap=headPropClearance(head,prop);
  requireClearance(gap,f);min=Math.min(min,gap);
 }
 return {checkedFrames:plan.frames,minimumNormalizedGap:min};
}
