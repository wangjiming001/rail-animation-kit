import {validateCaveAssets} from "./mine-environment-assets.mjs";
import {mineWorldContract,validateMineContract} from "./mine-seven.mjs";
import {validateMinerBinding} from "./mine-character.mjs";
import {minePanSurface,resolveAsset,sameAsset} from "./asset-policy.mjs";
/** The original Rail world and cut timeline are still the executors. This registry only binds supported native assets. */
import {SUBJECT_TAKE} from "./subject-camera.mjs";
const profile = 'r.workshop.hose-cause.v1';
export const seven = ['story','prop','space','environment','lighting','color','continuity'];
const sane = (n,a,b) => Number.isFinite(n)&&n>=a&&n<=b;
export function compileRailSkills(brief) {
 if(brief?.intent==="sift-over-bucket")return validateMine(compileMine(brief));
 if(typeof brief?.narration!=='string'||!brief.narration.trim()||brief.intent!=='show-workshop-hose-test')
  throw Error('原 Rail 底座未适配此剧情；不代换场景或动作');
 return {schema:1,id:profile,narration:brief.narration,shot:'george',story:{event:'HOSE_UP',move:SUBJECT_TAKE,push:.12,lean:-4},
  prop:{id:'hose',hold:'native-hand'},space:{set:'shop',actor:'george',offsetX:.08},
  environment:{foreground:'clear-at-contact'},lighting:{native:'day',keyScale:1.10,ambientScale:.88},
  color:{native:'day',saturation:.96},continuity:{axis:'preserve-native-axis',state:'keep-native-world'}};
}
export function validateRailSkills(p) {
 if(p?.shot==="mine-sift")return validateMine(p);
 if(p?.schema!==1||p.id!==profile||p.shot!=='george'||!seven.every(k=>p[k]))throw Error('缺少已适配的七项生产参数，原 Rail 不出片');
 if(p.story.event!=='HOSE_UP'||!['on-evidence-push',SUBJECT_TAKE].includes(p.story.move)||!sane(p.story.push,.02,.20)||!sane(p.story.lean,-9,0))throw Error('剧情和机位未绑定可执行事件');
 if(p.prop.id!=='hose'||p.prop.hold!=='native-hand')throw Error('原世界没有本场道具与手的绑定');
 if(p.space.set!=='shop'||p.space.actor!=='george'||!sane(p.space.offsetX,-.17,.17))throw Error('本场人物、地面与工作间不匹配');
 if(p.environment.foreground!=='clear-at-contact')throw Error('操作证据会被环境前景遮挡');
 if(p.lighting.native!=='day'||!sane(p.lighting.keyScale,.8,1.3)||!sane(p.lighting.ambientScale,.7,1.15))throw Error('未提供原灯光接口可执行的参数');
 if(p.color.native!==p.lighting.native||!sane(p.color.saturation,.8,1.1))throw Error('色卡与同场灯光不匹配');
 if(p.continuity.axis!=='preserve-native-axis'||p.continuity.state!=='keep-native-world')throw Error('不能改变轴线或重建同场状态');
 return p;
}

const mineAnchors=[[0,61],[42,96],[72,166],[81,175],[106,224],[119,275],[127,308]];
const mapFrames=()=>Array.from({length:128},(_,f)=>{
 const i=mineAnchors.findIndex(([n])=>n>=f);
 if(i===0)return mineAnchors[0][1];
 const [x,a]=mineAnchors[i-1], [y,b]=mineAnchors[i];
 return a+(b-a)*(f-x)/(y-x);
});
function compileMine(brief){
 const p=brief.plan, inventory=brief.inventory;
 return {schema:1,id:'r.mine.sift-native.v1',shot:'mine-sift',narration:brief.narration,grade:'day',
  ...mineWorldContract(p),frameMap:mapFrames(),plan:p,inventory,assets:{panSurface:resolveAsset(minePanSurface,inventory),character:validateMinerBinding(brief.character),cave:validateCaveAssets(brief.cave)}};
}
function validateMine(s){
 validateMineContract(s);
 const p=s.plan, bad=x=>{if(!x)throw Error('矿洞七项配置没有完整绑定，禁止替换成默认镜头');};
 bad(s.schema===1&&s.id==='r.mine.sift-native.v1'&&typeof s.narration==='string'&&Boolean(s.narration.trim())&&s.grade==='day');
 bad(p?.fps===30&&p.selection?.intent==='sift-over-bucket'&&p.actionId==='two_hand_sift'&&s.continuity?.id===p.actionId&&p.performance?.keys?.length>=6);
 bad(s.story?.decision==='r.mine.eyeline-follow-and-push.v1'&&p.appliedShotSkill?.id===s.story.decision);
 bad(p.decisions?.map(d=>d.view).join()==='setup,hands,reaction'&&p.decisions[0].out===p.decisions[1].in&&p.decisions[1].out===p.decisions[2].in&&p.appliedShotSkill.in===p.decisions[1].in&&p.appliedShotSkill.out===p.decisions[1].out&&p.appliedShotSkill.pushIn===p.eventFrames?.reveal&&p.appliedShotSkill.pushOut>p.appliedShotSkill.pushIn&&p.appliedShotSkill.pushOut<p.appliedShotSkill.out);
 bad(p.propId==='r-mine-pan'&&s.prop?.id===p.propId&&p.actorId==='r25-mine-worker-sifting'&&s.space?.actor===p.actorId&&p.set==='set.cave_recess'&&s.space?.id===p.set&&p.setConfig?.type==='mine');
 bad(Array.isArray(p.surroundIds)&&p.surroundIds.length===2&&JSON.stringify(p.surroundIds)===JSON.stringify(s.environment?.ids)&&p.setConfig.wallLantern);
 bad(s.lighting?.id===p.lightingId&&p.selection.lighting===p.lightingId&&p.lights?.lampPos?.length===3&&p.lights?.lampIntensity>0);
 bad(s.color?.id===p.paletteId&&p.selection.palette===p.paletteId&&/^#[a-f0-9]{6}$/i.test(p.palette?.floor));
 bad(sameAsset(s.assets?.panSurface,resolveAsset(minePanSurface,s.inventory)));
 bad(validateMinerBinding(s.assets?.character).id===s.space.actor);
 validateCaveAssets(s.assets?.cave);
 bad(JSON.stringify(s.frameMap)===JSON.stringify(mapFrames()));
 return s;
}
