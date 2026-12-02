import * as T from 'three';
import {TessellateModifier} from 'three/examples/jsm/modifiers/TessellateModifier.js';
import {mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const bone=new T.MeshStandardMaterial({color:'#dec5a8',roughness:.62});
const body=new T.MeshStandardMaterial({color:'#ecd3b3',roughness:.56});
const sacral=new T.MeshStandardMaterial({color:'#dba38b',roughness:.58});
export const disc=new T.MeshStandardMaterial({color:'#6397ac',roughness:.73});
export const cort=new T.MeshStandardMaterial({color:'#f2d6ae',roughness:.59});
export const c1Color=new T.MeshStandardMaterial({color:'#dcd5ba',roughness:.58});
const cavities=new T.MeshStandardMaterial({color:'#7c5b55',roughness:.77});
const joint=new T.MeshStandardMaterial({color:'#abbeb8',roughness:.48});

export function mesh<M extends T.Material>(geometry:T.BufferGeometry,material:M,parent:T.Object3D){
  const m=new T.Mesh(geometry,material);
  parent.add(m);
  return m;
}
export function ovoid<M extends T.Material>(x:number,y:number,z:number,sx:number,sy:number,sz:number,m:M,parent:T.Object3D){
  const item=mesh(new T.SphereGeometry(1,28,16),m,parent);
  item.position.set(x,y,z);
  item.scale.set(sx,sy,sz);
  return item;
}
export function tube(points:number[][],r:number,material:T.Material,parent:T.Object3D,closed=false){
  return mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(p[0],p[1],p[2])),closed),closed?70:22,r,10,closed),material,parent);
}
function ring(cx:number,cy:number,cz:number,rx:number,rz:number,r:number,m:T.Material,parent:T.Object3D){
  const points=[];
  for(let i=0;i<26;i++){
    const t=i*Math.PI*2/26;
    points.push([cx+rx*Math.cos(t),cy+.015*Math.sin(2*t),cz+rz*Math.sin(t)]);
  }
  return tube(points,r,m,parent,true);
}
export function vertebra(y:number,z:number,s:number,type:'atlas'|'axis'|'cervical'|'lumbar',parent:T.Object3D){
  const g=new T.Group();
  g.position.set(0,y,z);
  g.scale.setScalar(s);
  parent.add(g);
  if(type==='atlas'){
    ring(0,0,-.065,.390,.377,.078,c1Color,g);
    for(const k of [-1,1]){
      ovoid(k*.33,.015,.005,.165,.115,.175,c1Color,g);
      ring(k*.51,.019,.002,.089,.064,.035,c1Color,g);
    }
    ovoid(0,0,.303,.104,.084,.072,c1Color,g);
    return;
  }
  const lumbar=type==='lumbar', cervical=!lumbar;
  const frontZ=lumbar?.232:.185;
  const rx=lumbar?.29:.218;
  const material=type==='axis'?c1Color:body;
  const geom=new T.LatheGeometry([
    new T.Vector2(0,-.139),new T.Vector2(rx*.77,-.138),new T.Vector2(rx,-.106),
    new T.Vector2(rx*.94,-.04),new T.Vector2(rx*.94,.060),new T.Vector2(rx,.108),
    new T.Vector2(rx*.80,.128),new T.Vector2(0,.128),
  ],32);
  const vertebralBody=mesh(geom,material,g);
  vertebralBody.position.z=frontZ;
  vertebralBody.scale.z=.87;
  for(const k of [-1,1]){
    tube([[k*rx*.69,-.004,frontZ-.09],[k*.273,-.005,-.079],[k*.192,-.024,-.246],[0,-.05,-.32]],lumbar?.073:.054,bone,g);
    ovoid(k*.246,.072,-.121,.075,.073,.113,bone,g);
    ovoid(k*.247,-.10,-.215,.069,.064,.084,bone,g);
    tube([[k*.208,.004,-.057],[k*.315,.025,-.074],[k*(lumbar?.445:.363),-.012,-.048]],lumbar?.052:.042,bone,g);
    if(cervical) ring(k*.348,.013,-.034,.066,.067,.023,bone,g);
  }
  tube([[0,-.049,-.258],[0,-.066,-.365],[0,lumbar?-.094:-.127,lumbar?-.568:-.488]],lumbar?.055:.046,bone,g);
  if(type==='axis'){
    ovoid(0,.222,.190,.075,.153,.071,c1Color,g);
    ovoid(0,.348,.192,.058,.061,.059,c1Color,g);
  }
}

export function buildLumbarPelvis(){
  const pelvis=new T.Group();
  const archShape=new T.Shape();
  archShape.moveTo(.09,-.30);
  archShape.bezierCurveTo(.24,-.16,.45,-.08,.59,.13);
  archShape.bezierCurveTo(.75,.32,.68,.43,.46,.57);
  archShape.bezierCurveTo(.29,.84,.21,1.22,.21,1.39);
  archShape.bezierCurveTo(.43,1.72,.91,1.85,1.29,1.80);
  archShape.bezierCurveTo(1.72,1.73,1.78,1.52,1.61,1.18);
  archShape.bezierCurveTo(1.40,.91,1.30,.77,1.35,.64);
  archShape.bezierCurveTo(1.47,.40,1.40,.18,1.26,-.02);
  archShape.bezierCurveTo(1.16,-.25,1.14,-.57,.95,-.67);
  archShape.bezierCurveTo(.72,-.86,.41,-.74,.13,-.54);
  archShape.bezierCurveTo(.05,-.48,.031,-.37,.09,-.30);
  const obturator=new T.Path();
  obturator.moveTo(.39,-.354);
  obturator.bezierCurveTo(.58,-.205,.81,-.15,.94,-.25);
  obturator.bezierCurveTo(1.044,-.39,.94,-.615,.76,-.61);
  obturator.bezierCurveTo(.62,-.598,.45,-.494,.39,-.354);
  archShape.holes.push(obturator);
  const extruded=new T.ExtrudeGeometry(archShape,{depth:.23,curveSegments:28,bevelEnabled:true,bevelThickness:.103,bevelSize:.073,bevelSegments:4});
  const tessellated=new TessellateModifier(.145,7).modify(extruded);
  tessellated.deleteAttribute('normal');
  tessellated.deleteAttribute('uv');
  const archMesh=mergeVertices(tessellated);
  const pos=archMesh.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i);
    const z=.21-.52*T.MathUtils.smoothstep(y,.08,1.1)+.37*T.MathUtils.smoothstep(1.04-x,0,.9);
    const wing=.21*Math.exp(-((x-1.13)**2)*3.5)*T.MathUtils.smoothstep(y,.75,1.7);
    pos.setZ(i,pos.getZ(i)+z-wing);
  }
  archMesh.computeVertexNormals();
  const staticFemurs:T.Group[]=[];
  for(const sign of [-1,1]){
    const half=new T.Group();
    half.scale.x=sign;
    pelvis.add(half);
    mesh(archMesh,bone,half);
    tube([[.23,1.44,.06],[.54,1.72,-.03],[.90,1.81,-.21],[1.26,1.82,-.32],[1.56,1.68,-.34],[1.64,1.46,-.20]],.072,cort,half);
    const socket=ovoid(1.19,.295,.21,.252,.276,.142,cavities,half);
    socket.rotation.y=.33;
    const socketLip=new T.Group();
    socketLip.position.set(1.194,.299,.26);
    socketLip.rotation.y=.26;
    half.add(socketLip);
    ring(0,0,0,.240,.235,.040,cort,socketLip).rotation.x=Math.PI/2;
    ovoid(1.305,.278,.309,.175,.184,.173,joint,half);
    const femur=new T.Group();
    half.add(femur);
    staticFemurs.push(femur);
    tube([[1.30,.24,.306],[1.464,.078,.226],[1.63,-.141,.142],[1.59,-.70,.087],[1.54,-1.04,.073]],.127,bone,femur);
    ovoid(1.60,-.193,.16,.203,.220,.197,bone,femur);
  }
  ovoid(0,-.397,.799,.051,.147,.109,joint,pelvis);

  const sacrum=new T.Shape();
  sacrum.moveTo(-.565,1.31);
  sacrum.bezierCurveTo(-.50,1.49,-.24,1.52,0,1.50);
  sacrum.bezierCurveTo(.26,1.52,.46,1.49,.57,1.29);
  sacrum.bezierCurveTo(.43,.98,.28,.66,.114,.273);
  sacrum.bezierCurveTo(.06,.17,-.052,.17,-.114,.273);
  sacrum.bezierCurveTo(-.275,.63,-.409,.97,-.565,1.31);
  const sacrumMesh=new T.ExtrudeGeometry(sacrum,{depth:.19,bevelEnabled:true,bevelThickness:.076,bevelSize:.046,bevelSegments:3,curveSegments:24});
  const sp=sacrumMesh.attributes.position;
  for(let i=0;i<sp.count;i++) sp.setZ(i,sp.getZ(i)-.735+.3*(Math.max(0,sp.getY(i)-.18)/1.32)**1.9);
  sacrumMesh.computeVertexNormals();
  mesh(sacrumMesh,sacral,pelvis);
  for(let i=0;i<4;i++){
    const y=1.22-i*.20;
    const x=.24-i*.036;
    const z=-.545+.3*((y-.18)/1.32)**1.9;
    for(const d of [-1,1]) ovoid(d*x,y,z+.072,.052,.045,.026,cavities,pelvis);
    if(i<3) tube([[-x*.73,y-.11,z+.077],[0,y-.128,z+.09],[x*.73,y-.11,z+.077]],.012,cort,pelvis);
  }
  const coccyx=new T.Group();
  pelvis.add(coccyx);
  tube([[0,.22,-.56],[0,.08,-.50],[0,-.035,-.45]],.038,sacral,coccyx);
  for(const [y,z,w] of [[.178,-.547,.060],[.100,-.514,.051],[.027,-.480,.043],[-.026,-.452,.033]]){
    ovoid(0,y,z,w,.045,w*.69,sacral,coccyx);
  }
  const lowerSpine=new T.Group();
  pelvis.add(lowerSpine);
  for(const [i,y] of [1.788,2.127,2.466,2.805,3.144].entries()){
    const z=-.405+i*.056;
    vertebra(y,z,.955+i*.02,'lumbar',lowerSpine);
    ovoid(0,y-.170,z+.238,.257,.057,.213,disc,lowerSpine);
  }
  return {pelvis,lowerSpine,staticFemurs,coccyx};
}
