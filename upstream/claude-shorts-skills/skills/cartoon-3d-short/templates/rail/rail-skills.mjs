/** The original Rail world and cut timeline are still the executors. This registry only binds supported native assets. */
const profile = 'r.workshop.hose-cause.v1';
export const seven = ['story','prop','space','environment','lighting','color','continuity'];
const sane = (n,a,b) => Number.isFinite(n)&&n>=a&&n<=b;
export function compileRailSkills(brief) {
 if(typeof brief?.narration!=='string'||!brief.narration.trim()||brief.intent!=='show-workshop-hose-test')
  throw Error('原 Rail 底座未适配此剧情；不代换场景或动作');
 return {schema:1,id:profile,narration:brief.narration,shot:'george',story:{event:'HOSE_UP',move:'on-evidence-push',push:.12,lean:-4},
  prop:{id:'hose',hold:'native-hand'},space:{set:'shop',actor:'george',offsetX:.08},
  environment:{foreground:'clear-at-contact'},lighting:{native:'day',keyScale:1.10,ambientScale:.88},
  color:{native:'day',saturation:.96},continuity:{axis:'preserve-native-axis',state:'keep-native-world'}};
}
export function validateRailSkills(p) {
 if(p?.schema!==1||p.id!==profile||p.shot!=='george'||!seven.every(k=>p[k]))throw Error('缺少已适配的七项生产参数，原 Rail 不出片');
 if(p.story.event!=='HOSE_UP'||p.story.move!=='on-evidence-push'||!sane(p.story.push,.02,.20)||!sane(p.story.lean,-9,0))throw Error('剧情和机位未绑定可执行事件');
 if(p.prop.id!=='hose'||p.prop.hold!=='native-hand')throw Error('原世界没有本场道具与手的绑定');
 if(p.space.set!=='shop'||p.space.actor!=='george'||!sane(p.space.offsetX,-.17,.17))throw Error('本场人物、地面与工作间不匹配');
 if(p.environment.foreground!=='clear-at-contact')throw Error('操作证据会被环境前景遮挡');
 if(p.lighting.native!=='day'||!sane(p.lighting.keyScale,.8,1.3)||!sane(p.lighting.ambientScale,.7,1.15))throw Error('未提供原灯光接口可执行的参数');
 if(p.color.native!==p.lighting.native||!sane(p.color.saturation,.8,1.1))throw Error('色卡与同场灯光不匹配');
 if(p.continuity.axis!=='preserve-native-axis'||p.continuity.state!=='keep-native-world')throw Error('不能改变轴线或重建同场状态');
 return p;
}
