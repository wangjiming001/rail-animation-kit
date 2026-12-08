import {minerIdentity,validateMinerBinding} from "./mine-character.mjs";
import {staticFile} from "remotion";
import {runPov} from './mine-skills/pov.mjs';
import {performanceAt} from './mine-skills/performance.mjs';
import {contour as PAN_OUTER,neckPose,headPropClearance,requireClearance} from './mine-skills/head-rig.mjs';
import * as T from 'three';
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const ease=(x:number)=>{const t=clamp(x);return t*t*(3-2*t)};
const phase=(f:number,a:number,b:number)=>ease((f-a)/(b-a));
function curve(f:number,k:number[][]){for(let i=1;i<k.length;i++){if(f<=k[i][0]){const [a,y]=k[i-1], [b,z]=k[i]; return y+(z-y)*clamp((f-a)/(b-a))}}return k.at(-1)![1];}
const PALM_X=.505,PALM_Z=.07,PALM_H=.037;
const SUPPORT_Y=curve(Math.hypot(PALM_X,PALM_Z),PAN_OUTER);
async function loadCastTextures(p:any,actor:any){
 validateMinerBinding(actor);
 const entries=[{key:'body',...actor.clothing},
  ...actor.expressions.map((x:any)=>({key:'head-'+x.index,...x})),
  ...p.surroundIds.map((_:any,i:number)=>({key:'context-'+i,file:'native-mine/context-'+i+'.svg'}))];
 return Object.fromEntries(await Promise.all(entries.map(async ({key,file,sha256}:any)=>{
  let url=staticFile(file);
  if(key.startsWith('head-')){
   const response=await fetch(url);if(!response.ok)throw Error('表情素材未加载：'+file);
   const d=new DOMParser().parseFromString(await response.text(),'image/svg+xml');
   if(!d.getElementById('expression'))throw Error('表情层缺失：'+file);
   for(const layer of ['face','headwear-or-hair'])d.getElementById(layer)?.remove();
   url='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(d));
  }
  const t=await new T.TextureLoader().loadAsync(url);
  t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;t.userData.railCharacterFile=sha256;
  return [key,t] as const;
 })));
}
async function loadBoundSurface(binding:any){
 const canvas=document.createElement('canvas');
 canvas.width=628;canvas.height=456;
 const ctx=canvas.getContext('2d')!;
 for(const part of binding.parts){
  const response=await fetch(staticFile(part.file));
  if(!response.ok)throw Error('无法读到计划的素材：'+part.id);
  const doc=new DOMParser().parseFromString(await response.text(),'image/svg+xml');
  const svg=doc.documentElement;
  if(svg.localName!=='svg')throw Error('素材不是可用的 SVG：'+part.id);
  const keep=part.layers.map((id:string)=>{
   const n=doc.getElementById(id);
   if(!n||n.parentNode!==svg)throw Error('未找到可独立使用的素材层：'+part.id+'/'+id);
   return n;
  });
  for(const n of [...svg.children])if(n.localName!=='defs'&&!keep.includes(n))n.remove();
  const uri='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(doc));
  const image=await new T.ImageLoader().loadAsync(uri);
  ctx.drawImage(image,0,0,canvas.width,canvas.height);
 }
 const texture=new T.CanvasTexture(canvas);
 texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=8;
 texture.userData.railBinding=binding;
 return texture;
}
export async function mineTextures(p:any,binding:any,actor:any){
 const [cast,panSurface]=await Promise.all([loadCastTextures(p,actor),loadBoundSurface(binding)]);
 return {...cast,panSurface};
}
export function buildMine(p:any,tx:Record<string,T.Texture>,execution:any){
 const g=new T.Group(), c=p.palette, L=p.lights, k=p.setConfig;
 const lit=(col:string)=>new T.MeshLambertMaterial({color:col});
 const ink='#2f2738';
 function mesh(parent:T.Object3D,geo:T.BufferGeometry,mat:T.Material,x=0,y=0,z=0){const o=new T.Mesh(geo,mat);o.position.set(x,y,z);parent.add(o);return o;}
 function box(x:number,y:number,z:number,w:number,h:number,d:number,col:string,parent:T.Object3D=g){return mesh(parent,new T.BoxGeometry(w,h,d),lit(col),x,y,z);}
 function flat(parent:T.Object3D,name:string,x:number,y:number,z:number,w:number,h:number,bump=0){
  const ga=new T.PlaneGeometry(w,h,25,24),a=ga.attributes.position;
  if(bump)for(let i=0;i<a.count;i++){const xx=a.getX(i),yy=a.getY(i);a.setZ(i,bump*(1-(xx/(w/2))**2)*(1-.25*(yy/(h/2))**2));}ga.computeVertexNormals();
  return mesh(parent,ga,new T.MeshLambertMaterial({map:tx[name],transparent:false,alphaTest:.32,side:T.DoubleSide}),x,y,z);
 }
 function disk(x:number,y:number,z:number,r:number,col:string,opacity:number,sz=.55){
  const ca=document.createElement('canvas');ca.width=128;ca.height=128;const d=ca.getContext('2d')!,a=d.createRadialGradient(64,64,6,64,64,64);a.addColorStop(0,col);a.addColorStop(1,'transparent');d.fillStyle=a;d.fillRect(0,0,128,128);
  const o=mesh(g,new T.PlaneGeometry(r,r*sz),new T.MeshBasicMaterial({map:new T.CanvasTexture(ca),opacity,transparent:true,depthWrite:false}),x,y,z);o.rotation.x=-Math.PI/2;return o;
 }
 const wz=k.wallZ, mine=k.type==='mine';
 let contact:T.Mesh;
 let liveFloor:T.Mesh|undefined, receiverShell:T.Mesh|undefined;
 const environment:T.Mesh[]=[];
 let practical:T.SpotLight|T.PointLight|undefined;
 if(mine){
  const floor=box(0,-.09,0,13,.17,16,execution.color.floor);liveFloor=floor;
  const grit=document.createElement('canvas');grit.width=grit.height=256;
  const ctx=grit.getContext('2d')!;
  let seed=239;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  ctx.fillStyle='#b9a28b';ctx.fillRect(0,0,256,256);
  for(let i=0;i<23000;i++){const q=rand();ctx.fillStyle=q>.61?'#9d8067':q>.25?'#c1af97':'#dfc7aa';ctx.globalAlpha=.52;ctx.fillRect(rand()*256,rand()*256,1+rand()*2,1+rand()*2);}
  const gritMap=new T.CanvasTexture(grit);gritMap.colorSpace=T.SRGBColorSpace;
  gritMap.wrapS=gritMap.wrapT=T.RepeatWrapping;gritMap.repeat.set(13,16);gritMap.anisotropy=8;
  (floor.material as T.MeshLambertMaterial).color.set(execution.color.floor);(floor.material as T.MeshLambertMaterial).map=gritMap;
  floor.receiveShadow=true;
  box(0,2.25,wz,11,4.5,.25,'#221824');
  for(let i=0;i<10;i++){
   const x=i*.94-4.8,h=3.70+.36*Math.sin(i*1.03);
   if(i!==7&&(!k.storyDepth||i<2||i>5)){
    const rock=mesh(g,new T.DodecahedronGeometry(1,0),lit(i%3===0?c.side:c.wall),x,h/2-.12,wz+(k.storyDepth?-.36:.15));
    rock.scale.set(1.33,h/2+.96,.77);rock.rotation.set(.11,i*.43,.12*Math.sin(i));
   }
  }
  for(const [x,z] of [[-2.25,-2.75],[2.35,-2.75],[-2.86,-.93],[2.91,-.93]]){
   box(x,1.73,z,.23,3.46,.36,c.wood);box(x-.06,1.73,z+.188,.038,3.44,.025,c.support);
  }
  box(0,3.44,-2.78,5.25,.29,.38,c.support);
  box(0,3.47,-.97,6.05,.29,.39,c.wood);
  for(let i=0;i<9;i++)box(-3.64, .22+i*.32,-2.02,.25,.30,2.85,i%2?c.wood:c.support);
  for(let i=0;i<60;i++){
   const u=((i*37)%67)/67, vv=((i*23)%59)/59;
   const stone=mesh(g,new T.IcosahedronGeometry(.06+.074*u,0),lit(i%3===0?c.support:c.cream),-3.8+7.6*u,.004,-2.45+5.6*vv);
   stone.scale.set(1,.23,1.46);stone.rotation.y=i*.4;
  }
  environment.push(flat(g,'context-0',...execution.environment.cratePosition,1.02,1.10));
  environment.push(flat(g,'context-1',...execution.environment.paperPosition,.26,.43));
  environment.forEach((mesh,i)=>{mesh.userData.railEnvironment=execution.environment.ids[i];});
  const z=k.receiverZ;
  const barrel=(pts:number[][],mat:T.Material)=>mesh(g,new T.LatheGeometry(pts.map(([r,y])=>new T.Vector2(r,y)),64),mat,0,0,z);
  receiverShell=barrel([[.49,.02],[.59,.23],[.625,.69],[.595,1.108],[.545,1.108],[.546,.74],[.51,.15],[0,.15]],new T.MeshLambertMaterial({color:k.receiverColors[1],side:T.DoubleSide}));
  for(let i=0;i<18;i++){
   const a=i*Math.PI/9;
   const stave=box(.606*Math.cos(a),.56,z+.606*Math.sin(a),.032,.96,.20,i%3===0?c.wood:k.receiverColors[i%k.receiverColors.length]);
   stave.rotation.y=-a;stave.rotation.z=.025;
  }
  for(const [r,y] of [[.579,.22],[.628,.72],[.592,1.102]]){
   const ring=mesh(g,new T.TorusGeometry(r,.030,9,56),lit(y>1?c.wood:'#3a3230'),0,y,z);ring.rotation.x=Math.PI/2;
  }
  // Low crate stack in the downstage depth band; shared geometry, never inserted by a cut.
  for(let i=0;i<2;i++){
   const y=.16+i*.30,zStack=2.76;
   box(1.10+i*.066,y,zStack,.61-.08*i,.295,.41,'#97724a');
   for(const x of [.83,1.36])box(x,y,zStack-.213,.050,.296,.032,'#765638');
   for(const t of [-.072,.064])box(1.10,y+t,zStack-.211,.60,.009,.026,'#6e543b');
  }
  const water=mesh(g,new T.CircleGeometry(.522,64),new T.MeshPhongMaterial({color:'#345f83',shininess:84}),0,.88,z);
  water.rotation.x=-Math.PI/2;
  const lxGround=1.02,lzGround=1.11;
  const lampFoot=mesh(g,new T.CylinderGeometry(.125,.155,.055,16),lit('#55402b'),lxGround,.042,lzGround);lampFoot.castShadow=true;
  mesh(g,new T.CylinderGeometry(.10,.10,.18,24),new T.MeshBasicMaterial({color:'#fff0b7'}),lxGround,.174,lzGround);
  mesh(g,new T.CylinderGeometry(.055,.133,.075,18),lit('#66543b'),lxGround,.305,lzGround);
  for(const [dx,dz] of [[-.10,0],[.10,0],[0,-.1]])box(lxGround+dx,.167,lzGround+dz,.024,.23,.025,'#453829');
  disk(0,.008,z,.0+2.0,'#1e1421',.48,.91);
  contact=disk(0,1.112,z,.51,'#2a1f26',.40,.8);
  const [lx,ly,lz]=L.lampPos;
  box(lx,ly+.33,lz,.054,.64,.057,c.support);
  mesh(g,new T.CylinderGeometry(.10,.19,.12,16),lit('#48342a'),lx,ly+.055,lz);
  mesh(g,new T.CylinderGeometry(.10,.115,.032,18),new T.MeshBasicMaterial({color:L.lamp}),lx,ly-.011,lz);
 }else{

 box(0,-.09,0,13,.17,16,c.floor); box(0,2.25,wz,12,4.5,.18,c.wall);
 box(-4.25,2.18,-1.65,.18,4.35,5.6,c.side);
 box(0,.17,wz+.1,11,.32,.12,c.trim);
 for(let i=-7;i<=7;i++)box(i*.60,-.001,0,.017,.008,15,c.support);
 for(let i=-4;i<=7;i++)box(0,.0001,i*.94,9,.004,.016,c.support);
 // Fixed window and trim occupy the back plane; the rear shelves are set forward of it.
 const wx=k.windowX,winy=2.84, wzf=wz+.115;
 box(wx,winy,wzf,2.11,1.79,.15,c.trim);
 mesh(g,new T.BoxGeometry(1.93,1.58,.03),new T.MeshBasicMaterial({color:c.sky}),wx,winy,wzf+.105);
 mesh(g,new T.BoxGeometry(1.93,.29,.035),new T.MeshBasicMaterial({color:c.pane}),wx,winy-.56,wzf+.12);
 for(const z of [-.51,0,.51])box(wx,winy+z,wzf+.146,1.96,.043,.045,c.cream);
 box(wx,winy,wzf+.147,.068,1.63,.05,c.cream);box(wx,winy-.87,wzf+.16,2.27,.12,.35,c.wood);
 box(0,4.38,wz+.32,10,.26,.43,c.support);
 const sx=k.shelfX;
 box(sx,.57,wz+.50,1.92,1.12,.77,c.cabinet);
 for(const d of [-.5,.5])box(sx+d,.59,wz+.907,.88,.85,.045,c.shelf);
 for(const y of [.51,.76])box(sx,y,wz+.945,1.70,.035,.05,c.support);
 for(const y of [1.39,2.23]){box(sx,y,wz+.40,1.93,.100,.61,c.wood);for(const d of [-.66,.66])box(sx+d,y-.13,wz+.31,.09,.23,.34,c.support);}
 const bgz=wz+.67;
 if(k.type==='workbench'){
  flat(g,'context-0',sx+.54,2.66,bgz+.07,.48,.62);
  flat(g,'context-1',sx-.54,.59,wz+1.16,.62,1.08);
  flat(g,'context-2',sx-.44,1.73,bgz,.40,.57);
 }else{
  flat(g,'context-0',sx+.50,3.13,bgz,.61,.74);
  flat(g,'context-1',sx+.39,1.73,bgz,.40,.57);
 }
 for(let i=0;i<4;i++)box(sx-.73+i*.19,2.42+i%2*.066,wz+.44,.15,.26+i%2*.13,.18,i%2?c.accent:c.cabinet);
 box(sx-.06,1.61,wz+.51,.38,.35,.23,c.cream);
 // Separate near stool, midground bench and far window, without a global blur layer.
 const fx=k.foregroundX;
 box(fx,.58,2.13,.85,.11,.62,c.cabinet);
 for(const dx of [-.29,.29])for(const dz of [-.20,.20])box(fx+dx,.26,2.13+dz,.09,.54,.09,c.support);
 const tw=k.tableSize[0],td=k.tableSize[1];
 box(0,1.03,.54,tw,.16,td,c.wood);
 box(0,.89,.54+td/2-.08,tw-.13,.21,.12,c.support);
 box(.02,.88,.54-td/2+.10,tw-.13,.11,.12,c.support);
 for(const dx of [-tw/2+.19,tw/2-.19])for(const dz of [-td/2+.12,td/2-.12])box(dx,.46,.54+dz,.19,.94,.19,c.support);
 box(-1.22,1.137,.44,.47,.05,.38,c.accent);
 box(1.18,1.17,.28,.53,.11,.37,c.cabinet);
 box(1.17,1.24,.28,.44,.045,.33,c.cream);
 disk(0,.009,.23,3.8,'#211e37',.35,.87);contact=disk(0,1.114,.59,1.60,'#332139',.54,.54);
 }
 if(mine && k.wallLantern){
  const {position,wallZ}=k.wallLantern;
  const [x,y,z]=position, woods=['#95603b','#ab7046','#8b5736','#9c6744'];
  for(let i=0;i<12;i++){
   const h=.16+i*.256;
   box(-.79,h,wallZ,2.78,.241,.115,woods[i%4]);
   box(-.79,h-.104,wallZ+.065,2.77,.010,.012,'#6c412b');
   for(let j=0;j<3;j++){
    const f=((i*31+j*19)%61)/61;
    box(-1.96+f*2.11,h-.068+.046*j,wallZ+.065,.17+.28*f,.009,.009,woods[(i+j+3)%4]);
   }
  }
  box(.59,1.58,wallZ+.086,.20,3.16,.24,'#6b4834');
  box(-.79,.10,wallZ+.11,2.84,.13,.21,'#6b4330');
  if(k.storyDepth){
   // The right opening recedes behind successive uprights; the left remains a continuous wall.
   for(const [x,z,h] of [[1.44,-2.61,3.02],[1.72,-3.23,2.78],[1.95,-3.84,2.56]]){
    box(x,h/2,z,.145,h,.20,c.wood);
    box(x+.74,h,z,1.63,.18,.24,c.support);
   }
   for(const dx of [1.41,1.83])box(dx,.007,-2.75,.045,.022,2.53,'#5e4a41');
   for(let n=0;n<8;n++)box(1.62,.002,-1.68-n*.30,.59,.018,.076,c.wood);
  }

  box(x-.17,1.55,z-.36,.15,3.10,.17,c.wood);
  box(x-.071,y+.123,z-.182,.15,.04,.41,'#3e302b');
  mesh(g,new T.CylinderGeometry(.059,.081,.169,10),new T.MeshBasicMaterial({color:'#ffe5ab'}),x,y,z);
  for(const dy of [-.095,.095])mesh(g,new T.CylinderGeometry(.083,.083,.032,12),lit('#49352c'),x,y+dy,z);
  for(const dx of [-.066,.066])box(x+dx,y,z+.019,.014,.19,.016,'#4a362d');
  if(L.wallLantern){
   const b=L.wallLantern, lamp=new T.SpotLight(b.color,b.intensity,6,b.angle,.17,2);
   lamp.position.fromArray(position);lamp.target.position.fromArray(b.target);
   lamp.castShadow=true;lamp.shadow.mapSize.set(1536,1536);lamp.shadow.bias=-.00014;
   lamp.shadow.normalBias=.009;lamp.shadow.camera.near=.14;lamp.shadow.camera.far=7;
   g.traverse(o=>{if(o instanceof T.Mesh && o.material instanceof T.MeshLambertMaterial){
    o.receiveShadow=true;o.castShadow=o.position.y>.12&&o.position.distanceTo(lamp.position)>.25;
   }});
   g.add(lamp,lamp.target);
  }
 }
 const actor=new T.Group();actor.position.set(0,0,-.57);g.add(actor);
 const fit=k.characterFit;
 if(fit){actor.position.fromArray(execution.space.actorOrigin);actor.rotation.y=fit.yaw;actor.scale.setScalar(fit.scale);}
 actor.updateMatrixWorld(true);
 const pivot=new T.Group(), pose=new T.Group();
 pivot.position.y=.60;pose.position.y=-.60;actor.add(pivot);pivot.add(pose);pivot.rotation.z=fit?.lean??0;
 const head=new T.Group();pose.add(head);
 let headMat:T.MeshLambertMaterial;
 let cranial:T.Mesh|undefined, jacket:T.Mesh|undefined, neck:T.Mesh|undefined;
 let capPart:T.Object3D|undefined;const glassRims:T.Mesh[]=[];
 const miner=fit?.solid==='miner-sifting.v1';
 if(fit?.solid==='top-hat.v1'||miner){
  // Draw only the expression on a closed, shaded head. No face or hat card remains.
  function round(parent:T.Group,x:number,y:number,z:number,rx:number,ry:number,rz:number,base:string,texture?:T.Texture){
   const geo=new T.SphereGeometry(1,56,36);
   geo.scale(rx,ry,rz);
   const xyz=geo.attributes.position, uv=geo.attributes.uv;
   if (miner&&parent===head&&texture){
    for(let i=0;i<xyz.count;i++){
     const h=xyz.getY(i)/ry;
     if(h<0)xyz.setX(i,xyz.getX(i)*(1+.23*h));
    }
    geo.computeVertexNormals();
   }
   for(let i=0;i<uv.count;i++)uv.setXY(i,.5+(x+xyz.getX(i))/1.71,.5+(y+xyz.getY(i)-1.437)/2.88);
   uv.needsUpdate=true;
   const mat=new T.MeshLambertMaterial({color:base,map:texture??null});
   if(texture)mat.onBeforeCompile=q=>{
    q.vertexShader='varying float frontOfForm;\n'+q.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfrontOfForm = normal.z;');
    q.fragmentShader='varying float frontOfForm;\n'+q.fragmentShader.replace('#include <map_fragment>',`
      vec4 painted=texture2D(map,vMapUv);
      diffuseColor.rgb=mix(diffuseColor.rgb,painted.rgb,painted.a*smoothstep(.05,.34,frontOfForm));
    `);
   };
   return mesh(parent,geo,mat,x,y,z);
  }
  jacket=round(pose,0,1.13,-.04,miner?.382:.438,miner?.459:.528,.235,miner?'#704261':'#80313A',tx.body);
  neck=mesh(pose,new T.CylinderGeometry(.139,.156,.265,20),lit('#F5EEE6'),0,1.56,-.04);
  cranial=round(head,0,2.021,-.026,.491,.467,.301,miner?minerIdentity.head.skin:'#F5EEE6',tx['head-0']);
  headMat=cranial.material as T.MeshLambertMaterial;
  if(miner){headMat.emissive.set('#d9dcf7');headMat.emissiveIntensity=.18;}
  for(const side of [-1,1])round(head,.463*side,1.994,-.054,.066,.108,.081,'#EEE4D7');
  const hmat=new T.MeshLambertMaterial({color:'#D9D0BF'}), hatInk=lit('#31282a');
  function hat(y:number,w:number,d:number,h:number,mat:T.Material){
   const o=mesh(head,new T.CylinderGeometry(.96,1,h,50),mat,0,y,-.059);o.scale.set(w,1,d);return o;
  }
  if(miner){
   const {hat:style,glasses}=minerIdentity;
   const cap=round(head,-.030,2.333,-.080,.467,.201,.301,style.crown);
   cap.rotation.z=.145;capPart=cap;
   const brim=hat(2.253,.568,.356,.044,lit(style.brim));brim.rotation.z=.125;
   const shell=mesh(head,new T.CylinderGeometry(.079,.079,.047,30),lit('#80767c'),.356,2.29,.157);
   shell.rotation.x=Math.PI/2;shell.rotation.y=.25;
   const badge=mesh(head,new T.CylinderGeometry(.060,.060,.013,24),lit(style.badge),.356,2.29,.183);
   badge.rotation.copy(shell.rotation);
   const wire=lit(glasses.frame);
   for(const side of [-1,1]){
    const ring=mesh(head,new T.TorusGeometry(glasses.radius,glasses.tube,10,44),wire,side*glasses.eyeX,glasses.y,glasses.z);
    ring.scale.set(1,.92,1);
    ring.rotation.y=side*.11;glassRims.push(ring);
   }
   const bridge=new T.CatmullRomCurve3([v(-.074,glasses.y+.020,glasses.z),v(0,glasses.y+.056,glasses.z+.006),v(.074,glasses.y+.020,glasses.z)]);
   mesh(head,new T.TubeGeometry(bridge,10,.012,8,false),wire);
   head.userData.railCharacterRig=minerIdentity.rig;
  }else{
   hat(2.553,.374,.276,.432,hmat);
   hat(2.373,.377,.281,.090,hatInk);
   hat(2.290,.665,.351,.072,hmat);
   hat(2.248,.640,.340,.047,hatInk);
  }
  for(const side of [-1,1]){
   const pts=[v(.155*side,.61,-.02),v(.167*side,.37,.011),v(.209*side,.174,.038),v(.263*side,.176,.106)];
   mesh(actor,new T.TubeGeometry(new T.CatmullRomCurve3(pts),12,.020,8,false),hatInk);
  }
 }else{
  flat(actor,'body',0,1.437,0,1.71,2.88);
  const headMesh=flat(head,'head-0',0,1.437,.042,1.71,2.88,.12);
  if(fit)headMesh.scale.y=fit.headHeight;
  headMat=headMesh.material as T.MeshLambertMaterial;
 }
 // Existing SVG artwork mapped onto a shallow, open 3D bowl, not a vertical card.
 const prop=new T.Group();g.add(prop);
 const shape=p.handledProp; const dish=shape?.style==='white-saucer';
 if(shape)prop.scale.fromArray(shape.scale);
 const lathe=(profile:number[][],mat:T.Material)=>mesh(prop,new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),64),mat);
 const surface=[ [0,-.110],[.18,-.110],[.33,-.095],[.43,-.064],[.50,-.026],[.55,.016] ];
 lathe(PAN_OUTER,new T.MeshLambertMaterial({color:dish?'#c8bec0':'#293347',side:T.DoubleSide}));
 const bowl=new T.LatheGeometry(surface.map(([r,h])=>new T.Vector2(r,h)),64);
 const uv=bowl.attributes.uv, pos=bowl.attributes.position;
 for(let i=0;i<uv.count;i++)uv.setXY(i,(156+145*pos.getX(i)/.55)/314,1-(96+85*pos.getZ(i)/.55)/228);
 uv.needsUpdate=true;
 const surfaceTex=tx.panSurface;
 if(!surfaceTex?.userData.railBinding)throw Error('盘底必须使用技能选中的素材，不允许用临时材质');
 const bowlMat=new T.MeshPhongMaterial({map:surfaceTex,color:'#e1e6f1',specular:'#293243',shininess:22,side:T.DoubleSide});
 const bowlSurface=mesh(prop,bowl,bowlMat);

 const rim=mesh(prop,new T.TorusGeometry(.554,.017,12,80),lit(execution.prop.rimColor),0,.015,0);rim.rotation.x=Math.PI/2;
 const grains=Array.from({length:dish?0:39},(_,i)=>mesh(prop,new T.IcosahedronGeometry(.006+(i%4)*.003,0),lit(['#675b54','#303848','#a79770','#292436'][i%4]),0,0,0));
 const nugget=mesh(prop,new T.DodecahedronGeometry(.034,0),new T.MeshPhongMaterial({color:dish?'#17345b':'#FFC63D',shininess:dish?74:45,emissive:dish?'#0e1932':'#B5660C',emissiveIntensity:dish?.08:.34}));nugget.scale.set(1.12,.75,.92);
 const arms=[-1,1].map(()=>mesh(g,new T.BufferGeometry(),lit(ink)));
 const hands=[-1,1].map((side)=>{
  const palm=new T.Group();g.add(palm);
  const main=mesh(palm,new T.SphereGeometry(1,16,11),lit('#E7C9B2'));main.scale.set(.115,.037,.102);
  for(let i=0;i<3;i++){const digit=mesh(palm,new T.SphereGeometry(1,12,8),lit('#E7C9B2'),side*(.082+i*.013),.012,.056-i*.038);digit.scale.set(.039,.036,.021);}
  const thumb=mesh(palm,new T.SphereGeometry(1,12,8),lit('#EDD0B9'),-side*.045,.019,-.086);thumb.scale.set(.038,.034,.047);
  return palm;
 });
 if(mine){
  const lamp=new T.SpotLight(L.lamp,L.lampIntensity,7,L.angle,.23,2);practical=lamp;
  lamp.position.fromArray(L.lampPos);lamp.target.position.fromArray(L.lampTarget);
  g.add(lamp,lamp.target);
 } else {
  const lamp=new T.PointLight(L.lamp,L.lampIntensity,6,2);practical=lamp;lamp.position.fromArray(L.lampPos);g.add(lamp);
 }
 const key=new T.DirectionalLight(L.key,execution.lighting.keyIntensity);key.position.set(2.3,4.8,4.6);g.add(key);
 key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=-4;key.shadow.camera.right=4;key.shadow.camera.top=4;key.shadow.camera.bottom=-4;key.shadow.normalBias=.016;key.shadow.bias=-.00014;
 const window=new T.DirectionalLight(L.window,L.windowIntensity);window.position.fromArray(L.windowPos);g.add(window);
 g.add(new T.HemisphereLight(L.sky,L.ground,L.ambient));
 const glow=mine?null:disk(1.21,1.115,.33,2.05,'#FFBE6E',L.shade?.28:0,.69);
 const inspect=new T.Group();g.add(inspect);
 const gold=new T.MeshPhongMaterial({color:'#b99a50',shininess:48});
 mesh(inspect,new T.TorusGeometry(.108,.013,10,40),gold,-.043,.157,0);
 const handle=mesh(inspect,new T.CylinderGeometry(.021,.025,.118,12),lit('#634734'),-.020,.041,0);
 handle.rotation.z=.19;
 return {g,actor,pivot,pose,head,headMat,cranial,jacket,neck,prop,grains,nugget,arms,hands,contact,glow,tx,inspect,bowlSurface,capPart,glassRims,liveFloor,receiverShell,environment,practical,key,rim};
}
export function poseMine(w:ReturnType<typeof buildMine>,f:number,p:any,cam:T.PerspectiveCamera,outputFrame:number,execution:any){
 const u=execution.continuity;
 const e=p.eventFrames, grab=phase(f,e.reach,e.held), body=performanceAt(p.performance,f);
 if(body){w.pivot.position.x=body.weight;w.pivot.rotation.z=body.lean;w.actor.updateMatrixWorld(true);}
 const up=phase(f,e.held,e.rock+4), steady=phase(f,e.settle,e.settle+15);
 const start=e.rock,end=Math.max(start+13,e.settle-5), progress=clamp((f-start)/(end-start));
 const loop=progress<1?(progress*2)%1:1, source=867+30*loop;
 const damp=phase(f,start,start+7)*(1-phase(f,end-8,end+4));
 const px=body?body.slide:(curve(source,p.curves.px)-186)*.009*damp;
 const py=body?0:(383-curve(source,p.curves.py))*.006*damp;
 const tt=body?body.roll/.57:curve(source,p.curves.theta)*Math.PI/180*damp;
 const restPan=phase(f,u.restIn,u.restOut);
 w.prop.position.set(px,body?1.252+.142*(w.prop.scale.y-1)+.206*body.lift:1.252+.206*up-.048*steady+py,.67-.40*(body?body.lift:up));
 if(restPan)w.prop.position.lerp(v(0,1.092,p.setConfig.receiverZ),restPan);
 w.prop.rotation.set(.042*up*(1-restPan),.02*up,tt*.57*(1-restPan)); w.prop.updateMatrixWorld(true);
 w.contact.position.x=px;w.contact.position.z=w.prop.position.z; (w.contact.material as T.MeshBasicMaterial).opacity=.56-.36*up;
 const expected=[-1,1].map(i=>v(i*PALM_X,SUPPORT_Y-PALM_H/w.prop.scale.y,PALM_Z)).map(s=>w.prop.localToWorld(s));
 const support=[-1,1].map(i=>v(i*PALM_X,SUPPORT_Y,PALM_Z)).map(s=>w.prop.localToWorld(s));
 const release=phase(f,u.restOut,u.releaseOut),inspectLift=phase(f,u.releaseOut,u.inspectOut);
 const toolBase=v(.57,1.11,.61);
 const pick=toolBase.clone().lerp(v(.26,1.54,.37),inspectLift);
 w.inspect.position.copy(pick);w.inspect.rotation.set(-.35*inspectLift,-.26,.28);
 for(let i=0;i<2;i++){
  const side=i===0?-1:1, sh=v(.355*side,1.56,-.49), rest=v(.59*side,1.22,-.09);
  if(p.setConfig.characterFit){w.pose.localToWorld(sh.add(v(0,0,.57)));w.pose.localToWorld(rest.add(v(0,0,.57)));}
  const hand=rest.lerp(expected[i],grab);
  if(i===1&&release)hand.lerp(pick,release);
  const elbow=sh.clone().lerp(hand,.43).add(v(.23*side,-.16,-.025));
  const wrist=hand.clone().add(v(.055*side,-.019,-.108));
  w.arms[i].geometry.dispose();w.arms[i].geometry=new T.TubeGeometry(new T.CatmullRomCurve3([sh,elbow,wrist]),12,.024,8,false);
  w.hands[i].position.copy(hand);w.hands[i].quaternion.identity().slerp(w.prop.quaternion,grab);w.hands[i].updateMatrixWorld(true);
 }
 const reveal=phase(f,e.reveal,e.reveal+6);w.nugget.visible=f>=e.reveal;w.nugget.position.set(.172+.025*reveal+.023*damp*Math.sin(loop*6.283),-.085+.010*Math.sin(reveal*3),.069+.019*damp*Math.cos(loop*6.283));w.nugget.scale.setScalar(.48+.44*reveal);
 if(p.handledProp){
  w.nugget.visible=true;
  const toRim=phase(f,e.rock,e.reveal);
  w.nugget.position.set(-.19+.29*toRim+.085*reveal,-.076,.10-.10*toRim);
  w.nugget.scale.setScalar(.78);
 }
 const grip=grab>=1&&release===0;
 w.nugget.rotation.set(.23,.33,.36*reveal);
 w.grains.forEach((g,i)=>{const a=i*2.399,rr=(.10+.22*(i%8)/8);
  g.position.set(.035*Math.sin(loop*6.283)*damp+rr*Math.cos(a)*(1-.58*reveal)-.090*reveal,-.090+Math.sin(i+loop*8)*.004*damp,rr*Math.sin(a)*(1-.54*reveal)+.075*reveal);});
 const focused=phase(f,e.reach,e.held+10),feel=phase(f,e.reveal+6,e.look+8);
 const idx=Math.min(12,Math.round(body?body.expression:6*focused+6*feel));if(w.headMat.map!==w.tx['head-'+idx])w.headMat.map=w.tx['head-'+idx];
 if(body){neckPose(w.head,body.pitch,body.yaw,body.expression);}
 else{w.head.position.set(.016*Math.sin(loop*6.283)*damp,-.045*focused-.056*feel,.042*feel);w.head.rotation.y=-.065*focused+.135*feel;}
 const d=p.decisions.find((d:any)=>d.in<=f&&f<d.out);
 const pov=d.view==='hands';w.actor.visible=!pov;
 let povTrace=null;
 if(pov){povTrace=runPov(cam,w,p,f);}
 else{const preset=d.view==='hands'&&p.setConfig.type!=='mine'?{p:[.68,3.25,4.22],t:[0,1.56,.17],fov:27}:p.cameras[d.view];
 const push=phase(f,d.in,d.out-1); cam.position.fromArray(preset.p);const target=v().fromArray(preset.t);
 const move=p.cameraPush&&d.view==='hands'?phase(f,p.cameraPush.in,p.cameraPush.out):0;
 if(move){cam.position.lerp(v().fromArray(p.cameraPush.position),move);target.lerp(v().fromArray(p.cameraPush.target),move);}
 if(!p.cameraPush)cam.position.z-=.14*push;
 cam.lookAt(target);const fov=d.view==="setup"?execution.story.setupFov:preset.fov;
 cam.fov=fov+((p.cameraPush?.fov??fov)-fov)*move;cam.updateProjectionMatrix();}
 if(['top-hat.v1','miner-sifting.v1'].includes(p.setConfig.characterFit?.solid)){
  const depth=(m:T.Mesh|undefined)=>{if(!m)return 0;m.geometry.computeBoundingBox();return m.geometry.boundingBox!.getSize(v()).z;};
  const headDepth=depth(w.cranial), bodyDepth=depth(w.jacket);
  if(headDepth<.40||bodyDepth<.30||!w.neck)throw Error('角色厚度未达到本次试片要求，禁止用贴片代替');
  w.neck.geometry.computeBoundingBox();
  const headBottom=body?1.554+w.head.position.y-Math.sin(body.pitch)*.01: w.head.position.y+w.cranial!.position.y+w.cranial!.geometry.boundingBox!.min.y, neckTop=w.neck.position.y+w.neck.geometry.boundingBox!.max.y;
  const neckOverlap=neckTop-headBottom;
  if(!body&&neckOverlap<.03)throw Error('头颈未连接');
  const headPropGap=body?headPropClearance(w.head,w.prop):null;
  if(body)requireClearance(headPropGap!,f);
  console.log('ROLE_VOLUME '+JSON.stringify({f,headDepth,bodyDepth,neckOverlap,headPropGap}));
 }
 if(pov||f===0||p.decisions.some((d:any)=>Math.abs(d.in-f)<=1)||[e.held-1,e.held,e.reveal-1,e.reveal,e.look,p.appliedShotSkill?.pushOut].includes(f))
 console.log('RAIL_FULL '+JSON.stringify({f,view:d.view,actor:p.actorId,prop:p.propId,action:p.actionId,set:p.set,palette:p.paletteId,lighting:p.lightingId,expression:idx,grip,supportGap:w.hands.map((h,i)=>h.localToWorld(v(0,PALM_H,0)).distanceTo(support[i])),palmBelow:w.hands.map((h,i)=>support[i].y-h.position.y),tiltDeg:Math.acos(v(0,1,0).applyQuaternion(w.prop.quaternion).y)*180/Math.PI,revealed:p.handledProp?w.nugget.position.x>=.09999:w.nugget.visible,pan:w.prop.position.toArray(),performance:body,pov:povTrace}));
 const headClearance=headPropClearance(w.head,w.prop);
 const usedMap=(w.bowlSurface.material as T.MeshPhongMaterial).map;
 const visible=w.bowlSurface.visible&&w.prop.visible&&w.g.visible;
 const panUses=visible&&usedMap===w.tx.panSurface ? {panSurface:usedMap.userData.railBinding} : {};
 const handCount=w.hands.filter(x=>x.visible&&x.parent?.visible).length;
 const rig=w.head.userData.railCharacterRig;
 const costume=(w.jacket?.material as T.MeshLambertMaterial | undefined)?.map;
 const actualCharacter=w.actor.visible?{
    id:p.actorId,rig,visibility:'full',
    clothing:w.jacket?.visible&&costume===w.tx.body?costume?.userData.railCharacterFile:null,
    expression:w.cranial?.visible?w.headMat.map?.userData.railCharacterFile:null,
    head:w.head.visible&&!!w.cranial?.visible,
    hat:!!w.capPart?.visible,
    glasses:w.glassRims.filter(x=>x.visible&&x.parent===w.head).length,hands:handCount,
 }:{id:p.actorId,rig,visibility:'hands-only',head:w.actor.visible,hands:handCount};
 const assetUse={...panUses,character:actualCharacter};
 const matColor=(m:T.Mesh|undefined)=>m?'#'+(m.material as T.MeshLambertMaterial).color.getHexString():null;
 const supports=w.receiverShell, bounds=supports?new T.Box3().setFromObject(supports):null;
 const executed={
  story:{camera:cam.position.toArray(),fov:cam.fov},
  prop:{rimColor:matColor(w.rim),rimVisible:w.rim.visible&&w.prop.visible},
  space:{actorOrigin:w.actor.position.toArray(),receiverDepth:bounds?bounds.max.z-bounds.min.z:0,receiverAttached:supports?.parent===w.g},
  environment:w.environment.map((m,i)=>({id:m.userData.railEnvironment,world:m.getWorldPosition(v()).toArray(),active:m.visible&&m.parent===w.g&&(m.material as T.MeshLambertMaterial).map===w.tx['context-'+i]})),
  lighting:{key:w.key.intensity,lamp:w.practical?.intensity,keyAttached:w.key.parent===w.g},
  color:{floor:matColor(w.liveFloor)},
  continuity:{restSupported:!!supports&&w.prop.position.y<=1.0920001&&Math.abs(w.prop.position.z-supports.position.z)<.0001},
 };


 console.log('RAIL_NATIVE '+JSON.stringify({frame:outputFrame,group:'mine-sift',assetUse,executed,view:d.view,sourceFrame:f,lead:povTrace,grip,restPan,inspection:inspectLift,handGaps:w.hands.map((h,i)=>h.localToWorld(v(0,PALM_H,0)).distanceTo(support[i])),headClearance,pan:w.prop.position.toArray(),expression:idx,particle:w.nugget.visible,applied:{story:p.appliedShotSkill.id,prop:p.propId,space:p.set,environment:p.surroundIds,lighting:p.lightingId,color:p.paletteId,continuity:p.actionId}}));
 return povTrace?v().fromArray(povTrace.target):v().fromArray(p.cameras[d.view].t);

}