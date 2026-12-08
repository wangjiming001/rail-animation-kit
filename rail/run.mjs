import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
const keys=['brief','library','out','piper','voice-model','director'];
const {values}=parseArgs({options:Object.fromEntries(keys.map(k=>[k,{type:'string'}]))});
if(keys.some(k=>!values[k])) throw Error('使用 --brief --library --out --piper --voice-model --director 指定输入');
function run(cmd,args){
 const r=spawnSync(cmd,args,{stdio:'inherit'});
 if(r.error)throw r.error;
 if(r.status!==0)process.exit(r.status??1);
}
const at=(x)=>fileURLToPath(new URL(x,import.meta.url));
run('python',[at('./prepare.py'),...keys.flatMap(k=>['--'+k,values[k]])]);
run(process.execPath,[at('./render.mjs'),values.out]);
