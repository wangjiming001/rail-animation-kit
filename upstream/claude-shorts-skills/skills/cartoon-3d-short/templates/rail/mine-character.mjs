// Native Rail character build. These IDs describe the three visible parts and their provenance.
export const minerIdentity = {
 id:'r25-mine-worker-sifting', version:2, sourceActor:'r25-mine-worker',
 reference:{video:'TRUkQ1wbV2E',seconds:28},
 rig:'mine.miner-volume.v2', head:{skin:'#fcf5eb',profile:'soft-tapered-cheek'},
 hat:{crown:'#242430',brim:'#191820',badge:'#dcd7cd'},
 glasses:{frame:'#2b2530',radius:.124,tube:.016,eyeX:.196,y:1.984,z:.309},
 scope:'native-mine-sift'
};
const svg = /^native-mine\/[a-z][a-z0-9-]*\.svg$/;
const digest=/^[a-f0-9]{64}$/;
export function validateMinerBinding(bind) {
 const valid=x=>x && svg.test(x.file) && digest.test(x.sha256);
 if(!bind||bind.id!==minerIdentity.id||bind.version!==minerIdentity.version||bind.rig!==minerIdentity.rig
   ||bind.clothing?.source!==minerIdentity.sourceActor||bind.clothing?.mode!=='reuse-recolor'||!valid(bind.clothing)
   ||bind.expressionSource!=='r25-mine-worker:expression-skill'||!Array.isArray(bind.expressions)||bind.expressions.length!==13
   ||!bind.expressions.every((x,i)=>x.index===i&&valid(x))
   ||new Set([bind.clothing.file,...bind.expressions.map(x=>x.file)]).size!==14)
  throw Error('摇盘矿工缺少有效的衣服或表情绑定，不得临时换人');
 return bind;
}
export function verifyMinerFrames(binding,frames,first,last){
 validateMinerBinding(binding);
 if(frames.length!==last-first+1)throw Error('人物素材核验缺帧');
 for(let i=0;i<frames.length;i++){
  const f=frames[i], part=f.assetUse?.character;
  const fail=()=>{throw Error(`人物 F${i+first} 没有实际使用指定部件，禁止交付`);};
  if(f.frame!==i+first||part?.id!==binding.id||part?.rig!==binding.rig)fail();
  if(f.view==='hands'){
    if(part.visibility!=='hands-only'||part.head!==false||part.hands!==2)fail();
  }else{
    if(part.visibility!=='full'||part.clothing!==binding.clothing.sha256||part.expression!==binding.expressions[f.expression]?.sha256
       ||part.head!==true||part.hat!==true||part.glasses!==2||part.hands!==2)fail();
  }
 }
}
