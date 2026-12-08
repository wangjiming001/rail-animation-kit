import React,{useMemo} from 'react';
import * as T from 'three';
import {useThree} from '@react-three/fiber';
import {ThreeCanvas} from '@remotion/three';
import {AbsoluteFill,Composition,registerRoot,useCurrentFrame} from 'remotion';
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
const smooth=(f:number,a:number,b:number)=>{const t=Math.max(0,Math.min(1,(f-a)/(b-a)));return t*t*(3-2*t)};
function make(geometry:boolean,bad:boolean){
 const g=new T.Group(), m=(color:string)=>new T.MeshStandardMaterial({color,roughness:.82,side:T.DoubleSide});
 const ink=m('#292331'), wood=m('#a8724e'), rim=m('#d29b60'), floor=m('#81705f'), wall=m('#747c83'), metal=m('#405565'), pink=m('#844f64'), face=m('#f4e8d8');
 const mesh=(p:T.Object3D,geo:T.BufferGeometry,ma:T.Material,x=0,y=0,z=0,cast=true)=>{const s=new T.Mesh(geo,ma);p.add(s);s.position.set(x,y,z);s.castShadow=cast;s.receiveShadow=true;return s;};
 function box(p:T.Object3D,x:number,y:number,z:number,w:number,h:number,d:number,ma:T.Material,depth=true,casting=true){return mesh(p,new T.BoxGeometry(w,h,depth?d:.012),ma,x,y,z,casting);}
 const ell=(p:T.Object3D,x:number,y:number,z:number,a:number,b:number,c:number,ma:T.Material)=>{const s=mesh(p,new T.SphereGeometry(1,36,26),ma,x,y,z);s.scale.set(a,b,c);return s;};
 const rod=(p:T.Object3D,a:T.Vector3,b:T.Vector3,d:number,ma:T.Material)=>{const ab=b.clone().sub(a);const s=mesh(p,new T.CylinderGeometry(d,d,ab.length(),12),ma);s.position.copy(a).lerp(b,.5);s.quaternion.setFromUnitVectors(vec(0,1,0),ab.normalize());return s;};
 const plane=(x:number,y:number,z:number,w:number,h:number,ma:T.Material)=>mesh(g,new T.PlaneGeometry(w,h),ma,x,y,z,false);
 const staticShade=(x:number,y:number,z:number,w:number,h:number,ma:T.Material)=>box(g,x,y,z,w,h,.10,ma,geometry,geometry);
 const planks=['#897666','#857060','#93806a','#907d69','#7c6a61'].map(m);
 box(g,0,-.08,-1.30,11,.158,10,floor,true,false);
 for(let i=0;i<24;i++){
  const x=-5.55+i*.48;
  for(let j=0;j<4;j++){const z=-5.36+j*2.16+(i%2)*.46;box(g,x,-.012+(i%3)*.0003,z,.473,.027,2.145,planks[(i*3+j)%5],true,false);}
 }
 plane(0,2.05,-2.85,12,4.1,wall);
 const panel=['#788597','#707d88','#707985','#77808b'].map(m);
 for(let i=0;i<9;i++){
  plane(0,.24+i*.42,-2.835,11,.405,panel[i%4]);
 }
 staticShade(-1.85,1.59,-2.66,.25,3.18,wood);
 staticShade(1.60,1.59,-2.66,.27,3.18,wood);
 staticShade(0,3.07,-2.62,4.45,.23,wood);
 // Real column protrusion only in B; front face/world anchor retained.
 if(geometry){
  box(g,-1.85,1.59,-2.41,.244,3.18,.49,wood);
  box(g,1.60,1.59,-2.40,.268,3.18,.51,wood);
  box(g,0,3.07,-2.42,4.44,.23,.51,wood);
 }
 const glass=new T.MeshBasicMaterial({color:'#8aa6c7'});
 plane(1.02,2.10,-2.814,.77,.91,glass);
 for(const x of [.59,1.02,1.45])box(g,x,2.10,-2.78,.042,.98,.034,metal,true,false);
 for(const y of [1.62,2.10,2.57])box(g,1.02,y,-2.78,.91,.043,.034,metal,true,false);
 for(let i=0;i<3;i++){const s=staticShade(-.61,1.16+i*.32,-2.71,1.42,.060,wood);if(geometry)box(g,-.61,1.16+i*.32,-2.62,1.42,.06,.27,wood);}
 for(let i=0;i<6;i++){
   const a=m(['#415269','#975e62','#92806b'][i%3]);const x=-1.13+(i%3)*.36;
   box(g,x,1.32+Math.floor(i/3)*.32,-2.68,.16,.245,.15,a,geometry,geometry);
 }
 const top=(x:number,y:number,z:number,w:number,h:number,d:number,ma:T.Material,geo:boolean)=>{
  if(geo)return box(g,x,y,z,w,h,d,ma);
  plane(x,y-h/2,z+d/2,w,h,ma);
  const q=plane(x,y+h/2,z,w,d,ma);q.rotation.x=-Math.PI*.5;return q;
 };
 const tabx=.70,tabz=-.52;
 for(const sx of [-1,1])for(const sz of (geometry?[-1,1]:[1])){
  const x=tabx+.68*sx,z=tabz+.39*sz;box(g,x,.53,z,.14,1.06,.13,wood,geometry,geometry);
 }
 top(tabx,1.06,tabz,1.68,.125,1.03,rim,geometry);
 for(let i=0;i<6;i++){
  const q=plane(-.08+i*.29,1.126,tabz,.008,1.016,m('#87674c'));q.rotation.x=-Math.PI/2;
 }
 top(1.11,1.153,-.61,.37,.05,.25,m('#4f7980'),geometry);
 const o=new T.Group();o.position.set(.64,1.127,-.29);g.add(o);
 const height=.49,rad=.278;
 if(geometry){
  const profile=[[0,.017],[.213,.017],[.235,.07],[.271,.433],[.286,.468],[.286,.491],[.264,.491],[.252,.449],[.221,.101],[0,.101]];
  mesh(o,new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),64),rim);
  for(let j=0;j<20;j++){
   const a=j/20*Math.PI*2;
   const s=box(o,.255*Math.sin(a),.267,.255*Math.cos(a),.007,.361,.014,wood,true,false);s.rotation.y=a;s.rotation.x=.094;
  }
  for (const [y,r] of [[.12,.234],[.398,.268],[.481,.275]]){
   const x=mesh(o,new T.TorusGeometry(r,.020,10,48),y>.43?rim:metal,0,y,0);x.rotation.x=Math.PI/2;
  }
  const w=mesh(o,new T.CircleGeometry(.225,48),new T.MeshStandardMaterial({color:'#476e85',roughness:.32,metalness:.16,side:T.DoubleSide}),0,.21,0);w.rotation.x=-Math.PI/2;
 }else{
   const flat=(x:number,y:number,z:number,sx:number,sy:number,ma:T.Material)=>{const q=mesh(o,new T.CircleGeometry(1,48),ma,x,y,z,false);q.scale.set(sx,sy,1);return q;};
   box(o,0,.23,0,.544,.452,.01,rim,false,false);
   box(o,0,.13,.007,.557,.052,.01,metal,false,false);
   box(o,0,.37,.007,.557,.052,.01,metal,false,false);
   flat(0,.463,.009,.285,.051,rim);flat(0,.46,.015,.245,.034,m('#476e85'));
 }
 // Head and neck are 3-D and shared by both versions.
 const actor=new T.Group();actor.position.set(-.70,0,.20);g.add(actor);
 const trunk=ell(actor,0,.98,0,.25,.38,.145,pink);
 rod(actor,vec(-.10,.66,.01),vec(-.22,.06,.094),.028,ink);rod(actor,vec(.12,.66,0),vec(.21,.063,.073),.028,ink);
 ell(actor,-.235,.052,.15,.092,.041,.10,ink);ell(actor,.225,.052,.13,.086,.041,.108,ink);
 rod(actor,vec(-.20,1.13,.022),vec(-.31,.84,.12),.028,ink);rod(actor,vec(.22,1.13,.04),vec(.30,.85,.15),.028,ink);
 ell(actor,-.31,.84,.12,.040,.050,.041,ink);ell(actor,.30,.85,.15,.040,.050,.041,ink);
 rod(actor,vec(0,1.20,0),vec(0,1.47,.016),.10,face);
 const head=new T.Group();head.position.set(.016,1.63,.045);actor.add(head);
 const hx=.42,hy=.386,hz=.314,cy=.039;
 const shell=bad?mesh(head,new T.PlaneGeometry(hx*2,hy*2),face,0,cy,0):ell(head,0,cy,0,hx,hy,hz,face);
 const behind=ell(head,-.04,.12,-.105,.416,.371,.29,ink);behind.visible=!bad;
 const ear=ell(head,-.374,-.032,-.018,.063,.075,.066,face);ear.visible=!bad;
 const outlineMat = new T.MeshBasicMaterial({color:'#382631'});
 const patch=(x:number,y:number,d=0)=>vec(x,y,hz*Math.sqrt(Math.max(.026,1-(x/hx)**2-((y-cy)/hy)**2))+d);
 const line=(xy:number[][],d:number)=>{const c=new T.CatmullRomCurve3(xy.map(([x,y])=>patch(x,y,.007)));return mesh(head,new T.TubeGeometry(c,14,d,7,false),outlineMat,0,0,0,false);};
 const eyes=[-.119,.119].map(x=>{const p=patch(x,.014,.008);return ell(head,p.x,p.y,p.z,.030,.038,.016,ink);});
 line([[-.173,.090],[-.127,.11],[-.079,.096]],.010);
 line([[.074,.096],[.116,.11],[.164,.091]],.010);
 line([[-.046,-.145],[.007,-.156],[.058,-.132]],.011);
 const nose=patch(.043,-.045,.001);ell(head,nose.x,nose.y,nose.z,.039,.024,.032,face);
 const hat=new T.Group();head.add(hat);hat.position.set(-.012,.297,-.025);hat.rotation.z=-.095;
 const cap=mesh(hat,new T.CylinderGeometry(.455,.455,.045,52),metal,0,0,0);cap.scale.z=.84;
 const dome=ell(hat,-.018,.089,-.038,.344,.186,.275,metal);
 const topBand=mesh(hat,new T.CylinderGeometry(.325,.342,.045,48),ink,0,.044,-.036);topBand.scale.z=.84;
 const sky=new T.HemisphereLight('#e7e9f9','#877587',1.05);g.add(sky);
 const key=new T.SpotLight('#ffe5b9',99,16,.54,.14,2);
 key.position.set(-2.8,4.85,3.03);key.target.position.set(.57,.57,-.66);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.bias=-.00012;key.shadow.normalBias=.019;key.shadow.radius=2;g.add(key,key.target);
 return {g,head,shell,actor,eyes};
}
const V=(g:T.BufferGeometry)=>{const p=g.attributes.position;const arr=g.index;let v=0;const n=arr?arr.count:p.count;
 for(let i=0;i<n;i+=3){const a=new T.Vector3().fromBufferAttribute(p,arr?arr.getX(i):i),b=new T.Vector3().fromBufferAttribute(p,arr?arr.getX(i+1):i+1),c=new T.Vector3().fromBufferAttribute(p,arr?arr.getX(i+2):i+2);v+=a.dot(b.cross(c))/6;}return Math.abs(v);};
function View({solid,flatHead}:{solid:boolean,flatHead:boolean}){
 const f=useCurrentFrame(),q=useMemo(()=>make(solid,flatHead),[solid,flatHead]),{camera,gl,scene}=useThree();
 gl.shadowMap.enabled=true;gl.shadowMap.type=T.PCFSoftShadowMap;
 gl.toneMapping=T.ACESFilmicToneMapping;gl.toneMappingExposure=1.06;
 scene.background=new T.Color('#657285');
 const cut=f>=47;
 const t=smooth(f,1,38), nod=smooth(f,22,38)*(1-smooth(f,58,86));
 q.head.rotation.set(.06+.24*nod,-.08+.80*t-.29*smooth(f,52,84),-.06+.095*t);
 const pan=smooth(f,0,46);
 const cam=camera as T.PerspectiveCamera;
 if(!cut){cam.position.set(1.83+.22*pan,2.40,6.08-.25*pan);cam.lookAt(-.13,1.29,-.28);cam.fov=41;}
 else{cam.position.set(2.93,2.67,5.55);cam.lookAt(-.10,1.34,-.36);cam.fov=43;}
 cam.updateProjectionMatrix();cam.updateMatrixWorld(true);q.g.updateMatrixWorld(true);
 q.shell.geometry.computeBoundingBox();const size=q.shell.geometry.boundingBox!.getSize(vec()).multiply(q.shell.getWorldScale(vec()));
 const sc=q.shell.getWorldScale(vec());
 const target=q.head.getWorldPosition(vec()).project(cam);
 const neckGap=q.head.getWorldPosition(vec()).distanceTo(q.actor.localToWorld(vec(0,1.47,.016)));
 const data={f,view:cut?2:1,headWidth:size.x,headDepth:size.z,volume:V(q.shell.geometry)*sc.x*sc.y*sc.z,neckGap,headCenter:target.toArray(),headYaw:q.head.rotation.y,headPitch:q.head.rotation.x};
 console.log('HEAD_REVIEW '+JSON.stringify(data));
 return <primitive object={q.g}/>;
}
function Shot(p:any){return <AbsoluteFill><ThreeCanvas width={480} height={854} shadows camera={{near:.02,far:38}} gl={{antialias:true,preserveDrawingBuffer:true}}><View {...p}/></ThreeCanvas></AbsoluteFill>}
registerRoot(()=> <Composition id="RailLightDepth" component={Shot} width={480} height={854} fps={24} durationInFrames={96} defaultProps={{solid:true,flatHead:false}}/>);
