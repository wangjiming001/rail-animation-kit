import * as T from "three";

// Components adapted from the cave kit's wall thickness, recess, timbers and practical-light rules.
// This builds actual solids in one world. No original frames are projected into the set.
export function buildSiftCave(parent:T.Group, layout:any, plankLayer:T.Texture, rockLayer:T.Texture){
 const g=new T.Group();g.name='set.cave_recess/sift-gallery';parent.add(g);
 const b=(w:number,h:number,d:number,x:number,y:number,z:number,m:T.Material)=>{
  const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);g.add(o);o.castShadow=true;o.receiveShadow=true;return o;
 };
 let seed=37;const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 if(!plankLayer?.userData.assetDigest||!rockLayer?.userData.assetDigest)throw Error('原 Rail 没有接到现成矿洞 SVG 图层');
 const wood=(color:string)=>new T.MeshLambertMaterial({color,map:plankLayer});
 const rockM=['#b58e73','#c3a086','#cfaa8f','#917b67','#d2b093'].map(color=>new T.MeshLambertMaterial({color,map:rockLayer,flatShading:true,emissive:'#694732',emissiveIntensity:.27}));
 const [wallX,zFront,zBack]=layout.retainingWall;
 const retaining=new T.Group();retaining.name='thick-wood-retaining-wall';retaining.position.set(wallX,0,(zBack+zFront)/2);g.add(retaining);
 const depth=zFront-zBack;
 const backing=b(.29,3.55,depth,0,1.78,0,rockM[0]);retaining.add(backing);
 for(let i=0;i<11;i++){
  const y=.17+i*.273;
  for(let s=0;s<2;s++){
   const z=-depth*.25+s*depth*.5, plank=b(.16,.251,depth*.5-.026,.20,y,z,wood(['#9e6338','#b2814f','#a06e43','#bd8651','#86532d'][(i+s)%5]));
   retaining.add(plank);plank.rotation.x=(random()-.5)*.006;
   const visibleFace=b(.118,.251,depth*.5-.035,-.198,y,z,wood(['#9e6338','#b2814f','#a06e43','#bd8651','#86532d'][(i+s)%5]));
   retaining.add(visibleFace);visibleFace.position.z+=.008*(i%3);

  }
 }
 for(const z of [-depth*.47,depth*.15,depth*.48]){
  const beam=b(.29,3.33,.25,.245,1.67,z,wood('#855931'));retaining.add(beam);
  retaining.add(b(.17,3.33,.23,-.278,1.67,z,wood('#8f603b')));
 }
 const roof=new T.Group();roof.name='irregular-rock-roof';roof.position.y=layout.roofY;g.add(roof);
 for(let i=0;i<17;i++){
  const x=-3.4+(i%5)*1.55,z=2.4-Math.floor(i/5)*2.8+random()*.5;
  const o=new T.Mesh(new T.DodecahedronGeometry(1,1),rockM[i%rockM.length]);
  o.position.set(x,.12+random()*.40,z);o.scale.set(1.26,.58+random()*.40,2.02);
  o.rotation.set(random()*.4,random()*2,random()*.45);o.receiveShadow=true;
  roof.add(o);
 }
 const [x,z]=layout.opening;
 const portals=new T.Group();portals.name='open-receding-timber-gallery';portals.position.set(x,0,z);g.add(portals);
 for(let i=0;i<3;i++){
  const zz=-i*1.45,w=1.63-i*.12,h=2.85-i*.12;
  for(const side of [-1,1]){
    const sidePost=b(.234,h,.28,side*w/2,h/2,zz,wood(i===0?'#ad7b4a':'#6c4b33'));portals.add(sidePost);
  }
  const top=b(w+.45,.23,.34,0,h,zz,wood(i===0?'#b48755':'#6c4b33'));portals.add(top);
 }
 for(const side of [-1,1]){
  const flank=b(side<0?1.6:1.4,3.45,4.4,side*1.57,1.65,-1.7,rockM[side<0?1:3]);portals.add(flank);
 }
 const end=b(1.85,3.12,.30,0,1.55,-4.48,rockM[3]);portals.add(end);
 for(let i=0;i<10;i++){
  const tie=b(.84,.036,.13,0,.016,.56-.47*i,wood('#68472d'));portals.add(tie);
 }
 for(const dx of [-.28,.28]){
  const rail=b(.041,.043,5.1,dx,.043,-1.83,new T.MeshLambertMaterial({color:'#746250'}));portals.add(rail);
 }
 const wallWash=new T.PointLight('#f4c794',4.7,4,1.7);
 wallWash.position.set(wallX-.9,2.35,zFront+.65);g.add(wallWash);
 const vaultBounce=new T.PointLight('#ffd6a1',8.1,6,1.65);
 vaultBounce.position.set(.24,2.29,1.18);g.add(vaultBounce);
 const farBounce=new T.PointLight('#f7c289',4.4,5,1.60);
 farBounce.position.set(x+.29,1.88,z-2.25);g.add(farBounce);
 const floorLight=layout.lantern;
 const lamp=new T.Group();lamp.name='ground-lantern';lamp.position.fromArray(floorLight);g.add(lamp);
 for(const [r,h,y,c] of [[.131,.055,.028,'#3d392c'],[.091,.050,.264,'#5f6253']] as [number,number,number,string][]){
  const o=new T.Mesh(new T.CylinderGeometry(r,r*1.045,h,28),new T.MeshLambertMaterial({color:c}));
  o.position.y=y;lamp.add(o);
 }
 const globe=new T.Mesh(new T.SphereGeometry(.097,24,16),new T.MeshBasicMaterial({color:'#f7dc99'}));globe.scale.set(.77,1.22,.77);globe.position.y=.142;lamp.add(globe);
 for(const x of [-.103,.103]){
  const stem=new T.Mesh(new T.CylinderGeometry(.009,.009,.24,10),new T.MeshLambertMaterial({color:'#585447'}));
  stem.position.set(x,.145,0);lamp.add(stem);
 }
 const handle=new T.Mesh(new T.TorusGeometry(.118,.009,10,32,Math.PI),new T.MeshLambertMaterial({color:'#665e47'}));handle.position.y=.245;lamp.add(handle);
 // Ground practical plus local overhead bounce: one pool and coherent, hard shadow directions.
 const glow=new T.PointLight('#ffe1a2',3.2,1.7,2);glow.position.set(0,.175,0);lamp.add(glow);
 const focus=new T.SpotLight('#fff0d1',59,8,.53,.13,1.65);
 focus.position.fromArray(layout.keyPosition);focus.target.position.fromArray(layout.keyTarget);
 focus.castShadow=true;focus.shadow.mapSize.set(2048,2048);focus.shadow.bias=-.00014;focus.shadow.normalBias=.012;
 focus.shadow.camera.near=.20;focus.shadow.camera.far=8;g.add(focus,focus.target);
 return {g,retaining,roof,portals,lamp,focus,usedMaterials:()=>{
  const used=(group:T.Group,map:T.Texture)=>{
   let bound=false; group.traverse(o=>{const m=o as T.Mesh;if(m.isMesh&&m.visible&&(m.material as T.MeshLambertMaterial)?.map===map)bound=true;});
   return bound?map.userData.assetDigest:null;
  };
  return {plank:used(retaining,plankLayer),rock:used(roof,rockLayer)};
 }};
}
