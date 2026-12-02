import {mkdir, readFile, rename, stat, writeFile} from 'node:fs/promises';
import {basename, dirname, join, resolve} from 'node:path';
import {isDeepStrictEqual, parseArgs} from 'node:util';
import {compilePlan, moves, narrationBeats, sizes} from './story-plan.mjs';
import {generateJson} from './story-model.mjs';

const upstream = new URL('../upstream/claude-shorts-skills/skills/cartoon-3d-short/references/', import.meta.url);
const guide = (name) => readFile(new URL(name, upstream), 'utf8');
const json = async (path) => JSON.parse(await readFile(path, 'utf8'));
const string = {type: 'string'};
const number = {type: 'integer'};
const array = (items) => ({type: 'array', items});
const object = (properties) => ({type: 'object', properties, required: Object.keys(properties), additionalProperties: false});
const scriptSchema = object({title: string, narration: array(string), facts: array(object({claim: string, source: number}))});
const shotFields = {cue: string, scene: string, subject: string, action: string,
  size: {...string, enum: sizes}, move: {...string, enum: moves}, lighting: string, props: array(string),
};
const directorSchema = object({shots: array(object({firstBeat: number, lastBeat: number, ...shotFields}))});

function groupedShotSchema(narration, available = {}) {
  const cues = [...new Set(narration.flatMap((line) => [line, ...line.split(/[，,：:；;。！？!?]/u).map((part) => part.trim()).filter(Boolean)]))];
  const fields = {...shotFields, cue: {...string, enum: cues}};
  for (const [key,choices] of Object.entries(available)) {
    if (!(key in shotFields) || key === 'cue' || !Array.isArray(choices) || !choices.length || !choices.every(nonempty)
      || (key === 'size' && !choices.every((v) => sizes.includes(v))) || (key === 'move' && !choices.every((v) => moves.includes(v)))) {
      throw new Error(`素材提示中的 ${key} 选项无效。`);
    }
    fields[key] = key === 'props' ? array({...string, enum: choices}) : {...string, enum: choices};
  }
  return object(fields);
}

function fixedGroups(value, beats) {
  if (value === undefined) return null;
  const counts = value.split(',').map(Number);
  if (counts.some((count) => !Number.isInteger(count) || count < 1) || counts.reduce((sum, count) => sum + count, 0) !== beats.length) {
    throw new Error(`--groups 的每项必须是正整数，合计须覆盖 ${beats.length} 段旁白。`);
  }
  let firstBeat = 1;
  return counts.map((count, index) => {
    const lastBeat = firstBeat + count - 1;
    const range = {key: `shot${index+1}`, firstBeat, lastBeat, narration: beats.slice(firstBeat-1, lastBeat)};
    firstBeat = lastBeat + 1;
    return range;
  });
}

async function save(path, text, replace = true) {
  await mkdir(dirname(path), {recursive: true});
  if (!replace) return writeFile(path, text, {flag: 'wx'});
  const temp = `${path}.${process.pid}.tmp`;
  await writeFile(temp, text);
  await rename(temp, path);
}

const nonempty = (text) => typeof text === 'string' && text.trim().length > 0;
const oneline = (text) => nonempty(text) && !/[\r\n]/.test(text);
const asJson = (value) => `${JSON.stringify(value, null, 2)}\n`;

async function writeScript(input, options) {
  const target = resolve(options.out ?? 'out/story/SCRIPT.md');
  if (!options.overwrite) {
    const exists = await stat(target).then(() => true, (error) => {
      if (error.code !== 'ENOENT') throw error;
      return false;
    });
    if (exists) throw new Error('文案文件已存在。确认要替换后可加 --overwrite。');
  }
  const brief = await readFile(input, 'utf8');
  if (!brief.trim()) throw new Error('创作简报为空。');
  const sources = options.sources ? await json(options.sources) : [];
  if (!Array.isArray(sources) || !sources.every((item) => item && oneline(item.title) && oneline(item.url) && /^https?:\/\/\S+$/i.test(item.url) && oneline(item.note))) {
    throw new Error('--sources 需要 [{title, url, note}]，每条注明可核对的资料内容。');
  }
  if (!options.fiction && sources.length === 0) throw new Error('纪实题材请用 --sources 提供事实资料。虚构故事可用 --fiction。');
  const draft = options.draft ? await json(options.draft) : await generateJson(
    `根据简报写原创短片旁白。用简报指定的语言。以一条能拍出来的钩子开场，让动作逐步升级，以清楚的回扣结束。一段一行。纪实事实只能来自提供的来源，facts.source 填来源序号（从 1 开始）。虚构故事不当作事实，facts 可为空。沿用以下文案规范做创作判断。\n${await guide('STORYTELLING.md')}`,
    {brief, sources, fiction: options.fiction ?? false, targetSeconds: options.seconds ? Number(options.seconds) : null}, scriptSchema);
  if (!oneline(draft?.title) || !Array.isArray(draft.narration) || !draft.narration.length
    || !draft.narration.every(oneline) || !Array.isArray(draft.facts)
    || !draft.facts.every((fact) => fact && oneline(fact.claim) && Number.isInteger(fact.source) && sources[fact.source - 1])
    || (!options.fiction && draft.facts.length === 0)) throw new Error('文案草案缺少标题、有效旁白或事实来源。');
  const facts = draft.facts.map(({claim, source}) => {
    const {title, url, note} = sources[source - 1];
    return `- ${claim} · ${title} · ${note} · ${url}`;
  });
  const body = [`# ${draft.title}`, '', '## 旁白', '', ...draft.narration.map((line) => `- ${line}`), '', '## 来源', '',
    ...(facts.length ? facts : ['本片为虚构故事。']), ''].join('\n');
  await save(target, body, options.overwrite ?? false);
  console.log(target);
}

async function planScript(mode, input, options) {
  const script = await readFile(input, 'utf8');
  const folder = resolve(options.out ?? join('out/director', basename(dirname(resolve(input)))));
  const planPath = join(folder, 'animation-plan.json');
  const words = options.words ? await json(options.words) : undefined;
  if (mode === 'validate') {
    const saved = await json(planPath);
    const seconds = saved.timing === 'estimated' ? saved.durationFrames / saved.fps : undefined;
    const computed = compilePlan(script, saved, {fps: saved.fps, seconds, words});
    if (!isDeepStrictEqual(saved, computed)) throw new Error('分镜、文案或时间轴已发生变化，请重新执行 director plan。');
    console.log(`分镜通过：${saved.shots.length} 镜，${saved.durationFrames} 帧。`);
    return;
  }
  const beats = narrationBeats(script);
  const timing = {fps: Number(options.fps ?? 24), seconds: options.seconds ? Number(options.seconds) : undefined, words};
  if (!Number.isInteger(timing.fps) || timing.fps < 1 || timing.fps > 120) throw new Error('帧率必须为 1–120 的整数。');
  let plan;
  if (options.draft) {
    plan = compilePlan(script, await json(options.draft), timing);
  } else {
    const groups = fixedGroups(options.groups, beats);
    const guides = options['shot-guides'] ? await json(options['shot-guides']) : undefined;
    if (guides !== undefined && (!groups || !Array.isArray(guides) || guides.length !== groups.length
      || !guides.every((item) => nonempty(item) || (nonempty(item?.description) && item.choices && typeof item.choices === 'object')))) {
      throw new Error('--shot-guides 需要配合 --groups，并为每一组旁白提供一条素材提示。');
    }
    const schema = groups ? object(Object.fromEntries(groups.map(({key,narration}) => [key, groupedShotSchema(narration)]))) : directorSchema;
    const grouping = groups ? '每个 shotN 已分配旁白，请为每组设计一个镜头，按对象键返回。' : '按顺序完整分成镜头。一个镜头覆盖连续若干段旁白，firstBeat 和 lastBeat 从 1 开始。';
    const instructions = `根据旁白制作可执行镜头。${grouping} cue 从该镜旁白逐字摘取。每镜写清主体、观众可见的动作、场景、大致灯光、道具和一个主要运镜。景别和运镜只能选 schema 中的枚举。direction 是本片的创作要求。沿用以下上游分镜规范的创作原则，忽略其中对特定工程命令的要求。\n${await guide('DIRECTOR.md')}`;
    const input = {beats: beats.map((narration, i) => ({beat: i + 1, narration})), targetSeconds: timing.seconds ?? null,
      direction: options.direction ?? null, groups};
    let feedback;
    for (let attempt = 1; attempt <= 3; attempt++) {
      let raw;
      if (guides) {
        raw = {};
        for (const [index,{key,narration}] of groups.entries()) {
          const guide = guides[index];
          raw[key] = await generateJson('你是动画导演。只设计一个镜头，按素材提示取用现有画面，把旁白变成具体可见的动作。用中文填写场景、主体、动作、灯光和道具。根据动作自行选择景别与运镜，不添加素材提示以外的人物或医学结论。cue 须选 schema 中给出的旁白。',
            {narration, availableAssets: guide.description ?? guide, direction: options.direction ?? null, correction: feedback?.error}, groupedShotSchema(narration, guide.choices));
        }
      } else {
        raw = await generateJson(instructions, {...input, feedback}, schema);
      }
      await save(join(folder, `model-draft-${attempt}.json`), asJson(raw));
      const draft = groups ? {shots: groups.map(({key,firstBeat,lastBeat}) => ({...raw?.[key],firstBeat,lastBeat}))} : raw;
      try {
        for (const [index,guide] of (guides ?? []).entries()) {
          for (const [key,choices] of Object.entries(guide.choices ?? {})) {
            const selected = draft.shots[index][key];
            if (!(key === 'props' ? Array.isArray(selected) && selected.every((value) => choices.includes(value)) : choices.includes(selected))) {
              throw new Error(`镜头 ${index+1} 的 ${key} 超出可用素材或运镜范围。`);
            }
          }
        }
        plan = compilePlan(script, draft, timing);
        break;
      } catch (error) {
        feedback = {error: error.message, previousDraft: raw};
        if (attempt === 3) throw error;
        console.log(`模型草案 ${attempt} 需要重试。${error.message}`);
      }
    }
  }
  const review = ['# 分镜审核', '', `${plan.shots.length} 镜 · ${plan.durationFrames} 帧 · ${plan.fps} fps · ${plan.timing === 'words' ? '词轴对齐' : '估时'}`, ''];
  for (const shot of plan.shots) {
    review.push(`## 镜头 ${shot.id} · ${shot.a}–${shot.b - 1} 帧`, '',
      `- 旁白：${shot.narration.join(' ')}`, `- 触发：${shot.cue}（第 ${shot.cueFrame} 帧）`,
      `- 场景与主体：${shot.scene} · ${shot.subject}`, `- 可见动作：${shot.action}`,
      `- 景别与运镜：${shot.size} · ${shot.move}`, `- 灯光：${shot.lighting}`, `- 道具：${shot.props.join('、') || '无'}`, '');
  }
  await save(join(folder, 'review.md'), review.join('\n'));
  await save(join(folder, 'shots.json'), asJson({shots: plan.shots.map(({id, a, b}) => ({id, a, b}))}));
  await save(planPath, asJson(plan));
  console.log(join(folder, 'review.md'));
  console.log(planPath);
}

try {
  const [task, ...args] = process.argv.slice(2);
  const {values, positionals} = parseArgs({args, allowPositionals: true, options: {
    out: {type: 'string'}, draft: {type: 'string'}, sources: {type: 'string'}, fiction: {type: 'boolean'},
    overwrite: {type: 'boolean'}, seconds: {type: 'string'}, fps: {type: 'string'}, words: {type: 'string'}, direction: {type: 'string'}, groups: {type: 'string'}, 'shot-guides': {type: 'string'},
  }});
  if (values.seconds !== undefined && !(Number(values.seconds) > 0 && Number.isFinite(Number(values.seconds)))) throw new Error('时长必须为正数。');
  if (task === 'script' && positionals.length === 1) await writeScript(positionals[0], values);
  else if (task === 'director' && positionals.length === 2 && ['plan', 'validate'].includes(positionals[0])) await planScript(...positionals, values);
  else throw new Error('用法：npm run script -- BRIEF.md [--sources sources.json | --fiction]；npm run director -- plan|validate SCRIPT.md [--out 目录]');
} catch (error) {
  console.error(error.code === 'EEXIST' ? '文案文件已存在。确认要替换后可加 --overwrite。' : error.message);
  process.exitCode = 1;
}
