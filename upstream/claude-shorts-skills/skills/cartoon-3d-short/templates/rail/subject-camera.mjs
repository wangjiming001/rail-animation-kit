import * as T from 'three';

export const SUBJECT_TAKE = 'subject-take';
export const TAKE_ID = 'rail.follow-story-subjects.v1';
const clamp = (t) => Math.max(0, Math.min(1, t));
const ease = (t) => {const u=clamp(t);return u*u*(3-2*u);};
const vec = (p) => new T.Vector3(...p);

// Same subject-fit contract as Ricks Studio: scene-space subject points and
// a desired screen rectangle determine distance and position, not a camera preset.
export function fitSubjects(points, direction, fov, aspect, {width=.76,height=.7,minDistance=.75}={}) {
 if(!points.length || !points.every(p=>p.isVector3&&p.toArray().every(Number.isFinite))) throw Error('故事镜头缺少真实主体');
 const forward=direction.clone().normalize(), right=new T.Vector3().crossVectors(forward,new T.Vector3(0,1,0)).normalize(), up=new T.Vector3().crossVectors(right,forward);
 if(right.lengthSq()<.5)throw Error('主体构图需要非垂直的朝向');
 const origin=points.reduce((sum,p)=>sum.add(p),new T.Vector3()).multiplyScalar(1/points.length);
 const samples=points.map(p=>{const q=p.clone().sub(origin);return [q.dot(right),q.dot(up),q.dot(forward)];});
 const k=Math.tan(fov*Math.PI/360);
 const limits=(d)=>{
  let lx=-Infinity,rx=Infinity,ly=-Infinity,ry=Infinity;
  for(const [x,y,z] of samples){
   const h=k*(z+d),w=h*aspect;
   lx=Math.max(lx,x-w*width);rx=Math.min(rx,x+w*width);
   ly=Math.max(ly,y-h*height);ry=Math.min(ry,y+h*height);
  }
  return {lx,rx,ly,ry,ok:lx<=rx&&ly<=ry};
 };
 let lo=Math.max(minDistance,...samples.map(p=>.2-p[2])), hi=Math.max(2,lo);
 while(!limits(hi).ok&&hi<60)hi*=2;
 if(!limits(hi).ok)throw Error('主体过大，不能在该景别构图');
 for(let i=0;i<24;i++){const m=(lo+hi)/2;if(limits(m).ok)hi=m;else lo=m;}
 const {lx,rx,ly,ry}=limits(hi);
 const look=origin.clone().addScaledVector(right,(lx+rx)/2).addScaledVector(up,(ly+ry)/2);
 return {pos:look.clone().addScaledVector(forward,-hi),look,fov};
}

function sameTake(a,b,t){
 const u=ease(t);
 const look=a.look.clone().lerp(b.look,u);
 // Interpolate the aimed and tracked position, keeping a continuous take.
 return {look,pos:a.pos.clone().lerp(b.pos,u),fov:a.fov+(b.fov-a.fov)*u};
}

export function storyCamera({frame,cue,release,view,face,prop,relation,aspect}) {
 if(!(release>=cue))throw Error('镜头事件顺序无效');
 // Director requests framing, not coordinates: establish -> show the connector -> see reaction.
 const a=fitSubjects(relation,view,43,aspect,{width:.78,height:.74,minDistance:1.30});
 const b=fitSubjects([...face,...prop],view,41,aspect,{width:.75,height:.69,minDistance:1.02});
 const c=fitSubjects([...face,...prop],view,42,aspect,{width:.69,height:.70,minDistance:1.44});
 const p=(frame-(cue-10))/24, q=(frame-(release+9))/26;
 const mid=p<=0?a:p>=1?b:sameTake(a,b,p);
 return {...(q<=0?mid:q>=1?c:sameTake(mid,c,q)),stage:p<=0?'establish':p<1?'to-evidence':q<=0?'evidence':q<1?'to-reaction':'reaction'};
}

export function projectSubject(points,cam){
 return points.map(p=>p.clone().project(cam).toArray());
}

/** Test actual post-pose projections, not the approximate composition inputs. */
export function verifySubjectFrame(cam,bounds,solids) {
 const all=[...bounds.face,...bounds.prop], q=projectSubject(all,cam);
 if(!q.every(p=>p.every(Number.isFinite)&&Math.abs(p[0])<.96&&Math.abs(p[1])<.96&&p[2]>=-1&&p[2]<=1))throw Error('主体裁出画面');
 const ray=new T.Ray(),hit=new T.Vector3(),bb=new T.Box3();
 const v=new T.Vector3(),center=(ps)=>ps.reduce((a,p)=>a.add(p),new T.Vector3()).multiplyScalar(1/ps.length);
 for(const s of solids){
  if(s.kind==='cyl')continue; // box registry is conservative; cylinders need a separate geometry test.
  bb.min.copy(vec(s.a));bb.max.copy(vec(s.b));
  if(bb.containsPoint(cam.position))throw Error('相机穿入布景：'+s.n);
  for(const pt of [center(bounds.face),center(bounds.prop)]){
   const len=v.subVectors(pt,cam.position).length();
   ray.set(cam.position,v.normalize());
   const p=ray.intersectBox(bb,hit);
   if(p&&cam.position.distanceTo(p)<len-.06)throw Error('布景挡住主体：'+s.n);
  }
 }
 return {face:q.slice(0,bounds.face.length),prop:q.slice(bounds.face.length)};
}
