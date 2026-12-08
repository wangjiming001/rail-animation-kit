import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {validateBridge} from './check-action-bridge.mjs';
const read=name=>JSON.parse(fs.readFileSync(new URL('../examples/action-bridge/'+name,import.meta.url),'utf8'));
test('站台接动作：F52 在迈步进行段内',()=>{assert.equal(validateBridge(read('station.plan.json'),read('station-timing.json')).cutFrame,52)});
test('不是同一步：切后才开始起步，拒绝',()=>{const a=read('station-timing.json');a.handoff.firstMotion=53;assert.throws(()=>validateBridge(read('station.plan.json'),a),/切点/)});
test('角色不应在这个例子里先于线索表演',()=>{const a=read('station-timing.json');a.notice.eyes=1;assert.throws(()=>validateBridge(read('station.plan.json'),a),/表演顺序/)});
