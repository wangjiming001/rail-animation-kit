import assert from 'node:assert/strict';
import {test} from 'node:test';
import {compilePlan, railSchedule} from './story-plan.mjs';
import {generateJson} from './story-model.mjs';

const script = '# 试拍\n\n## 旁白\n- 他推开门。\n- 灯亮了。\n\n## 来源\n虚构。\n';
const setup = {scene: '门口', subject: '值班员', action: '开门', size: 'medium', move: 'hold', lighting: '门内暖光', props: ['门']};
const draft = {shots: [
  {...setup, firstBeat: 1, lastBeat: 1, cue: '推开'},
  {...setup, firstBeat: 2, lastBeat: 2, cue: '亮了'},
]};

test('plans cover the narration and pass the exact duration to the renderer', () => {
  const plan = compilePlan(script, draft, {seconds: 4, fps: 24});
  assert.equal(plan.durationFrames, 96);
  assert.equal(plan.shots[0].b, plan.shots[1].a);
  assert.ok(plan.shots[0].cueFrame > 0);
  assert.equal(railSchedule(plan, [{id: 1, sceneShot: 0}, {id: 2, sceneShot: 1}]).reduce((total, shot) => total + shot.frames, 0), 96);
  assert.throws(() => railSchedule(plan, [{id: 1, sceneShot: 0}]), /每个镜头/);
});

test('rejects ungrounded cues and missing or overlapping narration', () => {
  assert.throws(() => compilePlan(script, {shots: [{...draft.shots[0], cue: '飞走'}, draft.shots[1]]}), /触发词/);
  assert.throws(() => compilePlan(script, {shots: [draft.shots[0]]}), /缺少分镜/);
  assert.throws(() => compilePlan(script, {shots: [draft.shots[0], draft.shots[0]]}), /第 2 段/);
});

test('uses supplied voice timing and refuses a transcript for a different script', () => {
  const words = [{w: '他', s: 0.1, e: 0.2}, {w: '推开门', s: 0.2, e: 0.8}, {w: '灯亮了', s: 1.5, e: 2}];
  const plan = compilePlan(script, draft, {fps: 24, words});
  assert.equal(plan.timing, 'words');
  assert.deepEqual(plan.shots.map(({a, b, cueFrame}) => [a, b, cueFrame]), [[0, 36, 5], [36, 48, 40]]);
  assert.throws(() => compilePlan(script.replace('灯亮了', '灯灭了'), draft, {words}), /词轴文字/);
});

test('compatible provider posts JSON to the configured endpoint', async (t) => {
  const config = {RAIL_AI_BASE_URL: 'https://example.test/v1', RAIL_AI_MODEL: 'test-model', RAIL_AI_API_KEY: 'mock-key'};
  const old = Object.fromEntries(Object.keys(config).map((key) => [key, process.env[key]]));
  Object.assign(process.env, config);
  t.after(() => {
    for (const [key, value] of Object.entries(old)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  t.mock.method(globalThis, 'fetch', async (url, request) => {
    assert.equal(url.href, 'https://example.test/v1/chat/completions');
    assert.equal(request.headers.Authorization, 'Bearer mock-key');
    assert.equal(JSON.parse(request.body).model, 'test-model');
    return Response.json({choices: [{message: {content: '{"ok":true}'}}]});
  });
  assert.deepEqual(await generateJson('写旁白', {brief: '测试'}, {type: 'object'}), {ok: true});
});
