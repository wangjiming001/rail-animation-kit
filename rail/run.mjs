import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
import {analyzeStory} from './ai-director.mjs';
import {checkPerformance} from './performance.mjs';

const keys=['brief','library','out','piper','voice-model','director'];
const {values}=parseArgs({options:{...Object.fromEntries([...keys,'prepared','baseline','change','reference','story','performance-plan'].map(k=>[k,{type:'string'}])),'check-only':{type:'boolean'}}});
const at=x=>fileURLToPath(new URL(x,import.meta.url));
function run(cmd,args){
 const r=spawnSync(cmd,args,{stdio:'inherit'});
 if(r.error)throw r.error;
 if(r.status!==0)process.exit(r.status??1);
}
if(values.story&&values['performance-plan'])throw Error('AI 剧情输入和已有 AI 表演计划不能同时传');
if(values.story&&(!process.env.OPENAI_API_KEY||!process.env.RAIL_DIRECTOR_MODEL))throw Error('未配置 AI 导演服务，未回退旧动作；Dot 可提交分析好的表演计划。');
if(values.prepared){
 if(keys.some(k=>values[k]))throw Error('已有分镜目录与新稿参数不能混用');
}else{
 if(keys.some(k=>!values[k]))throw Error('用 --brief --library --out --piper --voice-model --director 指定输入，或用 --prepared 指定已有分镜目录。不会退回旧模板。');
 if(fs.existsSync(values.out)&&fs.readdirSync(values.out).length)throw Error('请使用新的输出目录，保留上一版供对照');
 run('python',[at('./prepare.py'),...keys.flatMap(k=>['--'+k,values[k]])]);
}
const folder=path.resolve(values.prepared??values.out);
if(values.story||values['performance-plan']){
 const f=path.join(folder,'shot-plan.json');const plan=JSON.parse(fs.readFileSync(f,'utf8'));
 plan.performance=values.story?await analyzeStory(values.story,plan):JSON.parse(fs.readFileSync(values['performance-plan'],'utf8'));
 checkPerformance(plan);
 const temp=f+'.new';fs.writeFileSync(temp,JSON.stringify(plan,null,2)+'\n');fs.renameSync(temp,f);
}
run(process.execPath,[at('./render.mjs'),folder,...['baseline','change','reference'].flatMap(k=>values[k]?['--'+k,values[k]]:[]),...(values['check-only']?['--check-only']:[])]);
