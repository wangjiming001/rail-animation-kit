// The mine profile is a supported execution contract, not a classifier for arbitrary stories.
const finite=(n,a,b)=>Number.isFinite(n)&&n>=a&&n<=b;
const hex=s=>typeof s==='string'&&/^#[a-f0-9]{6}$/i.test(s);
const vector=(p,a,b)=>Array.isArray(p)&&p.length===3&&p.every(x=>finite(x,a,b));
const need=(ok,k)=>{if(!ok)throw Error('Rail 七项 ['+k+'] 缺少可执行参数或实际画面记录，禁止交付');};
const eps=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<1e-5;
const eqV=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((x,i)=>eps(x,b[i]));
const key=x=>typeof x==='string'&&x.trim().length!==0;
export const sevenNames=['story','prop','space','environment','lighting','color','continuity'];
export const mineActionDefault={restIn:224,restOut:266,releaseOut:283,inspectOut:306};
export function mineWorldContract(p){
 return {
  story:{decision:p.appliedShotSkill.id,setupFov:p.cameras.setup.fov},
  prop:{id:p.propId,rimColor:'#99b3c9'},
  space:{id:p.set,actor:p.actorId,actorOrigin:[...p.setConfig.characterFit.position]},
  environment:{ids:[...p.surroundIds],cratePosition:[-1.53,.55,-2.35],paperPosition:[-1.04,2.40,-1.36], layout:{id:'cave.retaining-gallery.v1',retainingWall:[-1.31,-.83,-5.1],roofY:3.62,opening:[1.08,-2.35],lantern:[.06,.008,1.60],keyPosition:[.95,3.78,2.38],keyTarget:[.12,.08,.35]}},
  lighting:{id:p.lightingId,keyIntensity:p.lights.keyIntensity},
  color:{id:p.paletteId,floor:p.palette.floor,grade:'day'},
  continuity:{id:p.actionId,...mineActionDefault},
 };
}
export function validateMineContract(p){
 const {story:s,prop,space,environment:e,lighting:l,color:c,continuity:u}=p;
 need(key(s?.decision)&&finite(s.setupFov,24,46),'story');
 need(key(prop?.id)&&hex(prop.rimColor),'prop');
 need(key(space?.id)&&key(space.actor)&&vector(space.actorOrigin,-1.5,.7),'space');
 need(Array.isArray(e?.ids)&&e.ids.join(',')==='r-mine-crate-stack,r-mine-paper-wall-tag'&&vector(e.cratePosition,-4,4)&&vector(e.paperPosition,-4,4)&&e.layout?.id==='cave.retaining-gallery.v1'&&vector(e.layout.retainingWall,-7,7)&&e.layout.retainingWall[1]-e.layout.retainingWall[2]>3&&finite(e.layout.roofY,2.5,4.8)&&Array.isArray(e.layout.opening)&&e.layout.opening.length===2&&e.layout.opening.every(x=>finite(x,-7,7))&&vector(e.layout.lantern,-4,4)&&vector(e.layout.keyPosition,-5,5)&&vector(e.layout.keyTarget,-5,5),'environment');
 need(key(l?.id)&&finite(l.keyIntensity,.35,2.4),'lighting');
 need(key(c?.id)&&hex(c.floor)&&['day','golden','night'].includes(c.grade),'color');
 const seq=[u?.restIn,u?.restOut,u?.releaseOut,u?.inspectOut];
 need(key(u?.id)&&seq.every(x=>Number.isInteger(x)&&finite(x,224,308))&&seq.every((x,i)=>i===0||x-seq[i-1]>=5)&&u.restIn===224,'continuity');
 return p;
}
const ease=(f,a,b)=>{const u=Math.min(1,Math.max(0,(f-a)/(b-a)));return u*u*(3-2*u);};
const norm=s=>typeof s==='string'?s.toLowerCase():'';
export function verifyMineSkillFrame(p,f){
 const z=f.executed;
 need(z,'all');
 const sf=p.frameMap[f.frame],d=p.plan.decisions.find(d=>d.in<=sf&&sf<d.out);
 need(f.view===d?.view&&z.story?.camera?.length===3&&z.story.camera.every(Number.isFinite)&&finite(z.story.fov,8,110)
  &&(f.view!=='setup'||eps(z.story.fov,p.story.setupFov))
  &&(f.view!=='hands'||f.lead?.rule===p.story.decision),'story');
 need(z.prop?.rimVisible===true&&norm(z.prop.rimColor)===norm(p.prop.rimColor)&&f.assetUse?.panSurface?.id===p.assets.panSurface.id,'prop');
 need(eqV(z.space?.actorOrigin,p.space.actorOrigin)&&z.space.receiverDepth>.4&&z.space.receiverAttached===true,'space');
 need(z.environment?.length===2&&z.environment.every((x,i)=>x.id===p.environment.ids[i]&&x.active&&eqV(x.world,i===0?p.environment.cratePosition:p.environment.paperPosition)),'environment');
 need(z.layout?.wallPieces>=20&&z.layout?.roofPieces>=10&&z.layout?.portalPieces>=9
  &&eqV(z.layout.lantern,p.environment.layout.lantern)&&eqV(z.layout.focus,p.environment.layout.keyPosition)
  &&z.layout.localShadows===true&&z.layout.materials?.plank===p.assets.cave?.plank?.sha256&&z.layout.materials?.rock===p.assets.cave?.rock?.sha256,'environment');
 need(eps(z.lighting?.key,p.lighting.keyIntensity)&&z.lighting.lamp>0&&z.lighting.keyAttached===true,'lighting');
 need(norm(z.color?.floor)===norm(p.color.floor)&&z.color.grade===p.color.grade&&z.color.gradeActive===true,'color');
 const u=p.continuity;
 need(eps(f.sourceFrame,sf)&&f.headClearance>=1.12&&eps(f.restPan,ease(sf,u.restIn,u.restOut))
  &&eps(f.inspection,ease(sf,u.releaseOut,u.inspectOut))&&z.continuity?.restSupported===(f.restPan===1)
  &&(!f.grip||f.handGaps.every(x=>x<.001))&&(!f.inspection||f.restPan===1),'continuity');
}
export function verifyMineSeven(p,frames,start,end){
 need(frames.length===end-start+1,'all');
 for(let i=0;i<frames.length;i++){
  const f=frames[i];
  need(f.frame===i+start,'all');
  verifyMineSkillFrame(p,f);
  if(i&&f.view!==frames[i-1].view){
   const delta=Math.hypot(...f.pan.map((x,k)=>x-frames[i-1].pan[k]));
   need(delta<.05,'continuity');
  }
 }
}
