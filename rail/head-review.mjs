export const visualFrames=[0,24,39,46,47,57,82];
export function reviewHead(trace,frames=visualFrames){
 return frames.map(f=>{
  const x=trace.get(f);
  if(!x)throw Error(`HEAD_REVIEW: 缺风险帧 F${f}`);
  if(!(Number.isFinite(x.headWidth)&&Number.isFinite(x.headDepth)&&x.headWidth>0&&x.headDepth/x.headWidth>=.42&&Number.isFinite(x.volume)&&x.volume>.025))
   throw Error(`HEAD_REVIEW: F${f} 头部无足够实体厚度，禁止出片`);
  if(!(x.neckGap<=.22))throw Error(`HEAD_REVIEW: F${f} 头颈连接异常，禁止出片`);
  if(!Array.isArray(x.headCenter)||x.headCenter.length!==3||!x.headCenter.every(Number.isFinite)||Math.max(Math.abs(x.headCenter[0]),Math.abs(x.headCenter[1]))>.84)
   throw Error(`HEAD_REVIEW: F${f} 头部不在可核范围`);
  return x;
 });
}
