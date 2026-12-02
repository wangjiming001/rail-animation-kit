import * as T from 'three';
import {BloomEffect,BlendFunction,EffectComposer,EffectPass,RenderPass,ToneMappingEffect,ToneMappingMode} from 'postprocessing';
import {Pen,bodyFront,type Outfit,type FrontOpts} from './rail-kit/toon';
import {ctex} from './rail-kit/paint';
import {TONE,CHAR,twoTone} from './rail-kit/shade';
import {CARD_K,cardShade} from './rail-kit/cardshade';
import {InkPass,NOINK,noInkFallback} from './rail-kit/ink';
import {LensBlur} from './rail-kit/lensblur';
import {GradeEffect,GRADES} from './rail-kit/grade';
import {cabinFaces} from './cabin-faces';

const w=408,h=726;
const renderer=new T.WebGLRenderer({preserveDrawingBuffer:true});
renderer.setSize(w,h);
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFShadowMap;
document.body.append(renderer.domElement);
const scene=new T.Scene();
const camera=new T.PerspectiveCamera(43,w/h,.028,50);
const cabin=new T.Group();
const outside=new T.Group();
scene.add(cabin,outside);
TONE.uLitCol.value.set(1.61,1.50,1.42);
TONE.uShadeCol.value.set(.40,.49,.71);
TONE.uShadeLift.value.set(.013,.018,.036);
TONE.uSat.value=1.10;
CHAR.uCharTint.value.set(1.02,1.0,.98);
CHAR.uSideTint.value.set(.93,.94,1.04);
const key=new T.DirectionalLight('#ffe4c1',3.5);
key.position.set(-3.8,4.8,3.05);
key.target.position.set(0,1.0,-.24);
key.castShadow=true;
key.shadow.mapSize.set(1536,1536);
Object.assign(key.shadow.camera,{near:.2,far:18,top:3.5,bottom:-3.5,left:-3.5,right:3.5});
key.shadow.normalBias=.018;
key.shadow.bias=-.00025;
const ambient=new T.HemisphereLight('#b6d6fa','#72677c',1.12);
scene.add(key,key.target,ambient);
const blueLight=new T.DirectionalLight('#74ddff',1.29);
blueLight.position.set(3.5,2.5,-1.4);
scene.add(blueLight);
const hatchFill=new T.PointLight('#52dcf5',0,2.5,2);
hatchFill.position.set(1.37,1.39,-.49);
scene.add(hatchFill);
const upperCabinFill=new T.SpotLight('#fff1dd',0,4.5,.66,.80,2);
upperCabinFill.position.set(-.36,1.77,.64);
upperCabinFill.target.position.set(.08,2.91,-.87);
scene.add(upperCabinFill,upperCabinFill.target);
const controlFill=new T.SpotLight('#fff4ea',0,3.2,.40,.76,2);
controlFill.position.set(.39,1.60,.52);
controlFill.target.position.set(.83,1.02,-1.11);
scene.add(controlFill,controlFill.target);
const paint=(color:string,map?:T.Texture)=>twoTone(new T.MeshLambertMaterial({color,map}));
const metal=(color:string,roughness=.38,metalness=.32)=>new T.MeshStandardMaterial({color,roughness,metalness});
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
function mesh(g:T.BufferGeometry,m:T.Material,x:number,y:number,z:number,host:T.Object3D=cabin){
  const item=new T.Mesh(g,m);
  item.position.set(x,y,z);
  item.castShadow=item.receiveShadow=true;
  host.add(item);
  return item;
}
function box(w:number,h:number,d:number,x:number,y:number,z:number,m:T.Material,host?:T.Object3D){
  return mesh(new T.BoxGeometry(w,h,d),m,x,y,z,host);
}
function cylinder(a:number,b:number,length:number,x:number,y:number,z:number,mat:T.Material,parent?:T.Object3D,segments=28){
  return mesh(new T.CylinderGeometry(a,b,length,segments),mat,x,y,z,parent);
}
function rod(a:T.Vector3,b:T.Vector3,r:number,m:T.Material,parent?:T.Object3D){
  const p=a.clone().lerp(b,.5);
  const item=cylinder(r,r,a.distanceTo(b),p.x,p.y,p.z,m,parent,14);
  item.quaternion.setFromUnitVectors(v(0,1,0),b.clone().sub(a).normalize());
  return item;
}
function sphere(x:number,y:number,z:number,r:number,material:T.Material,host?:T.Object3D){
  return mesh(new T.SphereGeometry(r,36,24),material,x,y,z,host);
}
function roundBox(w:number,h:number,d:number,r:number,m:T.Material,x:number,y:number,z:number,host?:T.Object3D){
  const s=new T.Shape(),l=-w/2,b=-h/2;
  s.moveTo(l+r,b);s.lineTo(l+w-r,b);s.quadraticCurveTo(l+w,b,l+w,b+r);
  s.lineTo(l+w,b+h-r);s.quadraticCurveTo(l+w,b+h,l+w-r,b+h);
  s.lineTo(l+r,b+h);s.quadraticCurveTo(l,b+h,l,b+h-r);
  s.lineTo(l,b+r);s.quadraticCurveTo(l,b,l+r,b);
  const g=new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelThickness:.014,bevelSize:.013,bevelSegments:2,curveSegments:8});
  g.translate(0,0,-d/2);
  return mesh(g,m,x,y,z,host);
}
function screen(key:string,w:number,h:number,f:(g:CanvasRenderingContext2D)=>void){
  return new T.MeshBasicMaterial({map:ctex(key,w,h,f)});
}
const cabinSurfaces=new Map<T.Mesh, {original:T.MeshLambertMaterial; relit:T.MeshStandardMaterial}>();
const relitMaterials=new Map<T.MeshLambertMaterial,T.MeshStandardMaterial>();
function lightReactive(surface:T.Mesh,original:T.MeshLambertMaterial,roughness:number,metalness=0){
  let relit=relitMaterials.get(original);
  if(!relit){
    relit=new T.MeshStandardMaterial({color:original.color,map:original.map,roughness,metalness});
    relitMaterials.set(original,relit);
  }
  cabinSurfaces.set(surface,{original,relit});
}
const deep=metal('#242e47',.48,.28);
const lightAlloy=metal('#aab5b8',.38,.38);
const darkAlloy=metal('#3d4654',.47,.28);
const gasket=paint('#272b3c');
const teal=paint('#27888c');
const orange=paint('#dc843f');
const blue=paint('#465f9f');
const seam=paint('#7c838a');
const cream=paint('#ded2b8');
const panelColors=['#b5b4b3','#c7c0b6','#a9afb5','#c9c5bc'].map(c=>paint(c));
const wall=box(6,3.03,.10,0,1.48,-1.48,seam);
wall.castShadow=false;
lightReactive(wall,seam,.88);
const ceilingMaterial=darkAlloy.clone();
ceilingMaterial.emissive.set('#b2b7bc');
ceilingMaterial.emissiveIntensity=0;
const ceiling=box(6,.07,7,0,3.0,.5,ceilingMaterial);
ceiling.castShadow=false;
for(let row=0;row<5;row++) for(let col=-4;col<5;col++){
  const x=col*.58,y=.86+row*.458;
  const panel=panelColors[((row*5+col)%4+4)%4];
  lightReactive(box(.566,.444,.028,x,y,-1.411,panel),panel,.74,.08);
}
const quilt=ctex('space-quilt',432,432,(g,r)=>{
  g.fillStyle='#d1c9ba';g.fillRect(0,0,432,432);
  for(let j=-1;j<6;j++)for(let i=-2;i<10;i++){
    const x=i*56+(j%2)*28,y=j*56;
    const glaze=g.createLinearGradient(x-18,y-18,x+18,y+18);
    glaze.addColorStop(0,'#f2e4ca');glaze.addColorStop(1,'#a4a0a0');
    g.beginPath();g.moveTo(x,y-28);g.lineTo(x+28,y);g.lineTo(x,y+28);g.lineTo(x-28,y);g.closePath();
    g.fillStyle=glaze;g.fill();g.strokeStyle='#756e6d';g.lineWidth=1.8;g.stroke();
  }
  for(let i=0;i<3800;i++){
    g.fillStyle='rgba(84,76,74,.08)';g.fillRect(r()*432,r()*432,2,2);
  }
});
const quiltMaterial=paint('#d7cfbd',quilt);
lightReactive(box(5.6,.62,.033,0,.31,-1.39,quiltMaterial),quiltMaterial,.94);
box(5.6,.049,.058,0,.65,-1.35,teal);
box(5.6,.019,.055,0,.688,-1.36,orange);
const floorMaterial=paint('#bab4af',ctex('space-floor',512,512,(g,r)=>{
  g.fillStyle='#b6b2ac';g.fillRect(0,0,512,512);
  for(let x=3;x<512;x+=10)for(let y=3;y<512;y+=10){
    g.fillStyle=r()>.5?'#c4c0b8':'#aaa6a2';g.fillRect(x,y,4,3);
  }
  for(let i=0;i<4;i++){
    g.strokeStyle='#8d8b8b';g.lineWidth=2;g.strokeRect(128*i+2,0,124,511);
  }
}));
lightReactive(box(5.4,.10,6,0,-.057,.2,floorMaterial),floorMaterial,.91);
for(const k of [-1,1]){
  rod(v(k*1.92,2.72,-1.28),v(k*1.20,2.96,-1.28),.035,lightAlloy);
  rod(v(k*1.91,2.72,-1.26),v(k*1.91,.53,-1.26),.025,darkAlloy);
}
const stripM=new T.MeshBasicMaterial({color:new T.Color(1.66,2.0,2.04)});
box(2.84,.025,.105,0,2.743,-1.25,stripM).castShadow=false;

const monitor=new T.Group();
monitor.position.set(-.02,1.778,-1.34);cabin.add(monitor);
roundBox(.82,1.24,.089,.058,deep,0,0,0,monitor);
const notice=screen('space-notice',540,760,g=>{
  const bg=g.createLinearGradient(0,0,0,760);
  bg.addColorStop(0,'#202b58');bg.addColorStop(1,'#232e46');g.fillStyle=bg;g.fillRect(0,0,540,760);
  g.strokeStyle='#47698c';g.lineWidth=3;
  for(let i=0;i<8;i++)g.strokeRect(26+i*67,31,52,85);
  g.fillStyle='#5b97b2';g.fillRect(0,138,540,5);
  g.fillStyle='#a52e46';g.fillRect(44,172,453,210);
  g.fillStyle='#ec5963';g.fillRect(52,185,437,12);
  g.fillStyle='#ffe6c6';g.font='bold 73px sans-serif';g.textAlign='center';g.fillText('暂停冲水',270,298);
  g.fillStyle='#b0bad0';g.font='34px sans-serif';g.fillText('任务控制中心',270,485);
  for(let i=0;i<6;i++){
    g.fillStyle=i===2?'#eab25e':'#50728c';g.fillRect(44+i*76,564,56,7);
  }
  g.strokeStyle='#4887a6';g.lineWidth=3;
  g.beginPath();g.moveTo(36,648);g.lineTo(173,648);g.lineTo(223,592);g.lineTo(280,681);g.lineTo(331,625);g.lineTo(492,625);g.stroke();
});
box(.72,1.10,.010,0,0,.061,notice,monitor).castShadow=false;
box(.071,.014,.013,.28,-.576,.057,new T.MeshBasicMaterial({color:'#a8dc9b'}),monitor).castShadow=false;

const originalWallProps=new T.Group();
const cabinWallProps=new T.Group();
cabin.add(originalWallProps,cabinWallProps);
function softCase(x:number,y:number,color:T.Material){
  roundBox(.46,.26,.20,.060,color,x,y,-1.24,originalWallProps);
  for(const dx of [-.145,.145]){
    box(.024,.247,.014,x+dx,y,-1.122,darkAlloy,originalWallProps);
    box(.025,.013,.19,x+dx,y+.128,-1.24,darkAlloy,originalWallProps);
  }
  box(.085,.046,.014,x,y+.04,-1.119,cream,originalWallProps);
}
softCase(-.70,2.37,blue);
softCase(.67,2.46,orange);
softCase(-1.35,2.14,paint('#a73d4c'));

const toolCase=new T.Group();
toolCase.position.set(-.71,2.34,-1.245);
cabinWallProps.add(toolCase);
const toolShell=metal('#365987',.60,.18);
const toolFace=metal('#537ca7',.46,.20);
const edgeGuard=paint('#202d45');
roundBox(.51,.29,.20,.036,toolShell,0,0,0,toolCase);
roundBox(.47,.248,.035,.027,toolFace,0,.006,.114,toolCase);
for(const x of [-.223,.223]){
  roundBox(.044,.282,.047,.013,edgeGuard,x,0,.114,toolCase);
  roundBox(.047,.063,.023,.008,lightAlloy,x*.79,-.057,.145,toolCase);
}
rod(v(-.075,.041,.148),v(.070,.041,.148),.012,edgeGuard,toolCase);
roundBox(.103,.027,.010,.005,cream,-.030,-.039,.144,toolCase);

const supplyBag=new T.Group();
supplyBag.position.set(.67,2.40,-1.252);
supplyBag.rotation.z=-.09;
cabinWallProps.add(supplyBag);
const bagOutline=new T.Shape();
bagOutline.moveTo(-.18,-.10);bagOutline.quadraticCurveTo(-.22,-.047,-.20,.066);
bagOutline.quadraticCurveTo(-.188,.146,-.101,.151);bagOutline.quadraticCurveTo(.04,.128,.127,.156);
bagOutline.quadraticCurveTo(.19,.153,.207,.079);bagOutline.quadraticCurveTo(.218,-.028,.175,-.115);
bagOutline.quadraticCurveTo(.02,-.139,-.18,-.10);
const supplyCloth=metal('#df9652',.87,.03);
mesh(new T.ExtrudeGeometry(bagOutline,{depth:.123,bevelEnabled:true,bevelSize:.018,bevelThickness:.016,bevelSegments:3}),supplyCloth,0,0,-.063,supplyBag);
const webbing=paint('#604649');
rod(v(-.152,-.088,.084),v(-.064,-.108,.084),.009,webbing,supplyBag);
rod(v(-.064,-.108,.084),v(.147,-.099,.084),.009,webbing,supplyBag);
roundBox(.044,.258,.025,.012,webbing,.103,.014,.087,supplyBag).rotation.z=-.08;
roundBox(.054,.047,.022,.009,lightAlloy,.108,.04,.108,supplyBag);
roundBox(.087,.045,.009,.010,cream,-.061,.026,.082,supplyBag).rotation.z=.08;
rod(v(-.067,.154,.015),v(.038,.175,.013),.017,webbing,supplyBag);

const rescueKit=new T.Group();
rescueKit.position.set(-1.30,2.02,-1.235);
cabinWallProps.add(rescueKit);
roundBox(.25,.36,.076,.021,edgeGuard,0,0,-.067,rescueKit);
roundBox(.205,.294,.130,.054,metal('#9d4653',.77,.07),0,-.012,.008,rescueKit);
roundBox(.181,.118,.020,.033,paint('#bb6160'),0,.064,.093,rescueKit).rotation.z=.055;
box(.065,.018,.010,0,.027,.114,cream,rescueKit);
box(.019,.064,.010,0,.027,.114,cream,rescueKit);

const hatch=new T.Group();
hatch.position.set(1.04,1.02,-1.334);cabin.add(hatch);
roundBox(.69,1.55,.14,.333,gasket,0,0,0,hatch);
roundBox(.62,1.475,.125,.295,orange,0,0,.036,hatch);
lightReactive(roundBox(.537,1.40,.104,.251,teal,0,0,.081,hatch),teal,.61,.09);
const port=cylinder(.134,.134,.035,0,.27,.159,lightAlloy,hatch);
port.rotation.x=Math.PI/2;
const pane=cylinder(.100,.100,.033,0,.27,.184,metal('#72cae3',.21,.39),hatch);
pane.rotation.x=Math.PI/2;
for(let i=0;i<8;i++){
  const a=i*Math.PI/4;
  sphere(.117*Math.cos(a),.27+.117*Math.sin(a),.184,.009,deep,hatch);
}
rod(v(.17,-.09,.175),v(.17,.071,.175),.028,lightAlloy,hatch);
const wcLabel=screen('hatch-head',225,144,g=>{
  g.fillStyle='#223846';g.fillRect(0,0,225,144);
  g.strokeStyle='#f1bc74';g.lineWidth=10;g.strokeRect(6,6,213,132);
  g.textAlign='center';g.font='bold 58px sans-serif';g.fillStyle='#ffe5b7';g.fillText('洗手间',112,91);
});
box(.318,.205,.025,1.06,1.968,-1.34,wcLabel).castShadow=false;

const equipment=new T.Group();
equipment.position.set(-1.04,.80,-.81);cabin.add(equipment);
box(.60,.66,.47,0,-.25,0,deep,equipment);
box(.72,.054,.51,0,.032,.012,lightAlloy,equipment);
box(.43,.23,.31,.016,.176,-.062,darkAlloy,equipment);
box(.32,.127,.009,.023,.186,.099,new T.MeshBasicMaterial({color:'#527a8d'}),equipment);
for(let y=-.43;y<-.03;y+=.094){
  box(.48,.040,.014,0,y,.245,darkAlloy,equipment);
  box(.052,.012,.017,-.14,y,.259,orange,equipment);
  box(.021,.012,.016,.17,y,.259,cream,equipment);
}
cylinder(.034,.036,.130,-.22,.115,.19,paint('#a63e49'),equipment);
cylinder(.019,.019,.023,-.22,.190,.19,cream,equipment);

const cabinConsole=new T.Group();
cabinConsole.position.copy(equipment.position);
cabin.add(cabinConsole);
const consoleBody=metal('#626c70',.70,.14);
roundBox(.53,.59,.44,.040,consoleBody,-.027,-.285,-.030,cabinConsole);
roundBox(.68,.077,.516,.030,lightAlloy,0,.030,.015,cabinConsole);
roundBox(.37,.255,.035,.030,deep,-.019,-.213,.217,cabinConsole);
rod(v(-.149,-.132,.249),v(-.020,-.132,.249),.014,lightAlloy,cabinConsole);
roundBox(.147,.262,.028,.019,metal('#8d9691',.76,.12),.157,-.212,.246,cabinConsole);
for(let i=0;i<4;i++) box(.082,.010,.008,.157,-.137-i*.041,.27,edgeGuard,cabinConsole);
const panelShell=roundBox(.44,.218,.188,.027,consoleBody,-.042,.176,.005,cabinConsole);
panelShell.rotation.x=-.24;
const consoleDisplay=roundBox(.212,.109,.015,.015,paint('#426a72'),-.101,.178,.116,cabinConsole);
consoleDisplay.rotation.x=panelShell.rotation.x;
box(.120,.014,.008,-.115,.193,.130,new T.MeshBasicMaterial({color:'#b5ddc8'}),cabinConsole);
for(const [x,y,color] of [[.054,.171,'#db9b59'],[.108,.171,'#90acaa'],[.092,.222,'#ca7355']] as const){
  roundBox(.032,.026,.018,.005,paint(color),x,y,.116,cabinConsole);
}
const serviceCable=new T.CatmullRomCurve3([v(-.31,.13,.022),v(-.362,.005,.122),v(-.365,-.164,.200),v(-.31,-.244,.146)]);
mesh(new T.TubeGeometry(serviceCable,16,.012,7,false),edgeGuard,0,0,0,cabinConsole);

const flushRig=new T.Group();
flushRig.position.set(.81,.84,-1.18);
cabin.add(flushRig);
const originalControl=new T.Group();
const cabinControl=new T.Group();
flushRig.add(originalControl,cabinControl);
roundBox(.34,.41,.07,.038,gasket,0,0,0,originalControl);
box(.272,.34,.011,0,0,.055,darkAlloy,originalControl);
const controlShape=new T.Shape();
controlShape.moveTo(-.180,-.17);controlShape.lineTo(-.180,.132);
controlShape.quadraticCurveTo(-.178,.218,-.105,.216);controlShape.lineTo(.143,.198);
controlShape.lineTo(.182,.153);controlShape.lineTo(.173,-.139);
controlShape.lineTo(.118,-.192);controlShape.lineTo(-.124,-.196);controlShape.closePath();
mesh(new T.ExtrudeGeometry(controlShape,{depth:.060,bevelEnabled:true,bevelSize:.010,bevelThickness:.010,bevelSegments:2}),metal('#8f978c',.60,.27),0,0,-.023,cabinControl);
roundBox(.265,.287,.018,.025,edgeGuard,.001,.016,.052,cabinControl);
const guard=metal('#ba8540',.58,.16);
rod(v(-.134,-.113,.068),v(-.134,.127,.068),.012,guard,cabinControl);
rod(v(.136,-.113,.068),v(.136,.127,.068),.012,guard,cabinControl);
for(const [x,y] of [[-.151,.171],[.145,.155],[-.149,-.158],[.138,-.145]]){
  const fastener=cylinder(.010,.010,.009,x,y,.056,lightAlloy,cabinControl,6);
  fastener.rotation.x=Math.PI/2;
}
const toggle=new T.Group();
toggle.position.set(0,.029,.077);
flushRig.add(toggle);
rod(v(0,-.021,0),v(0,.093,.096),.024,lightAlloy,toggle);
sphere(0,.093,.096,.044,orange,toggle);
const indicator=new T.MeshBasicMaterial({color:'#a4d6ce'});
box(.085,.018,.026,0,-.099,.069,indicator,flushRig);

type Person='captain'|'rookie'|'navigator';
const outfits:Record<Person,Outfit>={
  captain:{jacket:'#ab4349',pants:'#322938',boots:'#292337',skin:'#f8eadb',hat:'police',cap:'#425a85',band:'#e4ac64',buttons:'#d8c09a',build:'adult'},
  rookie:{jacket:'#c39142',pants:'#46353e',boots:'#362c34',skin:'#f8e9d4',hat:'hair',hair:'#ab7045',hairTop:.44,buttons:'#e8d1ab',build:'kid'},
  navigator:{jacket:'#785d9d',pants:'#382d42',boots:'#313043',skin:'#efdecb',hat:'bowler',cap:'#b36f4b',buttons:'#d7bc98',build:'adult'},
};
const porcelainFace:Record<Person,string>={captain:'#f7f7ff',rookie:'#fffdf6',navigator:'#f9f7ff'};
function cabinHat(kind:'captain'|'navigator'):NonNullable<Outfit['frontHat']>{
  return (pen,x,edge,width,height,angle)=>{
    const g=pen.g;
    const [px,py]=pen.P(x,edge);
    g.save();
    g.translate(px,py);
    g.rotate(angle+(pen.rot?.[0]??0));
    g.scale(width/100,height/100);
    g.lineJoin='round';
    g.lineCap='round';
    function shape(d:string,fill:string|CanvasGradient|null,line='#211c2c',weight=4){
      const path=new Path2D(d);
      if(fill){g.fillStyle=fill;g.fill(path);}
      g.strokeStyle=line;g.lineWidth=weight;g.stroke(path);
    }
    const crown=g.createLinearGradient(-22,-34,27,2);
    if(kind==='captain'){
      crown.addColorStop(0,'#829fbc');crown.addColorStop(.46,'#526985');crown.addColorStop(1,'#25354e');
      shape('M-44 -5 Q-47 -12 -41 -22 Q-35 -30 -18 -29 Q2 -32 30 -25 Q44 -21 45 -13 L43 -3 Q1 3 -44 -5 Z',crown);
      shape('M-42 -7 Q-12 -3 15 -7 Q31 -10 43 -11 L43 -2 Q13 5 -35 2 Z','#26304a','#161722',3);
      shape('M-32 1 Q-13 2 15 -3 Q33 -5 48 -5 Q51 -3 45 1 Q23 11 -16 8 Z','#222433','#201929',3.3);
      shape('M-35 -23 Q-20 -28 -5 -26',null,'#a4b9c8',1.8);
      shape('M-30 -16 Q-18 -20 -8 -20',null,'#657f9d',1.5);
      shape('M10 -21 L17 -22 L22 -17 L20 -11 L13 -10 L8 -14 Z','#c6a16a','#272435',2);
      shape('M12 -16 L16 -19 L19 -15 L15 -12 Z','#f0d69b','#746043',.9);
    }else{
      crown.addColorStop(0,'#b38163');crown.addColorStop(.48,'#815644');crown.addColorStop(1,'#432e35');
      shape('M-38 -4 Q-34 -20 -18 -27 Q-8 -30 -2 -33 Q3 -33 8 -28 Q27 -29 36 -13 L42 -3 Q7 6 -38 -4 Z',crown);
      shape('M-36 -10 Q-11 -8 6 -14 Q17 -13 36 -15 L41 -5 Q12 1 -39 -2 Z','#4e3940','#2d242f',1.9);
      shape('M-47 1 Q-40 -4 -29 -4 Q4 -4 31 -9 Q42 -12 50 -7 Q55 -2 41 3 Q12 11 -34 8 Q-48 7 -47 1 Z','#725040','#251d2b',3.5);
      shape('M-39 0 Q-18 4 9 0 M-14 -25 Q-7 -20 -3 -15 M19 -25 Q24 -22 27 -18',null,'#c3926b',1.6);
      shape('M22 -17 L29 -20 L33 -13 L25 -11 Z','#b88a62','#3f2e33',1.3);
    }
    g.restore();
  };
}
const detailedHats={captain:cabinHat('captain'),rookie:undefined,navigator:cabinHat('navigator')};
const rookieBoxArt=screen('space-snack',320,460,g=>{
  g.fillStyle='#69bdc7';g.fillRect(0,0,320,460);
  g.fillStyle='#e18d5c';g.fillRect(0,0,320,117);
  g.fillStyle='#f5db9c';g.fillRect(22,129,276,190);
  g.strokeStyle='#f6efce';g.lineWidth=13;g.beginPath();g.ellipse(160,214,96,50,-.16,0,Math.PI*2);g.stroke();
  g.fillStyle='#db8e50';g.fillText('OAT',63,103);
  g.fillStyle='#ece5b8';g.fillRect(18,373,284,12);
});
const navPage=screen('space-nav-sheet',360,420,g=>{
  g.fillStyle='#eee0bb';g.fillRect(0,0,360,420);
  g.fillStyle='#768a89';g.fillRect(24,29,197,12);
  g.strokeStyle='#8ba1a4';g.lineWidth=2;
  for(let y=64;y<398;y+=52)g.strokeRect(25,y,305,52);
  g.strokeStyle='#5c777e';g.lineWidth=6;g.beginPath();g.moveTo(54,330);g.lineTo(83,215);g.lineTo(164,271);g.lineTo(221,154);g.lineTo(294,127);g.stroke();
});
const props={
  captain:new T.Group(),
  rookie:new T.Group(),
  navigator:new T.Group(),
};
for(const g of Object.values(props)) cabin.add(g);
function propVariants(person:Person){
  const basic=new T.Group(),detailed=new T.Group();
  props[person].add(basic,detailed);
  detailed.visible=false;
  return {basic,detailed};
}
const held={captain:propVariants('captain'),rookie:propVariants('rookie'),navigator:propVariants('navigator')};
cylinder(.053,.050,.13,0,0,0,paint('#a63e49'),held.captain.basic);
cylinder(.056,.056,.021,0,.069,0,cream,held.captain.basic);
box(.169,.195,.049,0,0,0,orange,held.rookie.basic);
box(.159,.185,.007,0,0,.031,rookieBoxArt,held.rookie.basic);
box(.171,.218,.015,0,0,0,orange,held.navigator.basic);
box(.154,.200,.007,0,0,.012,navPage,held.navigator.basic);
box(.064,.018,.022,0,.097,.013,lightAlloy,held.navigator.basic);

const flask=held.captain.detailed;
const flaskRed=metal('#bb424e',.38,.19);
cylinder(.057,.044,.15,0,0,0,flaskRed,flask);
cylinder(.044,.056,.022,0,.083,0,darkAlloy,flask);
cylinder(.038,.044,.022,0,.103,0,lightAlloy,flask);
rod(v(.027,.097,.012),v(.069,.079,.023),.013,darkAlloy,flask);
roundBox(.066,.054,.009,.008,cream,-.008,-.012,.053,flask);
flask.rotation.z=-.20;

const pouch=held.rookie.detailed;
const bag=new T.Shape();
bag.moveTo(-.105,-.12);bag.quadraticCurveTo(-.124,-.07,-.107,-.025);
bag.quadraticCurveTo(-.11,.045,-.092,.101);bag.lineTo(.102,.112);
bag.quadraticCurveTo(.091,.062,.113,.037);bag.quadraticCurveTo(.123,-.038,.092,-.10);
bag.lineTo(.102,-.127);bag.quadraticCurveTo(-.029,-.114,-.105,-.12);
mesh(new T.ExtrudeGeometry(bag,{depth:.040,bevelEnabled:true,bevelSize:.007,bevelThickness:.012,bevelSegments:3}),metal('#358993',.82,.06),0,0,-.028,pouch);
const packetLabel=screen('space-pouch-label',240,264,(g,random)=>{
  g.fillStyle='#e6d7ae';g.fill(new Path2D('M8 39 Q107 45 226 29 L231 223 Q101 210 11 228 Z'));
  g.fillStyle='#348d98';g.fill(new Path2D('M12 49 Q123 37 227 37 L225 101 Q115 90 12 104 Z'));
  g.fillStyle='#ce6949';g.fill(new Path2D('M14 173 Q124 187 229 151 L231 193 Q128 221 15 208 Z'));
  g.fillStyle='#f8e7bc';g.font='bold 38px sans-serif';g.fillText('OAT',22,84);
  g.strokeStyle='#796043';g.lineWidth=3;
  for(let i=0;i<6;i++){
    const x=99+random()*70,y=112+random()*46;
    g.beginPath();g.ellipse(x,y,12,5,random(),0,Math.PI*2);g.stroke();
  }
  g.strokeStyle='#a0c3bb';g.beginPath();g.moveTo(14,110);g.lineTo(32,146);g.lineTo(21,177);g.stroke();
});
packetLabel.transparent=true;
const packetFace=mesh(new T.PlaneGeometry(.182,.193),packetLabel,0,-.004,.027,pouch);
packetFace.castShadow=false;
const foil=metal('#9cc2b5',.55,.19);
rod(v(-.100,.107,-.002),v(.105,.119,.002),.009,foil,pouch);
rod(v(-.111,-.126,-.002),v(.101,-.133,.002),.008,foil,pouch);
pouch.rotation.set(.07,-.16,.14);

const checklist=held.navigator.detailed;
roundBox(.190,.248,.020,.014,metal('#594c43',.83,.05),0,0,0,checklist);
const checklistArt=screen('space-folded-checklist',282,356,(g,random)=>{
  g.fillStyle='#efe1bd';g.fill(new Path2D('M17 15 L250 20 L261 286 L211 343 L11 331 Z'));
  g.fillStyle='#cbb890';g.fill(new Path2D('M213 342 Q211 312 226 294 L261 286 Z'));
  g.strokeStyle='#647884';g.lineWidth=5;
  for(let row=0;row<5;row++){
    const y=75+row*42;
    g.strokeRect(33,y-14,15,15);
    g.beginPath();g.moveTo(68,y-5);g.lineTo(113+random()*97,y+random()*4);g.stroke();
    if(row<3){g.strokeStyle='#668351';g.beginPath();g.moveTo(35,y-9);g.lineTo(42,y-1);g.lineTo(53,y-21);g.stroke();g.strokeStyle='#647884';}
  }
});
checklistArt.transparent=true;
const checklistPage=mesh(new T.PlaneGeometry(.183,.234),checklistArt,0,-.002,.024,checklist);
checklistPage.castShadow=false;
rod(v(-.041,.098,.031),v(.045,.105,.031),.012,lightAlloy,checklist);
cylinder(.007,.009,.164,.099,.014,.025,paint('#a04a58'),checklist);
checklist.rotation.set(.15,-.22,-.20);

function cast(person:Person,height:number,seed:number){
  const states=new Map<string,T.CanvasTexture>();
  const width=height*.6;
  const hold=person==='captain'?[378,605]:person==='navigator'?[382,634]:[165,655];
  const material=cardShade(new T.MeshLambertMaterial({alphaTest:.46,side:T.DoubleSide}));
  const depth=new T.MeshDepthMaterial({alphaTest:.46,side:T.DoubleSide,depthPacking:T.RGBADepthPacking});
  const card=mesh(new T.PlaneGeometry(width,height),material,0,0,0);
  card.customDepthMaterial=depth;
  const palm=mesh(new T.SphereGeometry(.020,12,9),new T.MeshBasicMaterial({color:'#251a2b'}),0,0,0);
  palm.layers.set(NOINK);
  palm.castShadow=false;
  function image(mood:FrontOpts['expr'],head:number,reach:number,blink:boolean,float:number,skin?:string,detailed=false,distinctFaces=false){
    const state=[mood,head,reach,blink,float].join(':')+(skin?`:${skin}`:'')+(detailed?':detailed':'')+(distinctFaces?':distinct-face':'');
    const cached=states.get(state);
    if(cached)return cached;
    const map=ctex(`space-${person}-${state}`,540,900,g=>{
      g.scale(.9,.9);
      const p=new Pen(g);
      const cue:FrontOpts={
        seed,mode:'stand',expr:mood,headTilt:head,blink,floatingFeet:[48+float*38,81-float*32],look:person==='captain'?.42:-.2,
        handL:person==='rookie'?[hold[0],hold[1]]:undefined,
        handR:person==='rookie'?[Math.round(383+reach*60),Math.round(697-reach*149)]:[hold[0],hold[1]],
      };
      const outfit=outfits[person];
      bodyFront(p,{...outfit,skin:skin??outfit.skin,frontHat:detailed?detailedHats[person]:undefined,frontHead:distinctFaces?cabinFaces[person]:undefined},cue);
      const emblemX=person==='rookie'?332:337;
      const emblemY=person==='rookie'?701:661;
      p.ell(emblemX,emblemY,19,21,'#334762',5);
      p.stroke([[emblemX-9,emblemY+4],[emblemX+9,emblemY-5]],3,'#e9bd75');
      p.dot(emblemX+5,emblemY-6,4,'#f2d9a4');
    });
    states.set(state,map);
    return map;
  }
  return {card,palm,place({x,y,z,roll=0,mood='neutral',head=0,reach=0,holdProp=true,blink=false,float=0,skin,detailed=false,distinctFaces=false}:{
    x:number;y:number;z:number;roll?:number;mood?:FrontOpts['expr'];head?:number;reach?:number;holdProp?:boolean;blink?:boolean;float?:number;
    skin?:string;detailed?:boolean;distinctFaces?:boolean;
  }){
    const map=image(mood,head,reach,blink,float,skin,detailed,distinctFaces);
    if(!material.map)material.needsUpdate=depth.needsUpdate=true;
    material.map=depth.map=map;
    card.position.set(x,y,z);
    card.rotation.z=roll;
    card.updateMatrixWorld(true);
    const hand=card.localToWorld(v((hold[0]/600-.5)*width,(.5-hold[1]/1000)*height,.025));
    const prop=props[person];
    held[person].basic.visible=!detailed;
    held[person].detailed.visible=detailed;
    prop.visible=holdProp;
    palm.visible=holdProp;
    prop.position.copy(hand).add(v(.003,person==='captain'?.036:.004,.009));
    prop.rotation.set(.04,-.10,roll+(person==='rookie'?-.14:.06));
    palm.position.copy(hand).add(v(0,.008,.057));
  }};
}
const captain=cast('captain',2.03,13);
const rookie=cast('rookie',1.94,36);
const navigator=cast('navigator',2.00,25);
const glove=new T.Group();
cabin.add(glove);
rod(v(-.35,-.298,.15),v(-.095,-.092,.009),.061,orange,glove);
sphere(-.061,-.049,.003,.065,cream,glove);
sphere(-.029,-.015,.008,.038,cream,glove);
sphere(.012,.003,.008,.030,cream,glove);

const spaceBack=ctex('space-star-bg',640,1000,(g,r)=>{
  const gradient=g.createLinearGradient(0,0,640,1000);
  gradient.addColorStop(0,'#111c3d');gradient.addColorStop(.55,'#080f24');gradient.addColorStop(1,'#261c46');
  g.fillStyle=gradient;g.fillRect(0,0,640,1000);
  for(let i=0;i<580;i++){
    const x=r()*640,y=r()*1000,rad=.35+r()*1.26;
    g.fillStyle=`rgba(${i%4?'190,217,243':'247,192,178'},${.22+r()*.64})`;
    g.beginPath();g.arc(x,y,rad,0,Math.PI*2);g.fill();
  }
});
const globeMat=screen('space-globe',700,700,(g,r)=>{
  const gradient=g.createRadialGradient(398,242,24,347,333,368);
  gradient.addColorStop(0,'#8fe2ee');gradient.addColorStop(.45,'#4d9ed9');gradient.addColorStop(.77,'#364a95');gradient.addColorStop(1,'#111c41');
  g.fillStyle=gradient;g.fillRect(0,0,700,700);
  // Painted cloud swirls, arranged in broad strokes on the globe.
  for(let i=0;i<135;i++){
    const y=r()*700,x=r()*700;
    g.strokeStyle=`rgba(208,230,240,${r()*.31})`;g.lineWidth=3+r()*11;g.lineCap='round';
    g.beginPath();g.moveTo(x,y);g.bezierCurveTo(x+42,y-50,x+69,y+22,x+135,y-28);g.stroke();
  }
});
const globe=mesh(new T.PlaneGeometry(4.5,4.5),new T.MeshBasicMaterial({map:globeMat.map,transparent:true,depthWrite:false}),0,0,0,outside);
const circleAlpha=ctex('space-planet-mask',256,256,g=>{
  const gr=g.createRadialGradient(128,128,121,128,128,126);gr.addColorStop(0,'white');gr.addColorStop(1,'black');
  g.fillStyle=gr;g.fillRect(0,0,256,256);
});
(globe.material as T.MeshBasicMaterial).alphaMap=circleAlpha;
globe.castShadow=false;
globe.receiveShadow=false;
globe.position.set(-1.54,-1.84,-2.3);
const ship=new T.Group();
outside.add(ship);
const shell=metal('#ced1d1',.36,.43);
const module=roundBox(1.64,.46,.50,.19,shell,0,0,0,ship);
module.rotation.y=-.12;
const nozzle=cylinder(.137,.236,.26,0,0,0,darkAlloy,ship);
nozzle.position.set(-.86,0,0);
nozzle.rotation.z=-Math.PI/2;
const forward=cylinder(.19,.236,.26,.84,0,0,shell,ship);
forward.rotation.z=Math.PI/2;
for(const x of [-.37,.05,.45]){
  const p=cylinder(.068,.068,.038,x,.093,.265,metal('#77d2ec',.20,.50),ship);
  p.rotation.x=Math.PI/2;
}
for(const k of [-1,1]){
  box(.047,.027,.54,-.10,-.025,k*.32,lightAlloy,ship);
  const wing=box(.71,.025,.321,-.18,-.03,k*.61,metal('#2c4291',.32,.44),ship);
  wing.rotation.x=k*.085;
  for(let j=0;j<5;j++){
    box(.018,.009,.31,-.48+.144*j,-.013,k*.61,paint('#6786bb'),ship);
  }
}
rod(v(.45,.20,-.03),v(.65,.54,.033),.015,lightAlloy,ship);
sphere(.65,.54,.033,.030,shell,ship);
const vent=box(.18,.125,.062,.41,-.130,.274,darkAlloy,ship);
const speckPaint=[new T.MeshBasicMaterial({color:new T.Color(2.4,2.7,3.2)}),new T.MeshBasicMaterial({color:new T.Color(2.6,1.95,1.37)}),new T.MeshBasicMaterial({color:'#a2bceb'})];
const flakes=Array.from({length:86},(_,i)=>{
  const f=mesh(new T.OctahedronGeometry(.007+(i%7)*.0028,0),speckPaint[i%3],0,0,0,outside);
  f.castShadow=false;
  f.receiveShadow=false;
  f.layers.set(NOINK);
  return f;
});

const composer=new EffectComposer(renderer,{multisampling:0,frameBufferType:T.HalfFloatType});
composer.addPass(new RenderPass(scene,camera));
composer.addPass(new InkPass(scene,camera,{strength:.72,widthNear:3.20,widthFar:2.20,creaseScale:.47}));
const lens=new LensBlur({maxCoC:16,nearScale:1.12});
composer.addPass(new EffectPass(camera,lens.pre));
composer.addPass(new EffectPass(camera,lens.main));
const bloom=new BloomEffect({blendFunction:BlendFunction.ADD,intensity:.47,luminanceThreshold:.96,luminanceSmoothing:.30,mipmapBlur:true,levels:5,radius:.59});
const grade=new GradeEffect(GRADES.day,.42);
composer.addPass(new EffectPass(camera,bloom,new ToneMappingEffect({mode:ToneMappingMode.NEUTRAL}),grade));
const cabinLightingPresets={
  original:{relit:false,key:3.5,ambient:1.12,localFill:0,grade:.42,cardGain:1.03},
  hard:{relit:true,key:3.15,ambient:.43,localFill:0,grade:.42,cardGain:1.03},
  cyan:{relit:true,key:3.15,ambient:.43,localFill:2.5,grade:.42,cardGain:1.03},
  'cyan-ungraded':{relit:true,key:3.15,ambient:.43,localFill:2.5,grade:0,cardGain:1.03},
  bright:{relit:true,key:6.4,ambient:.48,localFill:1.25,grade:.42,cardGain:1.12},
  'bright-cabin':{relit:true,key:9.3,ambient:.60,localFill:.78,grade:.42,cardGain:1.16},
  'bright-cabin-preview':{relit:true,key:10.4,ambient:.64,localFill:.78,grade:.42,cardGain:1.16},
};
type CabinLighting=keyof typeof cabinLightingPresets;
function applyCabinLighting(preset:CabinLighting){
  const settings=cabinLightingPresets[preset];
  const {relit}=settings;
  const brightCabin=preset==='bright-cabin'||preset==='bright-cabin-preview';
  for(const [surface,material] of cabinSurfaces) surface.material=relit?material.relit:material.original;
  key.position.set(relit?-2.7:-3.8,relit?4.6:4.8,relit?1.65:3.05);
  key.color.set(brightCabin?'#fff4e7':preset==='bright'?'#fff0dc':'#ffe4c1');
  key.intensity=settings.key;
  key.shadow.normalBias=relit?.007:.018;
  key.shadow.bias=relit?-.00012:-.00025;
  ambient.intensity=settings.ambient;
  blueLight.intensity=relit?0:1.29;
  hatchFill.intensity=settings.localFill;
  upperCabinFill.intensity=brightCabin?14:0;
  controlFill.intensity=0;
  (globe.material as T.MeshBasicMaterial).color.setScalar(1);
  ceilingMaterial.emissiveIntensity=brightCabin?.25:0;
  TONE.uLitCol.value.set(...(brightCabin?[1.82,1.75,1.67] as const:[1.61,1.50,1.42] as const));
  CHAR.uCharShade.value=brightCabin?.72:relit?.68:.86;
  CHAR.uGrad.value=relit?.084:.07;
  CHAR.uBodyGrad.value=relit?.27:.20;
  CARD_K.uGain.value=settings.cardGain;
  grade.amount=settings.grade;
}
const ease=(x:number)=>T.MathUtils.smoothstep(x,0,1);
const mix=T.MathUtils.lerp;
function drawSpaceShot(shot:number,t:number,lighting:CabinLighting='original',face?:'porcelain',detailed=false,refinedSet=false,distinctFaces=false){
  const inCabin=shot<3;
  const skin=face==='porcelain'?porcelainFace:undefined;
  applyCabinLighting(inCabin?lighting:'original');
  if(lighting==='bright-cabin-preview'){
    if(inCabin){
      if(shot===1||shot===2) controlFill.intensity=shot===1?5:8;
    }else{
      key.position.set(-3.2,3.8,3.9);
      key.color.set('#fff1dd');
      key.intensity=6.2;
      ambient.intensity=1.34;
      blueLight.intensity=2.15;
      (globe.material as T.MeshBasicMaterial).color.setScalar(1.14);
    }
  }
  cabin.visible=inCabin;
  outside.visible=!inCabin;
  scene.background=inCabin?new T.Color('#182b43'):spaceBack;
  originalWallProps.visible=!refinedSet;
  cabinWallProps.visible=refinedSet;
  equipment.visible=shot!==2&&!refinedSet;
  cabinConsole.visible=shot!==2&&refinedSet;
  originalControl.visible=!refinedSet;
  cabinControl.visible=refinedSet;
  flushRig.visible=shot===2;
  glove.visible=shot===2;
  captain.card.visible=captain.palm.visible=props.captain.visible=shot===0;
  navigator.card.visible=navigator.palm.visible=props.navigator.visible=shot===0;
  rookie.card.visible=shot<=1;
  rookie.palm.visible=props.rookie.visible=shot===0;
  let pos:T.Vector3,aim:T.Vector3,fov:number,cInf:number;
  if(shot===0){
    const push=ease(t);
    const k=Math.round(Math.sin(t*2.85)*8)/8;
    captain.place({float:k,x:-.61,y:1.115+.021*Math.sin(t*3),z:-.15,roll:-.068,head:-4,mood:'stern',skin:skin?.captain,detailed,distinctFaces});
    rookie.place({float:-k,x:0,y:1.01+.030*Math.sin(t*3.2),z:.05,roll:.052+.036*Math.sin(t*3.8),head:t<.47?1:-4,mood:t<.48?'neutral':'aha',skin:skin?.rookie,detailed,distinctFaces});
    navigator.place({float:k*.5,x:.60,y:1.105-.019*Math.sin(t*3),z:-.20,roll:.064,head:3,mood:'neutral',blink:t>.58&&t<.65,skin:skin?.navigator,detailed,distinctFaces});
    pos=v(.23,1.46,3.94-.43*push);
    aim=v(.01,1.23,-.18);
    fov=46;cInf=1.8;
  }else if(shot===1){
    const slide=ease(t);
    rookie.place({float:Math.round(Math.cos(t*3.1)*8)/8,x:mix(-.23,.70,slide),y:mix(1.05,1.16,slide)+.025*Math.sin(t*5),z:mix(-.12,-.77,slide),roll:-.19+.08*slide,
      mood:'neutral',head:2,reach:Math.round(slide*8)/8,holdProp:false,skin:skin?.rookie,distinctFaces});
    pos=v(mix(-.35,.67,slide),mix(1.42,1.48,slide),mix(2.63,1.97,slide));
    aim=v(mix(-.13,.81,slide),mix(1.2,1.37,slide),mix(-.16,-.64,slide));
    fov=40;cInf=2.6;
  }else if(shot===2){
    const lever=ease((t-.30)/.31);
    const open=ease(t/.30),away=ease((t-.83)/.14);
    toggle.rotation.x=mix(-.29,.61,lever);
    indicator.color.set(lever>.43?'#fa5657':'#a4d6ce');
    flushRig.updateMatrixWorld(true);
    toggle.updateMatrixWorld(true);
    const target=toggle.localToWorld(v(0,.094,.096));
    glove.position.copy(target).add(v(-.34*(1-open)-.17*away,-.19*(1-open)-.15*away,.10));
    glove.rotation.z=-.15+lever*.12;
    pos=v(.77,1.21,0.30-.22*ease(t));
    aim=v(.80,.89,-1.095);
    fov=28;cInf=3.5;
  }else{
    const glide=ease(t);
    ship.position.set(mix(-.17,.12,glide),mix(.37,.27,glide),.03);
    ship.rotation.set(.14,-.18-.19*glide,.13+.10*glide);
    ship.updateMatrixWorld(true);
    const port=ship.localToWorld(vent.position.clone());
    for(const [i,flake] of flakes.entries()){
      const born=(i*31%77)/173;
      const age=t-born;
      flake.visible=age>=0;
      const d=Math.max(0,age);
      const theta=i*2.39996;
      const reach=.30+(i*23%43)/54;
      flake.position.copy(port).add(v((.67+reach)*d,(-.12+Math.sin(theta)*reach)*d*1.30,(.28+Math.cos(theta)*reach)*d));
      flake.rotation.set(i+3*t,theta+5*t,t+theta*.2);
      flake.scale.setScalar(1+.41*Math.sin(i+t*19));
    }
    pos=v(.12+.26*glide,.46-.10*glide,3.67+.40*glide);
    aim=v(.13+.17*glide,.20,.00);
    fov=45;cInf=.45;
  }
  camera.position.copy(pos);
  camera.lookAt(aim);
  camera.fov=fov;
  camera.updateProjectionMatrix();
  lens.focus=aim.clone().sub(pos).dot(camera.getWorldDirection(v(0,0,0)));
  lens.cInf=cInf;
  composer.render(0);
}
camera.layers.enable(NOINK);
noInkFallback(scene);
function drawSpacePreview(shot:number,t:number){
  drawSpaceShot(shot,t,'bright-cabin-preview','porcelain',true,true);
}
Object.assign(window,{drawSpaceShot,drawSpacePreview});
