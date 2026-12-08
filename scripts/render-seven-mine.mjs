// Public entry for the supported native mine variant; it cannot silently call the older draft path.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {validateRailSkills} from '../upstream/claude-shorts-skills/skills/cartoon-3d-short/templates/rail/rail-skills.mjs';
const [config,output,mix,...options]=process.argv.slice(2);
if(!config||!output||!mix)throw Error('用法：node scripts/render-seven-mine.mjs <七项计划.json> <输出.mp4> <音轨.wav>');
const profile=validateRailSkills(JSON.parse(fs.readFileSync(config,'utf8')));
if(profile.shot!=='mine-sift')throw Error('七项入口目前只放行已验收接线的矿洞摇盘；不替换成默认镜头');
const root=fileURLToPath(new URL('../',import.meta.url));
const entry=path.join(root,'native-mine-entry.tsx');
const draft=path.join(root,'upstream/claude-shorts-skills/skills/cartoon-3d-short/templates/scripts/render_draft.mjs');
const result=spawnSync(process.execPath,[...process.execArgv,draft,'NativeRailMine',path.resolve(output),path.resolve(mix),...options],
 {cwd:root,env:{...process.env,BRIDGE_ENTRY:entry,RAIL_REQUIRE_SKILLS:'1',RAIL_SKILL_PLAN:path.resolve(config)},stdio:'inherit'});
if(result.error)throw result.error;
if(result.status!==0)process.exit(result.status??1);
