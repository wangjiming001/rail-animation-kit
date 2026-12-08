export const caveParts={plank:'side-retaining-wall',rock:'irregular-rock-vault'};
export function validateCaveAssets(value){
 for(const [k,layer] of Object.entries(caveParts)){
  const m=value?.[k];
  if(m?.file!=='native-mine/cave-'+k+'.svg'||m.layer!==layer||!/^[a-f0-9]{64}$/.test(m.sha256))
    throw Error('矿洞必须复用已存 SVG 图层：'+layer+'，不能换回临时画法');
 }
 return value;
}
