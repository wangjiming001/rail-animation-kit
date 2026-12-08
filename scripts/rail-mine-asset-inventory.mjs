// Register the actual layered pan already in the creator's asset library.
import fs from 'node:fs';
import path from 'node:path';
const [root,out]=process.argv.slice(2);
if(!root||!out)throw Error('用法：node scripts/rail-mine-asset-inventory.mjs <道具资产库> <输出库存.json>');
const x=JSON.parse(fs.readFileSync(path.join(root,'道具索引.json'),'utf8')).find(x=>x.id==='r-mine-pan');
const layers=['bowl','surface-speckle','recess'];
if(!x||!layers.every(l=>x.layers?.includes(l)))throw Error('已蒸馏的盘底缺层，不得标记可直接使用');
const svg=fs.readFileSync(path.join(root,x.asset),'utf8');
if(!layers.every(l=>svg.includes(`id="${l}"`)))throw Error('盘底图层与索引不符');
const file='native-mine/r-mine-pan.svg';
fs.mkdirSync('public/native-mine',{recursive:true});
fs.writeFileSync(path.join('public',file),svg);
fs.writeFileSync(out,JSON.stringify({library:[{id:x.id,family:'pan-interior',views:['medium','overhead','detail'],actions:['tilt','release','particle-reveal'],file,layers}],assemblies:[],drawings:[]},null,2)+'\n');
