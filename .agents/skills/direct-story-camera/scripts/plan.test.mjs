import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {plan} from './plan.mjs';
const data=(n='camera')=>JSON.parse(readFileSync(new URL('../examples/'+n+'.json',import.meta.url),'utf8'));
test('照相馆：问题留在持相机人物，再换角度看故障和原因',()=>{
  const p=plan(data());assert.deepEqual(p.decisions.map(x=>x.view),['actor_chest','actor_chest','review_screen','front_cause','actor_payoff']);
  assert.equal(p.decisions[1].transition,'hold');assert.equal(p.decisions[3].eventFrame,110);
  assert.equal(p.visualReview,'pending-render-no-sound');
});
test('雨伞：换题材不套相机机位，同景能表现阻力就不切',()=>{
 let p=plan(data('umbrella'));assert.deepEqual(p.decisions.map(x=>x.view),['actor_try','actor_try','wrist_band','actor_wide']);
});
test('不准开场提前泄露答案',()=>{const s=data();s.views[0].sees.push('镜头盖');assert.throws(()=>plan(s),/不剧透/);});
test('故障根本没出现就不能假称看到了',()=>{const s=data();delete s.events['photo-black'];assert.throws(()=>plan(s),/未落帧/);});
test('证据迟到，不能按原切点丢掉证据',()=>{const s=data();s.events['cap-off']=132;assert.throws(()=>plan(s),/证据来不及看完/);});
test('没有可读机位就报告缺口，不套默认特写',()=>{const s=data();s.views[2].sees.pop();assert.throws(()=>plan(s),/找不到/);});
test('同一句旁白的两个视角可由信息决定；拍摄不依赖关键词',()=>{const s=data();s.beats.forEach(b=>b.caption='相同一句话');assert.deepEqual(plan(s),plan(data()));});
test('证据能提问时允许道具开场',()=>{const s=data();s.beats=[{id:'intro',phase:'疑问',in:0,out:24,lead:'回放照片',newInfo:'亮着的回放里却只有黑色照片',mustShow:['亮着的界面','黑色照片'],mustHide:['镜头盖']}];assert.equal(plan(s).decisions[0].view,'review_screen');});
