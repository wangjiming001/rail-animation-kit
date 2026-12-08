// Stage the already-derived costume and expression sequence; never borrow another character's files silently.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {minerIdentity,validateMinerBinding} from '../upstream/claude-shorts-skills/skills/cartoon-3d-short/templates/rail/mine-character.mjs';
const [source,library,out]=process.argv.slice(2);
if(!source||!library||!out)throw Error('用法：node scripts/rail-stage-mine-character.mjs <矿工已校服装表情目录> <人物资产库> <输出角色绑定.json>');
const libraryRole=JSON.parse(fs.readFileSync(path.join(library,'角色索引.json'),'utf8')).characters.find(x=>x.id===minerIdentity.sourceActor);
if(!libraryRole?.layers?.includes('outfit'))throw Error('原矿工衣服未在人物资产库登记');
const body=fs.readFileSync(path.join(source,'body.svg'),'utf8');
const base=fs.readFileSync(path.join(library,libraryRole.asset),'utf8');
const paths=s=>[...s.matchAll(/\bd="([^"]+)"/g)].map(x=>x[1]);
const shape=paths(body);
if(!shape.length||!shape.every(x=>paths(base).includes(x)))throw Error('提供的衣服不是库矿工的轮廓');
function stage(name,stem,layer) {
 const data=fs.readFileSync(path.join(source,name));
 if(!data.toString().includes(`id="${layer}"`))throw Error('文件缺少已登记的人物图层：'+layer);
 const file='native-mine/'+stem+'.svg';
 fs.mkdirSync('public/native-mine',{recursive:true});
 fs.writeFileSync(path.join('public',file),data);
 return {file,sha256:createHash('sha256').update(data).digest('hex')};
}
const clothing={...stage('body.svg','miner-v2-costume','outfit'),source:libraryRole.id,mode:'reuse-recolor'};
const expressions=Array.from({length:13},(_,i)=>({...stage('head-'+i+'.svg','miner-v2-expression-'+i,'expression'),index:i}));
const binding=validateMinerBinding({id:minerIdentity.id,version:minerIdentity.version,rig:minerIdentity.rig,clothing,expressionSource:'r25-mine-worker:expression-skill',expressions});
fs.writeFileSync(out,JSON.stringify(binding,null,2)+'\n');
