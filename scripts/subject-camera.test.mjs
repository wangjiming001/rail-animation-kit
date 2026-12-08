import test from 'node:test';import assert from 'node:assert/strict';
import * as T from 'three';
import {fitSubjects,storyCamera,verifySubjectFrame} from '../upstream/claude-shorts-skills/skills/cartoon-3d-short/templates/rail/subject-camera.mjs';
import {compileRailSkills,validateRailSkills} from '../upstream/claude-shorts-skills/skills/cartoon-3d-short/templates/rail/rail-skills.mjs';
const V=(...p)=>new T.Vector3(...p),aspect=9/16;
const face=[V(-.22,1.5,0),V(.22,1.5,0),V(-.22,1.9,0),V(.22,1.9,0)];
const prop=[V(.12,1.1,0),V(.3,1.1,0),V(.12,1.37,0),V(.3,1.37,0)];
const relation=[...face,...prop,V(-.2,.4,0),V(.4,.4,0)];
const view=V(.1,0,-1);
const inputs={cue:42,release:50,view,face,prop,relation,aspect};
function cam(x){const c=new T.PerspectiveCamera(x.fov,aspect,.15,200);c.position.copy(x.pos);c.lookAt(x.look);c.updateMatrixWorld();return c;}
test('framing uses actual subject bounds and holds the same composition when the subjects shift',()=>{
 const a=fitSubjects(relation,view,43,aspect),delta=V(3,1,2),shifted=relation.map(x=>x.clone().add(delta));
 const b=fitSubjects(shifted,view,43,aspect);
 assert.ok(b.pos.clone().sub(a.pos).distanceTo(delta)<1e-6);
 for(const p of relation){const q=p.clone().project(cam(a));assert.ok(Math.abs(q.x)<.77&&Math.abs(q.y)<.71);}
});
test('the same take hands attention from context to evidence and reacts only after the cue',()=>{
 const names=new Set(); let last;
 for(let frame=24;frame<96;frame++){
  const x=storyCamera({...inputs,frame});names.add(x.stage);
  if(last)assert.ok(last.pos.distanceTo(x.pos)<.15);
  verifySubjectFrame(cam(x),{face,prop},[]);
  last=x;
 }
 assert.deepEqual([...names],['establish','to-evidence','evidence','to-reaction','reaction']);
 const d=storyCamera({...inputs,frame:42});const e=storyCamera({...inputs,cue:48,release:56,frame:48});
 assert.ok(d.pos.distanceTo(e.pos)<1e-9);
});
test('rejects missing, clipped or blocked subjects',()=>{
 assert.throws(()=>fitSubjects([],view,43,aspect),/缺少/);
 const x=storyCamera({...inputs,frame:57});
 assert.throws(()=>verifySubjectFrame(cam(x),{face,prop:prop.map(p=>p.clone().add(V(15,0,0)))},[]),/裁出/);
 assert.throws(()=>verifySubjectFrame(cam(x),{face,prop},[{kind:'box',n:'wall',a:[-2,0,.35],b:[2,3,.5]}]),/挡住/);
});

test('new workshop plans choose the tested camera, old saved plans retain their old framing',()=>{
 const p=compileRailSkills({intent:'show-workshop-hose-test',narration:'他拿起软管试一试。'});
 assert.equal(validateRailSkills(p).story.move,'subject-take');
 assert.equal(validateRailSkills({...p,story:{...p.story,move:'on-evidence-push'}}).story.move,'on-evidence-push');
 assert.throws(()=>validateRailSkills({...p,story:{...p.story,move:'unsupported'}}),/机位/);
});
