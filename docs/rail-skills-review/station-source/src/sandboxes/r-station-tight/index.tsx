import React,{useEffect,useMemo,useState} from 'react';
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {Composition,registerRoot,useCurrentFrame,staticFile,delayRender,continueRender,cancelRender} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import plan from './director-plan.json';
const W=540,H=960,N=plan.decisions[plan.decisions.length-1].out,v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),ink='#302834';
const clamp=(x:number)=>Math.max(0,Math.min(1,x));const sm=(x:number)=>{x=clamp(x);return x*x*(3-2*x)};
const mat=(s:string)=>new T.MeshLambertMaterial({color:s});
const flat=(s:string)=>new T.MeshBasicMaterial({color:s});
const textures=async()=>{const l=new T.TextureLoader();return Promise.all(['vest','hair-edges','case',...Array.from({length:15},(_,i)=>'face-'+i)].map(async n=>{const x=await l.loadAsync(staticFile('r-station/'+n+'.svg'));x.colorSpace=T.SRGBColorSpace;x.anisotropy=4;return x;}));};
function mesh(p:T.Object3D,g:T.BufferGeometry,m:T.Material,x=0,y=0,z=0){const o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;p.add(o);return o}
function box(p:T.Object3D,x:number,y:number,z:number,w:number,h:number,d:number,c:string,l=false){return mesh(p,new T.BoxGeometry(w,h,d),l?flat(c):mat(c),x,y,z)}
function sphere(p:T.Object3D,x:number,y:number,z:number,w:number,h:number,d:number,c:string,rim=false){
 if(rim){const m=mat(ink);m.side=T.BackSide;const o=mesh(p,new T.SphereGeometry(1,36,24),m,x,y,z);o.scale.set(w+.014,h+.014,d+.014);o.castShadow=false;}
 const o=mesh(p,new T.SphereGeometry(1,36,24),mat(c),x,y,z);o.scale.set(w,h,d);return o;
}
function canvas(width:number,height:number,fn:(a:CanvasRenderingContext2D)=>void){const ca=document.createElement('canvas');ca.width=width;ca.height=height;fn(ca.getContext('2d')!);const t=new T.CanvasTexture(ca);t.colorSpace=T.SRGBColorSpace;return t;}
function decal(p:T.Object3D, tex:T.Texture,w:number,h:number,y:number,fn:(x:number,y:number)=>number){
 const g=new T.PlaneGeometry(w,h,28,25);const a=g.attributes.position;
 for(let i=0;i<a.count;i++){const x=a.getX(i),yy=a.getY(i)+y;a.setXYZ(i,x,yy,fn(x,yy))}
 g.computeVertexNormals();const material=new T.MeshLambertMaterial({map:tex,alphaTest:.32,depthWrite:true,polygonOffset:true,polygonOffsetFactor:-1});const o=mesh(p,g,material);o.castShadow=false;return o;
}
function marker(p:T.Object3D,x:number,y:number,z:number,s:string){
 const t=canvas(480,180,d=>{d.fillStyle='#304669';d.fillRect(0,0,480,180);d.strokeStyle='#e0c594';d.lineWidth=13;d.strokeRect(14,14,452,152);d.fillStyle='#fff3cf';d.font='bold 111px sans-serif';d.textAlign='center';d.textBaseline='middle';d.fillText(s,240,93);});
 mesh(p,new T.PlaneGeometry(.86,.322),new T.MeshBasicMaterial({map:t}),x,y,z);
}
function link(p:T.Object3D,r:number,m:T.Material){return mesh(p,new T.CylinderGeometry(r,r,1,12),m)}
function connect(o:T.Object3D,a:T.Vector3,b:T.Vector3){const d=b.clone().sub(a);o.position.copy(a).lerp(b,.5);o.scale.y=d.length();o.quaternion.setFromUnitVectors(v(0,1),d.normalize());}
function make(ts:T.Texture[]){
 const world=new T.Group();
 // Continuous platform with sunset-resistant day palette: red vehicle versus a blue canopy and pale stone.
 for(let i=0;i<18;i++)for(let j=0;j<12;j++)box(world,-9+i*1.02,-.08,-2.87+j*.74,1.013,.16,.731,['#cfc0a8','#d9cbb3','#e3d4bc'][(i*3+j*5+i*j)%3]);
 box(world,.6,0,-2.30,15,.014,.13,'#f0bd55');box(world,.6,-.10,-2.68,15,.24,.20,'#a98263');
 box(world,.3,1.65,-4.30,12.7,3.26,2.1,'#571e31');
 // Paint stays on the car; the door apertures are physical cutouts in the cladding.
 for(const [lo,hi] of [[-6,-2.34],[-.84,1.49],[2.99,6.65]]){
  box(world,(lo+hi)/2,1.67,-3.09,hi-lo,2.13,.16,'#d35e43');
  box(world,(lo+hi)/2,.99,-2.997,hi-lo,.11,.04,'#eed49a');
 }
 box(world,.32,2.96,-3.08,12.66,.43,.22,'#ac413d');box(world,.32,.227,-3.06,12.66,.38,.15,'#853646');
 box(world,.32,3.22,-3.40,12.8,.18,1.22,'#dd866a');
 for(const x of [-5,-3.45,.3,4.03,5.64]){
  box(world,x,1.94,-2.990,1.05,.74,.10,'#4b3b4c');box(world,x,1.94,-2.930,.93,.63,.018,'#83b2c0');
  const strip=box(world,x-.16,1.99,-2.918,.10,.59,.013,'#b3d0cf');strip.rotation.z=-.28;
 }
 const panels:T.Mesh[]=[];const warm:T.Mesh[]=[];
 for(const [x,k] of [[-1.59,1],[2.24,2]]){
  box(world,x,1.42,-3.36,1.61,2.27,.35,'#493142');box(world,x,.403,-3.123,1.57,.10,.87,'#d3a373');
  const wall=box(world,x,1.43,-3.197,1.48,2,.045,k===2?'#f3b968':'#6d5561',k===2);warm.push(wall);
  for(const j of [-1,1])box(world,x+j*.79,1.48,-2.975,.096,2.25,.21,'#612e3b');
  box(world,x,2.63,-2.962,1.67,.125,.23,'#612e3b');
  const door=new T.Group();world.add(door);door.position.set(x,0,-2.954);
  const surface=box(door,0,1.44,0,1.47,2.14,.12,'#99424c');box(door,0,1.79,.068,.94,.76,.015,'#57778c');
  box(door,0,1.79,.080,.06,.76,.014,'#ba9b94');box(door,0,1.28,.071,.12,.05,.03,'#cca76d');
  panels.push(door as any);
  marker(world,x,2.81,-2.937,String(k));
 }
 for(const x of [-5.9,5.5]){box(world,x,1.83,.26,.18,3.65,.20,'#3c6573');box(world,x,.24,.26,.34,.45,.34,'#a6a39a');}
 box(world,0,3.61,.23,13,.18,1.86,'#3e7184');box(world,0,3.51,1.11,13,.14,.13,'#30586d');
 for(let i=0;i<13;i++)box(world,-6.5+i*1.05,3.52,.21,.058,.11,1.68,'#5d8993');
 for(let i=0;i<8;i++){ const x=-9+i*2.7;box(world,x,2.65,-7.9,2.59,5.3,.85,['#d7a18e','#dbc1a0','#bcb3ca'][i%3]);for(let j=0;j<2;j++)box(world,x+(j-.5)*.85,3.31,-7.452,.70,.97,.022,'#8190a6'); }
 // Side camera sees a station waiting-room wall, rather than an empty sky behind the actor.
 box(world,-4.48,1.71,5.1,.29,3.41,8.8,'#d6b098');
 box(world,-4.24,3.38,5.1,.57,.16,8.95,'#47657c');
 box(world,-4.28,.48,5.1,.21,.80,8.9,'#6a758a');
 for(const z of [2.22,4.86,7.5]){
  box(world,-4.287,2.13,z,.11,1.30,1.65,'#415e71');
  box(world,-4.217,2.13,z,.035,1.13,1.47,'#85adc4');
  box(world,-4.19,2.13,z,.047,1.19,.069,'#dae0dc');
  box(world,-4.14,1.47,z,.24,.09,1.77,'#ece2c3');
 }
 box(world,-3.70,.47,5.65,.57,.092,1.71,'#ae7955');
 for(const z of [5.03,6.27])box(world,-3.73,.24,z,.32,.44,.09,'#526875');
 box(world,-3.94,.71,5.65,.09,.34,1.72,'#b78360');
 const lamp=new T.PointLight('#ffbb60',0,6,2);lamp.position.set(2.24,1.67,-2.69);world.add(lamp);
 const sun=new T.DirectionalLight('#fff0d7',2.07);sun.position.set(-4,9,8);sun.target.position.set(0,0,-1);sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);Object.assign(sun.shadow.camera,{left:-9,right:9,top:9,bottom:-8,far:40});sun.shadow.bias=-.00015;sun.shadow.normalBias=.021;world.add(sun,sun.target,new T.HemisphereLight('#e0ecff','#9b8299',1.6));
 const fill=new T.DirectionalLight('#ffe9d5',.64);fill.position.set(5,4,.6);world.add(fill);
 const actor=new T.Group();world.add(actor);
 const chest=new T.Group();actor.add(chest);
 const R=.344,S=.451,D=.219,cy=.923;
 sphere(chest,0,cy,0,R,S,D,'#238b91',true);
 const wrap=(r:number,s:number,d:number,yc:number,bias=.009)=>(x:number,y:number)=>d*Math.sqrt(Math.max(.016,1-x*x/(r*r)-(y-yc)**2/(s*s)))+bias;
 // Original vest/SVG colors still visible; back and side are actual geometry, not an image card.
 decal(chest,ts[0],.672,.873,cy,wrap(R,S,D,cy,.013));
 for(const x of [-.15,.15]){
  const curve=new T.CatmullRomCurve3([v(x,.52,-.10),v(x,.81,-.223),v(x,1.14,-.201),v(x,1.33,-.094)]);
  mesh(chest,new T.TubeGeometry(curve,20,.025,7,false),mat('#51413a'));
 }
 const head=new T.Group();chest.add(head);head.position.set(0,1.746,.006);
 const RX=.515,RY=.485,RZ=.385;
 const hg=new T.SphereGeometry(1,50,42);let cc:number[]=[];
 const skin=new T.Color('#fff3e8'),hair=new T.Color('#624436'),brown=new T.Color('#7a553c');
 for(let i=0;i<hg.attributes.position.count;i++){
  const z=hg.attributes.position.getZ(i),y=hg.attributes.position.getY(i);
  const c=skin.clone().lerp(hair,sm((.36+.20*y-z)*10)).lerp(brown,sm((y-.53)*8)*.48); if(y<-.56)c.lerp(skin,.75);
  cc.push(c.r,c.g,c.b);
 }
 hg.scale(RX,RY,RZ);hg.setAttribute('color',new T.Float32BufferAttribute(cc,3));
 const outline=mat(ink);outline.side=T.BackSide;const ho=mesh(head,hg.clone(),outline);ho.scale.setScalar(1.047);ho.castShadow=false;
 mesh(head,hg,new T.MeshLambertMaterial({vertexColors:true}));
 const face=decal(head,ts[3],.611,.495,-.027,wrap(RX,RY,RZ,0,.011));
 // Same blue-and-white cloth all around the real cap.
 const capG=new T.SphereGeometry(1,56,26);capG.scale(.515,.211,.432);
 const stripe=canvas(512,128,g=>{g.fillStyle='#395882';g.fillRect(0,0,512,128);for(let i=0;i<20;i++){g.fillStyle=i%3?'#e0edf6':'#a8c8df';g.fillRect(i*25.6+6,0,i%3?6:8,128);}});
 sphere(head,0,.378,.028,.505,.104,.436,'#344560',true);
 const hat=mesh(head,capG,new T.MeshLambertMaterial({map:stripe}),0,.485,-.047);
 const capEdge=mesh(head,capG.clone(),outline,0,.485,-.047);capEdge.scale.set(1.035,1.063,1.045);capEdge.castShadow=false;
 sphere(head,0,.329,.277,.462,.049,.310,'#2d4360',true);
 sphere(head,0,.684,-.056,.045,.018,.046,'#d6e5e8');
 for(const x of [-.49,.49])sphere(head,x,-.118,-.008,.050,.08,.057,'#eed4b4',true);
 const lm=mat(ink);
 const limbs=Array.from({length:8},()=>link(actor,.032,lm));
 const hands=[-1,1].map(()=>sphere(actor,0,0,0,.047,.047,.050,'#f1dab9',true));
 const shoe=[-1,1].map(()=>mesh(actor,new RoundedBoxGeometry(.132,.105,.255,3,.036),mat('#3d3035')));
 const travel=new T.Group();actor.add(travel);
 const caseBody=mesh(travel,new RoundedBoxGeometry(.392,.286,.135,4,.039),mat('#2967b6'),0,-.227,0);
 for(const s of [-1,1]){
  const t=mesh(travel,new T.PlaneGeometry(.495,.432),new T.MeshLambertMaterial({map:ts[2],alphaTest:.42}),0,-.161,s*.070);
  if(s<0)t.rotation.y=Math.PI; t.castShadow=false;
 }
 const arch=new T.CatmullRomCurve3([v(-.079,-.107),v(-.066,-.035),v(0,0),v(.066,-.035),v(.079,-.107)]);
 mesh(travel,new T.TubeGeometry(arch,24,.016,9,false),mat('#c96157'));
 return {world,panels,warm,lamp,actor,chest,head,face,limbs,hands,shoe,travel};
}
type Set=ReturnType<typeof make>;
function state(x:Set,f:number,c:T.PerspectiveCamera){
 const beat=plan.decisions.find(d=>d.in<=f&&f<d.out)!;
 const opened=sm((f-14)/17),find=sm((f-28)/20),move=(clamp((f-49)/77))*.95,gait=move*6*Math.PI;
 x.panels[1].position.x=2.24+1.35*opened; x.lamp.intensity=opened*19;
 x.actor.position.set(-.30+2.19*move,.0,1.96-3.2*move);
 x.actor.rotation.y=Math.PI-.56*find;
 x.chest.rotation.z=.095*find+.025*Math.sin(gait);
 x.chest.position.y=-.042*sm((f-40)/8)*(1-sm((f-49)/10))+.022*Math.cos(gait*2)*Math.min(1,move*9);
 x.head.rotation.y=-.27*sm((f-27)/11)+.16*find;
 x.head.rotation.z=.10*Math.sin(sm((f-28)/17)*Math.PI*.82);
 const index=f<25?0:f<35?Math.floor(6*sm((f-25)/10)):7+Math.floor(7*sm((f-35)/13));
 const fm=x.face.material as T.MeshLambertMaterial;const tex=(x.world.userData.t as T.Texture[])[3+index];if(fm.map!==tex)fm.map=tex;
 for(let j=0;j<2;j++){
  const s=j>0?1:-1,w=Math.sin(gait+j*Math.PI), step=move>0?Math.min(move*8,1):0;
  const roll=step*w*.315, lift=step*Math.max(0,Math.cos(gait+j*Math.PI))*.15;
  const hip=v(s*.148,.602,-.012),knee=v(s*.15,.329+lift*.4,.084+roll*.57),foot=v(s*.169,.06+lift,roll+s*.035*(1-step));
  connect(x.limbs[j*2],hip,knee);connect(x.limbs[j*2+1],knee,foot);x.shoe[j].position.copy(foot).add(v(0,0,.071));
  const shoulder=v(s*.304,1.26+x.chest.position.y,.017).applyAxisAngle(v(0,0,1),x.chest.rotation.z),
  wrist=v(s*.403,j? .675:.746,w*step*(j?.14:.20)+.068+.072*find);
  const elbow=shoulder.clone().lerp(wrist,.49).add(v(s*.019,-.01,-.074));
  connect(x.limbs[4+j*2],shoulder,elbow);connect(x.limbs[5+j*2],elbow,wrist);x.hands[j].position.copy(wrist);
  if(j){x.travel.position.copy(wrist).add(v(.008,-.010,.0));x.travel.rotation.set(step*.13*w,.09+.09*w*step,step*.11*w-.12*sm((f-41)/7)*(1-sm((f-51)/11)));}
 }
 let eye:number[],aim:number[],fov:number;
 if(beat.view==='rear'){const t=sm(f/24);eye=[1.24+t*.12,2.30,8.06-t*.27];aim=[.06,1.39,-1.17];fov=56;}
 else if(beat.view==='side'){const t=sm((f-24)/28);eye=[3.62-t*.14,2.16,-.02-t*.13];aim=[-.32,1.22,1.85];fov=44;}
 else {const t=sm((f-52)/49);eye=[1.27+t*.12,2.23,7.32-t*.79];aim=[.12+t*.64,1.33,-.83-t*.70];fov=53;}
 c.position.fromArray(eye);c.lookAt(v(...aim as [number,number,number]));c.fov=fov;c.updateProjectionMatrix();c.updateMatrixWorld();
}
function Inner({ts}:{ts:T.Texture[]}){
 const {camera,scene,gl}=useThree(),f=useCurrentFrame();const set=useMemo(()=>{const a=make(ts);a.world.userData.t=ts;return a},[ts]);
 scene.background=new T.Color('#429be4');scene.fog=new T.Fog('#86acd4',13,37);
 gl.toneMapping=T.ACESFilmicToneMapping;gl.toneMappingExposure=1.02;
 state(set,f,camera as T.PerspectiveCamera);
 return <primitive object={set.world}/>;
}
function Shot(){const [h]=useState(()=>delayRender('load library assets'));const [ts,S]=useState<T.Texture[]|null>(null);useEffect(()=>{textures().then(v=>{S(v);continueRender(h)}).catch(cancelRender)},[h]);return ts?<ThreeCanvas width={W} height={H} shadows="soft" camera={{fov:47,near:.08,far:70}} gl={{antialias:true,preserveDrawingBuffer:true}}><Inner ts={ts}/></ThreeCanvas>:null}
registerRoot(()=> <Composition id="Station" component={Shot} durationInFrames={N} fps={24} width={W} height={H}/>);
