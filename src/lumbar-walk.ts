import * as T from 'three';
import {buildLumbarPelvis, tube} from './anatomy-models';
import {ctex} from './rail-kit/paint';
import {bodySide, Pen, type Outfit, type SideOpts} from './rail-kit/toon';

const width=432, height=768, viewWidth=374, viewHeight=228;
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setSize(viewWidth,viewHeight);
renderer.toneMapping=T.NeutralToneMapping;
const scene=new T.Scene();
scene.background=new T.Color('#1a3442');
const camera=new T.OrthographicCamera(-1,1,1,-1,.1,40);
const key=new T.DirectionalLight('#ffe9c9',3.1);
key.position.set(-3.0,5.0,-5.2);
const rim=new T.DirectionalLight('#94dfe9',1.42);
rim.position.set(4.2,2.7,2.4);
scene.add(key,rim,new T.HemisphereLight('#fbf4e6','#6d8299',1.35));

const {pelvis,lowerSpine,staticFemurs}=buildLumbarPelvis();
for (const femur of staticFemurs) femur.visible=false;
scene.add(pelvis);
const muscleMat=new T.MeshStandardMaterial({color:'#e6ac65',emissive:'#7f361f',roughness:.78,transparent:true});
const bands=new T.Group();
lowerSpine.add(bands);
for (const side of [-1,1]) {
  for (const [index,y] of [1.46,1.8,2.14,2.48,2.81].entries()) {
    const z=-.81+index*.044;
    tube([[side*.46,y,z],[side*.32,y+.17,z-.13],[side*.17,y+.35,z-.12]],.061,muscleMat,bands);
    tube([[side*.37,y+.025,z-.025],[side*.26,y+.19,z-.16],[side*.14,y+.30,z-.13]],.036,muscleMat,bands);
  }
}

const paper=ctex('lumbar-editorial-background',width,height,(g,random)=>{
  const gradient=g.createLinearGradient(0,0,width,height);
  gradient.addColorStop(0,'#152732');gradient.addColorStop(.55,'#10202c');gradient.addColorStop(1,'#132c38');
  g.fillStyle=gradient;g.fillRect(0,0,width,height);
  for(let i=0;i<3600;i++){
    g.fillStyle=i%3?'rgba(131,215,228,.028)':'rgba(246,215,163,.038)';
    g.fillRect(random()*width,random()*height,1.3,1.3);
  }
});
const output=document.createElement('canvas');
output.width=width;output.height=height;
document.body.append(output);
const ctx=output.getContext('2d')!;

const sea='#8ce0dd',gold='#ffca8f',white='#fff5e9',soft='#bad3db';
function text(value:string,x:number,y:number,size:number,color:string,weight=600){
  ctx.font=`${weight} ${size}px "Noto Sans CJK SC", sans-serif`;
  ctx.fillStyle=color;ctx.fillText(value,x,y);
}
function arrow(x:number,y:number,dir:number,color:string){
  ctx.strokeStyle=color;ctx.lineWidth=2.4;ctx.lineCap='round';ctx.lineJoin='round';
  ctx.beginPath();ctx.moveTo(x-dir*14,y);ctx.lineTo(x+dir*16,y);
  ctx.moveTo(x+dir*9,y-6);ctx.lineTo(x+dir*16,y);ctx.lineTo(x+dir*9,y+6);ctx.stroke();
}
const ease=(x:number)=>T.MathUtils.smoothstep(x,0,1);
const mix=T.MathUtils.lerp;
const angles=[.52,.52,.10,.10];
const ends=[.52,.10,.10,.43];
const spans=[5.0,5.0,3.34,4.75];
const endSpans=[4.85,4.41,3.06,5.03];
type CameraCue={size:'wide'|'medium'|'close'|'detail';move:'hold'|'push'|'pull'|'pan'|'track'|'orbit'};
const motionLabels:Record<CameraCue['move'],string>={hold:'定机位',push:'推近',pull:'拉回',pan:'横移',track:'跟拍',orbit:'环绕'};

const walker:Outfit={jacket:'#6fb5a1',pants:'#a4a9c1',boots:'#e6d4ae',buttons:'#eee3b3',hat:'cap',cap:'#da915d',skin:'#fff1e3'};
const gaitScale=.173;
const halfStride=113;
const stance=.60;
const travelPerCycle=2*halfStride*gaitScale/stance;

function walkPose(progress:number,direction:number):NonNullable<SideOpts['staged']>{
  function foot(offset:number) {
    const phase=(progress+offset)%1;
    if(phase<stance){
      const contact=phase/stance;
      const pitch=direction===-1?23:-18;
      return {x:direction*halfStride*(1-2*contact),lift:0,pitch:pitch*(1-ease(contact/.30))-.8*pitch*ease((contact-.70)/.30)};
    }
    const swing=(phase-stance)/(1-stance);
    return {x:direction*halfStride*(2*ease(swing)-1),lift:57*Math.sin(Math.PI*swing),pitch:direction*(13-29*ease(swing))};
  }
  return {hipDrop:12+10*Math.cos(progress*4*Math.PI),lean:direction===1?5:1,near:foot(0),far:foot(.5)};
}

function drawWalker(y:number,backward:boolean,t:number){
  const direction=backward?-1:1;
  const cycle=ease((t-.03)/.88);
  const x=216+direction*(cycle-.5)*travelPerCycle;
  const ground=y+186;
  const stage=ctx.createLinearGradient(0,y,0,y+viewHeight);
  stage.addColorStop(0,'#224451');stage.addColorStop(1,'#18333e');
  ctx.fillStyle=stage;ctx.fillRect(28,y,viewWidth,viewHeight);
  ctx.strokeStyle='#587680';ctx.lineWidth=1.25;
  ctx.beginPath();ctx.moveTo(67,ground);ctx.lineTo(365,ground);ctx.stroke();
  for(let marker=80;marker<=352;marker+=34){
    ctx.beginPath();ctx.moveTo(marker,ground+5);ctx.lineTo(marker,ground+11);ctx.stroke();
  }
  ctx.fillStyle='#132631aa';ctx.beginPath();ctx.ellipse(x,ground+1,22,4,0,0,2*Math.PI);ctx.fill();
  ctx.save();
  ctx.translate(x-300*gaitScale,ground-975*gaitScale);
  ctx.scale(gaitScale,gaitScale);
  bodySide(new Pen(ctx),walker,{seed:21,mode:'stand',expr:'neutral',staged:walkPose(cycle+.002,direction),blink:t>.18&&t<.22});
  ctx.restore();
  if(t>.72){
    const highlight=ease((t-.72)/.20);
    ctx.strokeStyle=backward?gold:sea;
    ctx.globalAlpha=highlight*.85;ctx.lineWidth=1.7;
    ctx.beginPath();ctx.arc(x-8,ground-61,11+4*highlight,0,Math.PI*2);ctx.stroke();
    ctx.globalAlpha=1;
  }
}

function anatomyView(backward:boolean,shot:number,t:number,seconds:number,cue?:CameraCue){
  const index=shot-1;
  const move=ease(t);
  let angle=mix(angles[index],ends[index],move);
  let span=mix(spans[index],endSpans[index],move);
  let aim=shot===3?2.17:shot===4?mix(1.86,1.23,move):1.19;
  let targetX=0;
  if(cue){
    span={wide:5.4,medium:4.65,close:3.9,detail:3.2}[cue.size];
    aim=cue.size==='detail'?2.12:cue.size==='close'?1.56:1.22;
    angle=shot===2?.48:.17;
    switch(cue.move){
      case 'orbit': angle=mix(.63,.10,move); break;
      case 'push': span*=mix(1.08,.91,move); break;
      case 'pull': span*=mix(.91,1.10,move); break;
      case 'pan': targetX=mix(-.26,.26,move); break;
      case 'track': targetX=.12*Math.sin(seconds*Math.PI*2/1.48); break;
    }
  }
  camera.left=-span*viewWidth/viewHeight/2;camera.right=-camera.left;
  camera.top=span/2;camera.bottom=-camera.top;
  camera.position.set(Math.sin(angle)*9,aim+1.24,-Math.cos(angle)*9);
  camera.lookAt(targetX,aim,-.26);
  camera.updateProjectionMatrix();

  const phase=seconds*Math.PI*2/1.48+(backward?.40:0);
  const sway=Math.sin(phase), step=Math.sin(2*phase);
  pelvis.rotation.set(.035*step,(backward?-.048:.057)*sway,.048*sway);
  pelvis.position.y=.026*Math.cos(2*phase);
  lowerSpine.rotation.set((backward?-.023:.023)*step,-.026*sway,-.036*sway);
  const reveal=shot===1?0:shot===2?ease((t-.30)/.62):shot===3?1:1-ease(t);
  bands.visible=reveal>.005;
  muscleMat.color.set(backward?'#e9a063':'#67c6c8');
  muscleMat.emissive.set(backward?'#9c4927':'#24565a');
  muscleMat.opacity=reveal*(backward?.93:.61);
  muscleMat.emissiveIntensity=(backward?.62:.26)+.16*(.5+.5*Math.cos(phase));
  renderer.render(scene,camera);
}

function panel(y:number,backward:boolean,shot:number,t:number,seconds:number,cue?:CameraCue){
  const tone=backward?gold:sea;
  const x=28;
  ctx.save();
  ctx.beginPath();ctx.roundRect(x,y,viewWidth,viewHeight,16);ctx.clip();
  if(shot===1) {
    if(cue){
      const move=ease(t);
      let zoom={wide:1,medium:1.07,close:1.12,detail:1.12}[cue.size];
      if(cue.move==='push') zoom*=mix(1,1.09,move);
      if(cue.move==='pull') zoom*=mix(1.09,1,move);
      const shift=cue.move==='pan'?mix(12,-12,move):cue.move==='track'?(backward?1:-1)*14*move:0;
      ctx.translate(216, y+viewHeight/2);
      ctx.scale(zoom,zoom);
      ctx.translate(-216+shift,-y-viewHeight/2);
    }
    drawWalker(y,backward,t);
  }
  else {
    anatomyView(backward,shot,t,seconds,cue);
    ctx.drawImage(renderer.domElement,x,y);
  }
  ctx.restore();
  ctx.strokeStyle='#41616e';ctx.lineWidth=1;
  ctx.beginPath();ctx.roundRect(x,y,viewWidth,viewHeight,16);ctx.stroke();
  const label=backward?'倒着走':'向前走';
  ctx.fillStyle='#163039';ctx.beginPath();ctx.roundRect(x+12,y+10,95,29,10);ctx.fill();
  text(label,x+23,y+31,16,tone,700);
  arrow(370,y+25,backward?-1:1,tone);
}

function drawLumbar(shot:number,t:number,seconds:number,cue?:CameraCue){
  ctx.drawImage(paper.image,0,0,width,height);
  text('倒着走，腰背怎么发力？',28,60,31,white,800);
  const contexts=['同一个人 · 两种方向','切到腰背 · 看见发力区域','推近腰椎 · 深层稳定肌群','回到全貌 · 研究发现'];
  const subjects=['两种走法','腰椎与骨盆','深层稳定肌群','研究发现'];
  const context=cue?`${motionLabels[cue.move]} · ${subjects[shot-1]}`:contexts[shot-1];
  text(context,29,93,17,soft);
  panel(119,false,shot,t,seconds,cue);
  panel(364,true,shot,t,seconds,cue);
  const notes=[
    ['两组人物都面向右边','往前走与往后走，由实际位移区分。'],
    ['方向一变，肌肉参与方式也变了','青色和金色标出腰背两侧的示意区域。'],
    ['倒走时，一些深层稳定肌参与更多','亮度变化用来提示参与方式。'],
    t<.58?['小研究观察到训练后的当下改善','研究对象为特定类型的慢性腰痛患者。']:['长期效果仍需研究','研究来源 · Chan 等，PLOS ONE 2025'],
  ];
  text(notes[shot-1][0],28,640,20,white,800);
  text(notes[shot-1][1],28,673,15,soft);
  ctx.fillStyle='#3a5b67';ctx.fillRect(28,696,376,1);
  text('动作与肌肉高亮为示意',28,727,14,soft);
}

Object.assign(window,{drawLumbar});
