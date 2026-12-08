import assert from 'node:assert/strict';
import {test} from 'node:test';
import {minerIdentity as id,validateMinerBinding,verifyMinerFrames} from '../upstream/claude-shorts-skills/skills/cartoon-3d-short/templates/rail/mine-character.mjs';
const bind={id:id.id,rig:id.rig,version:id.version,clothing:{source:id.sourceActor,mode:'reuse-recolor',file:'native-mine/costume.svg',sha256:'a'.repeat(64)},
 expressionSource:'r25-mine-worker:expression-skill',expressions:Array.from({length:13},(_,i)=>({index:i,file:'native-mine/expression-'+i+'.svg',sha256:'b'.repeat(64)}))};
const frame=(frame,view,character)=>({frame,view,expression:6,assetUse:{character:{id:id.id,rig:id.rig,...character}}});
const face={visibility:'full',head:true,hat:true,glasses:2,hands:2,clothing:bind.clothing.sha256,expression:bind.expressions[6].sha256};
test('head absent by design only in the POV',()=>{
 assert.doesNotThrow(()=>verifyMinerFrames(bind,[frame(41,'setup',face),frame(42,'hands',{visibility:'hands-only',head:false,hands:2})],41,42));
 assert.throws(()=>verifyMinerFrames(bind,[frame(41,'setup',{...face,glasses:0})],41,41),/禁止交付/);
 assert.throws(()=>verifyMinerFrames(bind,[frame(41,'setup',{...face,clothing:'unbound'})],41,41),/禁止交付/);
});
test('registered expression is mandatory',()=>{
 assert.throws(()=>validateMinerBinding({...bind,expressions:bind.expressions.slice(0,12)}),/禁止|不得/);
 assert.throws(()=>verifyMinerFrames(bind,[frame(41,'setup',{...face,expression:'old'})],41,41),/禁止交付/);
});
