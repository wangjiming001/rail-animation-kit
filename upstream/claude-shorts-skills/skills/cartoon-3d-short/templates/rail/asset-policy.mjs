// One priority order for compatible, inventoried assets. Files are checked again by the render entry.
const token = x => typeof x==='string' && /^[a-z0-9][a-z0-9._-]*$/i.test(x);
const err = (need, message) => Error(`Rail 素材 [${need.key}]：${message}`);
const supported = (x, need) => need.views.every(v=>x.views?.includes(v))
 && need.actions.every(a=>x.actions?.includes(a));
const file = x=>typeof x==='string' && /^native-mine\/[a-z0-9][a-z0-9._/-]*\.svg$/i.test(x)
 && !x.split('/').some(y=>!y||y==='.'||y==='..');
const part = x => x && file(x.file) && Array.isArray(x.layers) && x.layers.length>0 && x.layers.every(token)
 && new Set(x.layers).size===x.layers.length && x.layers.every(y=>y!=='contents');
const covers = (parts, slots) => slots.every(s=>parts.some(x=>x.layers.includes(s)));
export const minePanSurface = {key:'panSurface',family:'pan-interior',views:['medium','overhead','detail'],
 actions:['tilt','release','particle-reveal'],slots:['bowl','surface-speckle','recess']};
export function resolveAsset(need, inventory) {
 if(!inventory || !Array.isArray(inventory.library) || !Array.isArray(inventory.assemblies) || !Array.isArray(inventory.drawings))
   throw err(need,'请提供当前素材索引，不能跳过查库');
 const matching = x=>x?.family===need.family && token(x.id) && supported(x,need);
 const library = inventory.library;
 const ids=new Set();
 for(const x of [...library,...inventory.assemblies,...inventory.drawings]){
   if(!token(x?.id)||ids.has(x.id))throw err(need,'素材或配方编号无效或重复');
   ids.add(x.id);
 }
 const out = (mode,id,parts)=>({key:need.key,mode,id,parts});
 const asPart = x=>({id:x.id,file:x.file,layers:[...x.layers]});
 const direct=library.find(x=>matching(x)&&part(x)&&covers([x],need.slots));
 if(direct)return out('reuse',direct.id,[asPart(direct)]);
 for(const recipe of inventory.assemblies){
   if(!matching(recipe)||!Array.isArray(recipe.parts)||recipe.parts.length<2)continue;
   const parts=recipe.parts.map(id=>library.find(x=>x.id===id));
   if(new Set(recipe.parts).size!==parts.length||!parts.every(part)||!covers(parts,need.slots))continue;
   return out('assemble',recipe.id,parts.map(asPart));
 }
 const redrawn=inventory.drawings.find(x=>matching(x)&&part(x)&&covers([x],need.slots));
 if(redrawn)return out('redraw',redrawn.id,[asPart(redrawn)]);
 throw err(need,'库里没有适用件，也没有合格拼装配方；请先画好缺件并登记，再出片');
}
export const sameAsset = (a,b) => JSON.stringify(a)===JSON.stringify(b);
export function verifyAssetFrames(expected, frames, start, end) {
 const need={key:expected.key};
 if(frames.length!==end-start+1)throw err(need,'出片缺少逐帧使用记录');
 for(let i=0;i<frames.length;i++){
  const f=frames[i];
  if(f.frame!==i+start || !sameAsset(f.assetUse?.[expected.key],expected))
    throw err(need,`F${i+start} 未在实际材质中使用选定素材，禁止交付`);
 }
}
