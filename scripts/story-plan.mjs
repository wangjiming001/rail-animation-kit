import {createHash} from 'node:crypto';

export const sizes = ['wide', 'medium', 'close', 'detail'];
export const moves = ['hold', 'push', 'pull', 'pan', 'track', 'orbit'];
export const fingerprint = (script) => createHash('sha256').update(script).digest('hex');

const requireValue = (condition, message) => {
  if (!condition) throw new Error(message);
};
const hasText = (value) => typeof value === 'string' && value.trim().length > 0;
const normalize = (value) => value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

export function narrationBeats(script) {
  const heading = /^#{1,6}\s+(旁白|正文|台词|Narration|Voice[- ]?over)\s*[:：]?\s*$/im.exec(script);
  const body = heading
    ? script.slice(heading.index + heading[0].length).split(/^#{1,6}\s+/m, 1)[0]
    : script;
  const beats = body.split(/\r?\n/).map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'))
    .map((line) => line.replace(/^(?:[-*]\s+|\d+[.)、]\s*)/, ''))
    .flatMap((line) => line.match(/[^。！？!?]+[。！？!?]*/gu) ?? [line])
    .map((line) => line.trim()).filter((line) => normalize(line));
  requireValue(beats.length > 0, '文案里没有可拆分的旁白。');
  return beats;
}

function estimatedUnits(beat) {
  const han = beat.match(/\p{Script=Han}/gu)?.length ?? 0;
  const words = beat.replace(/\p{Script=Han}/gu, ' ').match(/[\p{L}\p{N}]+/gu)?.length ?? 0;
  return Math.max(0.15, han / 4.5 + words / 2.7);
}

function timingFor(beats, fps, seconds, words) {
  if (words !== undefined) {
    requireValue(seconds === undefined, '--words 和 --seconds 请选一个。');
    requireValue(Array.isArray(words) && words.length > 0, '词轴必须是非空的 {w,s,e} 数组。');
    let transcribed = '', last = 0;
    const intervals = [];
    for (const [index, word] of words.entries()) {
      requireValue(word && hasText(word.w) && Number.isFinite(word.s) && Number.isFinite(word.e)
        && word.s >= last && word.e > word.s, `词轴第 ${index + 1} 项的时间无效或与前项重叠。`);
      const token = normalize(word.w);
      if (token) intervals.push({from: transcribed.length, to: transcribed.length + token.length, s: word.s, e: word.e});
      transcribed += token;
      last = word.e;
    }
    requireValue(transcribed === beats.map(normalize).join(''), '词轴文字与文案不一致。请校正转录后重试。');
    const offsets = [0];
    for (const beat of beats) offsets.push(offsets.at(-1) + normalize(beat).length);
    const at = (offset) => {
      const word = intervals.find(({to}) => to > offset);
      return word ? Math.round((word.s + (word.e - word.s) * (offset - word.from) / (word.to - word.from)) * fps) : Math.ceil(last * fps);
    };
    const edges = offsets.map(at);
    edges[0] = 0;
    return {mode: 'words', edges, cueAt: (beat, prefix) => at(offsets[beat] + normalize(prefix).length)};
  }
  const offsets = [0];
  for (const beat of beats) offsets.push(offsets.at(-1) + estimatedUnits(beat));
  const total = Math.round((seconds ?? offsets.at(-1)) * fps);
  const at = (time) => Math.round(time / offsets.at(-1) * total);
  return {mode: 'estimated', edges: offsets.map(at), cueAt: (beat, prefix) => at(offsets[beat] + (normalize(prefix) ? estimatedUnits(prefix) : 0))};
}

export function compilePlan(script, draft, {fps = 24, seconds, words} = {}) {
  requireValue(Number.isInteger(fps) && fps >= 1 && fps <= 120, '帧率必须为 1–120 的整数。');
  requireValue(seconds === undefined || (Number.isFinite(seconds) && seconds > 0), '时长必须为正数。');
  const beats = narrationBeats(script);
  const timing = timingFor(beats, fps, seconds, words);
  requireValue(Array.isArray(draft?.shots) && draft.shots.length > 0, '分镜草案缺少 shots 数组。');
  let nextBeat = 1;
  const shots = draft.shots.map((shot, index) => {
    const id = index + 1;
    const {firstBeat, lastBeat, cue, scene, subject, action, size, move, lighting, props} = shot ?? {};
    requireValue(Number.isInteger(firstBeat) && firstBeat === nextBeat && Number.isInteger(lastBeat) && lastBeat >= firstBeat
      && lastBeat <= beats.length, `镜头 ${id} 必须从第 ${nextBeat} 段开始，且按顺序覆盖旁白。`);
    nextBeat = lastBeat + 1;
    const narration = beats.slice(firstBeat - 1, lastBeat);
    requireValue(hasText(cue) && narration.some((beat) => beat.includes(cue)), `镜头 ${id} 的动作触发词必须出现在该镜旁白原文。`);
    requireValue([scene, subject, action, lighting].every(hasText) && sizes.includes(size) && moves.includes(move),
      `镜头 ${id} 缺场景、主体、可见动作、灯光、有效景别或运镜。`);
    requireValue(Array.isArray(props) && props.every(hasText), `镜头 ${id} 的道具须为名称数组，可为空。`);
    const a = timing.edges[firstBeat - 1], b = timing.edges[lastBeat];
    requireValue(Number.isSafeInteger(a) && Number.isSafeInteger(b) && b > a, `镜头 ${id} 小于一帧。请合并镜头或延长旁白。`);
    const beatIndex = firstBeat - 1 + narration.findIndex((beat) => beat.includes(cue));
    const prefix = beats[beatIndex].slice(0, beats[beatIndex].indexOf(cue));
    const cueFrame = Math.max(a, Math.min(b - 1, timing.cueAt(beatIndex, prefix)));
    return {id, a, b, firstBeat, lastBeat, narration, cue, cueFrame, scene, subject, action, size, move, lighting, props};
  });
  requireValue(nextBeat === beats.length + 1, `第 ${nextBeat} 段及之后缺少分镜。`);
  return {version: 1, scriptSha256: fingerprint(script), fps, durationFrames: shots.at(-1).b, timing: timing.mode, shots};
}

export function railSchedule(plan, mapping) {
  requireValue(plan?.version === 1 && Number.isInteger(plan.fps) && plan.fps >= 1 && plan.fps <= 120
    && Array.isArray(plan.shots) && plan.shots.length > 0, '分镜文件无效。请先运行 director plan。');
  requireValue(Array.isArray(mapping) && mapping.length === plan.shots.length, '映射文件必须给每个镜头配置一个可执行场景。');
  const scenes = new Map(mapping.map((item) => [item.id, item]));
  let nextFrame = 0;
  const schedule = plan.shots.map(({id, a, b}, index) => {
    requireValue(id === index + 1 && a === nextFrame && Number.isSafeInteger(b) && b > a, `镜头 ${id} 的帧范围无效。`);
    nextFrame = b;
    const binding = scenes.get(id);
    requireValue(binding && Number.isInteger(binding.sceneShot) && binding.sceneShot >= 0 && binding.sceneShot <= 3,
      `镜头 ${id} 缺太空舱场景编号。sceneShot 可为 0–3。`);
    const {sceneShot, from = 0, to = 1} = binding;
    requireValue(Number.isFinite(from) && Number.isFinite(to) && from >= 0 && to <= 1 && to >= from, `镜头 ${id} 的取景范围须在 0–1 内。`);
    return {sceneShot, frames: b - a, from, to};
  });
  requireValue(nextFrame === plan.durationFrames, '分镜总帧数与镜头范围不一致。');
  return schedule;
}
