import fs from 'node:fs';
import {compileRailSkills,validateRailSkills} from '../upstream/claude-shorts-skills/skills/cartoon-3d-short/templates/rail/rail-skills.mjs';

const [source,out]=process.argv.slice(2);
if(process.argv.length!==4)throw Error('用法：node scripts/rail-native-plan.mjs animation-plan.json 生成.json');
const plan=JSON.parse(fs.readFileSync(source,'utf8'));
const s=plan.shots?.[0];
if(plan.version!==1||plan.fps!==30||plan.shots.length!==1||s.scene!=='shop'||s.subject!=='george'||s.action!=='hose-test'||!s.props.includes('hose')||s.move!=='push'||s.lighting!=='day')
 throw Error('当前只支持原 Rail 工作间的原生乔治软管镜头，其他分镜不替配，不出片');
const p=validateRailSkills(compileRailSkills({intent:'show-workshop-hose-test',narration:s.narration.join(' ')}));
p.directorSource={scriptSha256:plan.scriptSha256,cue:s.cue,relativeCueFrame:s.cueFrame,timing:plan.timing,nativeAnchor:'HOSE_UP'};
fs.writeFileSync(out,JSON.stringify(p,null,2)+'\n',{flag:'wx'});
