import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
import {copyFile, mkdir, mkdtemp, readFile, rm, stat, writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';

const root = fileURLToPath(new URL('../', import.meta.url));
const scene = path.join(root, 'docs/rail-skills-review/station-source/src/sandboxes/r-station-tight');
const {values} = parseArgs({options: {
  plan: {type: 'string', default: path.join(scene, 'director-plan.json')},
  public: {type: 'string', default: path.join(root, 'public')},
  out: {type: 'string', default: path.join(root, 'out/station')},
}});
const plan = JSON.parse(await readFile(values.plan, 'utf8'));
const cut = plan.decisions.find(d => d.view === 'depart')?.in;
let end = 0;
for (const beat of plan.decisions) {
  if (beat.in !== end || !Number.isInteger(beat.out) || beat.out <= end) throw Error('分镜帧区间无效');
  end = beat.out;
}
if (end !== 102 || plan.fps !== 24 || !Number.isInteger(cut)) throw Error('需要 102 帧、24 fps 的站台计划及 depart 切点');
const publicDir = path.resolve(values.public);
const names = ['vest', 'hair-edges', 'case', ...Array.from({length: 15}, (_, i) => 'face-' + i)];
const missing = [];
for (const name of names) {
  const asset = path.join(publicDir, 'r-station', name + '.svg');
  if (!(await stat(asset, {throwIfNoEntry: false}))?.isFile()) missing.push(asset);
}
if (missing.length) throw Error('缺少站台原素材：\n' + missing.join('\n'));

const {bundle} = await import('@remotion/bundler');
const {selectComposition, renderMedia} = await import('@remotion/renderer');
const stage = await mkdtemp(path.join(root, '.station-render-'));
const out = path.resolve(values.out);
try {
  // Keep the accepted scene byte-identical; its relative JSON import sees the selected plan.
  const entryPoint = path.join(stage, 'index.tsx');
  await copyFile(path.join(scene, 'index.tsx'), entryPoint);
  await writeFile(path.join(stage, 'director-plan.json'), JSON.stringify(plan));
  const serveUrl = await bundle({entryPoint, publicDir, outDir: path.join(stage, 'bundle')});
  const options = {serveUrl, browserExecutable: process.env.CHROME, chromiumOptions: {gl: 'swangle'}};
  const composition = await selectComposition({...options, id: 'Station'});
  await mkdir(out, {recursive: true});
  const movie = path.join(out, 'picture.mp4');
  await renderMedia({...options, composition, codec: 'h264', crf: 18, outputLocation: movie});
  for (const f of new Set([51, 52, 53, 54, 55, 56, cut - 1, cut])) {
    execFileSync('ffmpeg', ['-v','error','-y','-i',movie,'-vf','select=eq(n\\,' + f + ')','-frames:v','1',path.join(out,'F'+f+'.png')]);
  }
} finally {
  await rm(stage, {recursive: true, force: true});
}
