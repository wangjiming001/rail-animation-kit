import type {Outfit} from './rail-kit/toon';

type HeadArt=NonNullable<Outfit['frontHead']>;
type Point=HeadArt['contour'][number];

function roundCorners(points:Point[]):Point[]{
  const blend=([x,y]:Point,[u,v]:Point,t:number):Point=>[x+(u-x)*t,y+(v-y)*t];
  return points.flatMap((point,index)=>{
    const entry=blend(point,points.at(index-1)!, .26);
    const exit=blend(point,points[(index+1)%points.length], .26);
    return Array.from({length:5},(_,step)=>{
      const t=step/4;
      return blend(blend(entry,point,t),blend(point,exit,t),t);
    });
  }).map(([x,y])=>[x/100,y/100]);
}

function headArt(outline:Point[],draw:(g:CanvasRenderingContext2D,state:Parameters<HeadArt['features']>[5])=>void):HeadArt{
  return {
    contour:roundCorners(outline),
    features(pen,x,y,width,height,state){
      const [px,py]=pen.P(x,y);
      const g=pen.g;
      g.save();
      g.translate(px,py);
      g.rotate(pen.rot?.[0]??0);
      g.scale(width/100,height/100);
      g.lineCap='round';
      g.lineJoin='round';
      draw(g,state);
      g.restore();
    },
  };
}

const ink='#281e2c';
function line(g:CanvasRenderingContext2D,d:string,weight:number,color=ink){
  g.strokeStyle=color;
  g.lineWidth=weight;
  g.stroke(new Path2D(d));
}
function oval(g:CanvasRenderingContext2D,x:number,y:number,rx:number,ry:number,color=ink,outline=0){
  g.beginPath();
  g.ellipse(x,y,rx,ry,0,0,Math.PI*2);
  g.fillStyle=color;
  g.fill();
  if(outline){g.strokeStyle=ink;g.lineWidth=outline;g.stroke();}
}

export const cabinFaces={
  captain:headArt([[-48,-16],[-43,-37],[-20,-49],[19,-48],[41,-38],[48,-15],[46,14],[31,36],[11,48],[-18,47],[-40,32],[-50,9]],(g,{lid,look})=>{
    line(g,'M-28 -11 Q-21 -12 -11 -7 M6 -9 L22 -13',3.8);
    line(g,'M-25 0 Q-19 3 -10 2 M6 0 Q13 1 22 -2',2.7);
    if(lid<.7){
      oval(g,-17+4*look,4,2.8,4.0);
      oval(g,14+4*look,3,2.6,3.8);
    }
    line(g,'M-3 14 L2 17',1.8,'#95838d');
    line(g,'M-12 28 Q-3 21 8 25 L14 27',2.8);
  }),
  rookie:headArt([[-41,-25],[-30,-43],[-7,-51],[18,-47],[37,-35],[44,-13],[44,10],[31,31],[12,44],[-7,48],[-30,36],[-44,17],[-47,-4]],(g,{lid,look,expression})=>{
    const surprised=expression==='aha';
    line(g,surprised?'M-30 -19 Q-24 -24 -16 -21 M3 -24 Q12 -29 22 -21':'M-28 -14 Q-21 -19 -14 -16 M4 -19 Q12 -22 22 -16',2.8);
    if(lid>=.7){
      line(g,'M-27 1 Q-21 5 -13 1 M4 -1 Q12 3 20 -1',2.4);
    }else{
      oval(g,-21,1,7,surprised?10:8,'#fffaf4',2.4);
      oval(g,12,-2,8,surprised?11:9,'#fffaf4',2.4);
      oval(g,-20+3*look,3,2.6,3.6);
      oval(g,13+3*look,0,3.0,4.1);
    }
    if(surprised){
      oval(g,-3,25,6,7.2);
      oval(g,-4,28,2.7,1.9,'#9b5d69');
    }else line(g,'M-7 25 Q-1 21 6 24',2.5);
  }),
  navigator:headArt([[-44,-18],[-37,-39],[-16,-48],[19,-45],[37,-32],[44,-10],[43,15],[31,34],[12,43],[-9,50],[-27,44],[-44,22],[-49,1]],(g,{lid,look})=>{
    line(g,'M-28 -8 L-13 -10 M4 -16 Q12 -22 24 -16',3.2);
    if(lid>=.7){
      line(g,'M-25 1 Q-19 5 -11 2 M5 -1 Q12 2 20 -2',2.7);
    }else{
      line(g,'M-27 0 L-11 0 M5 -2 Q14 -4 22 -2',2.8);
      oval(g,-21+3*look,3,2.5,3.6);
      oval(g,10+3*look,1,2.5,4);
    }
    line(g,'M-11 24 Q-2 27 3 25 L10 20',2.7);
    line(g,'M16 19 L17 23',1.5,'#93828e');
  }),
} satisfies Record<string,HeadArt>;
