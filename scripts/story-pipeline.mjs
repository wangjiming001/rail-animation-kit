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
const directorSchema = object({shots: array(object({
  firstBeat: number, lastBeat: number, cue: string, scene: string, subject: string, action: string,
  size: {...string, enum: sizes}, move: {...string, enum: moves}, lighting: string, props: array(string),
}))});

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
  const draft = options.draft ? await json(options.draft) : await generateJson(
    `把给定旁白按顺序完整分成可执行镜头。一个镜头覆盖连续若干段旁白，firstBeat 和 lastBeat 从 1 开始。cue 是该镜旁白里的逐字片段。每镜写清主体、观众可见的动作、场景、大致灯光、道具和一个主要运镜。避免用文字解释取代可拍的动作。景别和运镜只能选 schema 中的枚举。沿用以下上游分镜规范的创作原则，忽略其中对特定工程命令的要求。\n${await guide('DIRECTOR.md')}`,
    {beats: beats.map((narration, i) => ({beat: i + 1, narration})), targetSeconds: options.seconds ? Number(options.seconds) : null}, directorSchema);
  const plan = compilePlan(script, draft, {fps: Number(options.fps ?? 24), seconds: options.seconds ? Number(options.seconds) : undefined, words});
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
    overwrite: {type: 'boolean'}, seconds: {type: 'string'}, fps: {type: 'string'}, words: {type: 'string'},
  }});
  if (values.seconds !== undefined && !(Number(values.seconds) > 0 && Number.isFinite(Number(values.seconds)))) throw new Error('时长必须为正数。');
  if (task === 'script' && positionals.length === 1) await writeScript(positionals[0], values);
  else if (task === 'director' && positionals.length === 2 && ['plan', 'validate'].includes(positionals[0])) await planScript(...positionals, values);
  else throw new Error('用法：npm run script -- BRIEF.md [--sources sources.json | --fiction]；npm run director -- plan|validate SCRIPT.md [--out 目录]');
} catch (error) {
  console.error(error.code === 'EEXIST' ? '文案文件已存在。确认要替换后可加 --overwrite。' : error.message);
  process.exitCode = 1;
}
