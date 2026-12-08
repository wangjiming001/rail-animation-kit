import assert from 'node:assert/strict';
import {test} from 'node:test';
import {minePanSurface as need,resolveAsset,verifyAssetFrames} from '../upstream/claude-shorts-skills/skills/cartoon-3d-short/templates/rail/asset-policy.mjs';

const match={family:need.family,actions:need.actions,views:need.views};
const record=(id,layers,opts={})=>({...match,id,layers,file:`native-mine/${id}.svg`,...opts});
const direct=record('pan-stock',need.slots);
const onlyFront=record('pan-front',need.slots,{views:['medium']});
const parts=[record('steel', ['bowl','recess']),record('wear',['surface-speckle'])];
const assembly={...match,id:'known-pan-assembly',parts:['steel','wear']};
const redraw=record('fresh-pan',need.slots);
const state=library=>({library,assemblies:[assembly],drawings:[redraw]});

test('stock wins over usable assembly and new drawing',()=>{
 const result=resolveAsset(need,state([onlyFront,direct,...parts]));
 assert.equal(result.mode,'reuse');assert.equal(result.id,direct.id);
});
test('wrong viewing angle is not usable stock; use recorded compatible parts',()=>{
 const result=resolveAsset(need,state([onlyFront,...parts]));
 assert.equal(result.mode,'assemble');assert.deepEqual(result.parts.map(x=>x.id),assembly.parts);
});
test('redraw only if stock and complete assembly both unavailable',()=>{
 const result=resolveAsset(need,state([onlyFront,parts[0]]));
 assert.equal(result.mode,'redraw');assert.equal(result.id,redraw.id);
});
test('no usable drawing blocks output rather than improvising',()=>{
 assert.throws(()=>resolveAsset(need,{...state([onlyFront,parts[0]]),drawings:[]}),/先画好缺件/);
});
test('a recorded but never bound asset cannot pass the footage check',()=>{
 const selected=resolveAsset(need,state([direct]));
 const frame={frame:72,assetUse:{panSurface:selected}};
 assert.doesNotThrow(()=>verifyAssetFrames(selected,[frame],72,72));
 assert.throws(()=>verifyAssetFrames(selected,[{...frame,assetUse:{}}],72,72),/禁止交付/);
 assert.throws(()=>verifyAssetFrames(selected,[frame],72,73),/缺少逐帧/);
});
