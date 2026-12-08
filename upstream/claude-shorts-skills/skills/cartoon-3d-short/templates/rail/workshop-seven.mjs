import {TAKE_ID,SUBJECT_TAKE} from "./subject-camera.mjs";
// Observe the template's own cast and light, not an experimental renderer's mock state.
const ok=(x,k)=>{if(!x)throw Error('工作间七项 ['+k+'] 缺失或不匹配');};
export function verifyWorkshopSeven(p,rows,first,last,post){
 ok(rows.length===last-first+1,'coverage');
 for(let i=0;i<rows.length;i++){
  const r=rows[i],fx=post.get(r.frame);
  ok(r.frame===first+i&&r.camera?.every(Number.isFinite)&&r.push>=0&&r.push<=p.story.push+1e-6,'story');
  if(p.story.move===SUBJECT_TAKE)ok(r.cameraSkill?.id===TAKE_ID&&r.cameraSkill.face?.length===4&&r.cameraSkill.prop?.length===4,'subject-camera');
  ok(r.actualPose?.prop===p.prop.id,'prop');
  ok(r.set===p.space.set&&r.actualPose?.role===p.space.actor,'space');
  ok(r.act!=='contact'||r.foregroundActual===0,'environment');
  ok(r.light>0&&r.ambient>0&&r.light===rows[0].light&&r.ambient===rows[0].ambient,'lighting');
  ok(fx?.grade===p.color.native&&fx.gradeActive&&r.sat===rows[0].sat,'color');
  ok(r.continuity===p.continuity.state&&r.actors>0&&(i===0||r.set===rows[i-1].set),'continuity');
 }
 ok(rows.some(r=>r.act==='contact'&&r.push>0),'story:range-must-show-contact');
}
