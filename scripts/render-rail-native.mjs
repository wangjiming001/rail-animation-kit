// Default project entry for the supported original Rail workflows. Never fall back to the experimental runner.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {validateRailSkills,seven} from '../upstream/claude-shorts-skills/skills/cartoon-3d-short/templates/rail/rail-skills.mjs';
const [config,output,mix,...options]=process.argv.slice(2);
if(!config||!output||!mix)throw Error('用法：npm run render -- <七项计划.json> <输出.mp4> <音轨.wav> [--scale 0.3] [--range 起-止] [--face-relight]');
const profile=validateRailSkills(JSON.parse(fs.readFileSync(config,'utf8')));
const targets={george:['native-workshop-entry.tsx','NativeRailWorkshop'], 'mine-sift':['native-mine-entry.tsx','NativeRailMine']};
const target=targets[profile.shot];
if(!target)throw Error('没有接好对应的原 Rail 接口，禁止换成旧渲染');
if(options.includes('--face-relight')&&profile.shot!=='george')throw Error('白脸受光目前仅对工作间人物卡验过，不可覆盖矿洞立体头。');
const ri=options.indexOf('--range');
if(profile.shot==='george'&&(ri<0||!/^\d+-\d+$/.test(options[ri+1]??'')))throw Error('工作间只验证受支持镜头，必须明确提供 --range，不把原片其余镜头算进去');
const root=fileURLToPath(new URL('../',import.meta.url));
const draft=path.join(root,'upstream/claude-shorts-skills/skills/cartoon-3d-short/templates/scripts/render_draft.mjs');
const originalOptional=['furniture-kit/chairDesk','furniture-kit/bookcaseClosedWide','furniture-kit/pottedPlant','furniture-kit/lampRoundTable','city-kit-industrial/chimney-large'];
const missingOptional=profile.shot==='george'?originalOptional.filter(id=>!fs.existsSync(path.join(root,'public/airbrake/kenney',id+'.glb'))):[];
if(missingOptional.length)console.warn('工作间仅验接线：原模板的可选模型缺失，将使用原模板替代件。'+missingOptional.join('、'));
const out=path.resolve(output);
if(!out.endsWith('.mp4'))throw Error('输出须为 .mp4');
const receipt=out.replace(/\.mp4$/,'_seven-receipt.json');
if(fs.existsSync(out)||fs.existsSync(receipt))throw Error('请选择新的输出路径，避免用旧片或旧记录冒充本次结果');
fs.mkdirSync(path.dirname(out),{recursive:true});
const records=Object.fromEntries(seven.map(k=>[k,{plan:'validated',render:'not-verified'}]));
function save(status,extra={}){
 fs.writeFileSync(receipt,JSON.stringify({profile:profile.shot,renderer:'original Rail / Bridge / render_draft',status,skills:records,missingOptionalModels:missingOptional,...extra},null,2)+'\n');
}
save('rendering');
console.log('七项：计划已验，画面待验证。原 Rail 正在渲染 '+profile.shot);
const child=spawnSync(process.execPath,[...process.execArgv,draft,target[1],out,path.resolve(mix),...options],
 {cwd:root,env:{...process.env,BRIDGE_ENTRY:path.join(root,target[0]),RAIL_REQUIRE_SKILLS:'1',RAIL_ENTRY_REQUIRE_ALL:'1',RAIL_SKILL_PLAN:path.resolve(config)},stdio:'inherit'});
if(child.error||child.status!==0||!fs.existsSync(out)){
 save('blocked',{reason:child.error?.message??'原入口未通过，未确认输出'});
 process.exit(child.status||1);
}
const rows=JSON.parse(fs.readFileSync(out.replace(/\.mp4$/,'_rail-native-trace.json'),'utf8'));
for(const k of seven)records[k].render='verified-on-sampled-frames';
save('technical-pass',{frames:rows.length,frameRange:[rows[0].frame,rows.at(-1).frame],artDirection:'not-approved'});
console.log('七项：实际帧核验通过 '+rows.length+' 帧；审美/其他场景不在本次验证内。');
