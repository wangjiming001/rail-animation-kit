import {verifyWorkshopSeven} from "../rail/workshop-seven.mjs";
import {verifyMineSeven} from "../rail/mine-seven.mjs";
import {verifyMinerFrames} from "../rail/mine-character.mjs";
import {verifyAssetFrames} from "../rail/asset-policy.mjs";
import {railSkills,railWebpack} from "./rail-skills-input.mjs";
// Draft render for notes (540x960 by default): the same browser + GL as the gate and the final (Chrome, ANGLE), so the
// ink / lens / grade show up, then the mix is muxed in. Not a final: no FX gate, crf 20.
// usage: node scripts/render_draft.mjs <Composition> <out.mp4> <mix.wav> [--scale 0.5] [--range a-b] [--concurrency n] (a big world: n=3, else the GPU runs out: D3D 0x8007000e)
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
const TMP = process.env.REMOTION_TMP || (await import("node:os")).tmpdir();
fs.mkdirSync(TMP, { recursive: true }); process.env.TEMP = process.env.TMP = TMP;
const generated = {...railSkills(), ...(process.argv.includes("--face-relight") ? {faceRelight:true} : {})};
const { bundle } = await import("@remotion/bundler");
const { renderMedia, selectComposition } = await import("@remotion/renderer");

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const [comp, out, mix] = args;
const range = opt("--range", null)?.split("-").map(Number) ?? null;
// Chrome to render with: CHROME_PATH if set, else the usual Windows/macOS/Linux install, else null (Remotion uses its own browser)
const CHROME_CANDIDATES = [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/usr/bin/chromium",
];
const browserExecutable = process.env.CHROME_PATH || CHROME_CANDIDATES.find((p) => fs.existsSync(p)) || null;
const chromiumOptions = { gl: process.env.REMOTION_GL || "angle" };
const serveUrl = await bundle({ entryPoint: path.resolve(process.env.BRIDGE_ENTRY || "src/index.ts"), publicDir: path.resolve("public"), ...(generated.railSkills ? {webpackOverride:railWebpack} : {}) });
const composition = await selectComposition({ serveUrl, id: comp, inputProps: generated, browserExecutable, chromiumOptions });
const silent = out.replace(/\.mp4$/, "_silent.mp4");
let last = -1;
const fx = new Set();
const railFrames=new Map(), railPost=new Map();
await renderMedia({ composition, serveUrl, inputProps: generated, codec: "h264", crf: 20, scale: Number(opt("--scale", "0.5")), outputLocation: silent,
  browserExecutable, chromiumOptions, timeoutInMilliseconds: 300000, ...(opt("--concurrency", null) ? { concurrency: Number(opt("--concurrency", null)) } : {}), ...(range ? { frameRange: range } : {}),
  onBrowserLog: (l) => { if (l.text.includes("[FX]")) fx.add(l.text.trim()); if(l.text.startsWith("RAIL_NATIVE ")) {const f=JSON.parse(l.text.slice(12));railFrames.set(f.frame,f);} if(l.text.startsWith('RAIL_POST ')){const f=JSON.parse(l.text.slice(10));railPost.set(f.frame,f);} },
  onProgress: ({ progress }) => { const p = Math.floor(progress * 10); if (p !== last) { last = p; console.log(`render ${Math.round(progress * 100)} %`); } } });
console.log([...fx].join("\n"));
if(generated.railSkills){
  if(!railFrames.size)throw Error('片段没有实际进入已接技能的原 Rail 镜头，禁止交付');
  if(generated.railSkills.shot==='mine-sift'){
    const seen=[...railFrames.values()].sort((a,b)=>a.frame-b.frame),first=range?.[0]??0,last=range?.[1]??composition.durationInFrames-1;
    for(const f of seen){
      if(!f.executed?.color||!railPost.has(f.frame))throw Error('缺少色彩实际记录 F'+f.frame);
      Object.assign(f.executed.color,railPost.get(f.frame));
    }
    verifyMineSeven(generated.railSkills,seen,first,last);
    verifyAssetFrames(generated.railSkills.assets.panSurface,seen,first,last);
    verifyMinerFrames(generated.railSkills.assets.character,seen,first,last);
  }else if(process.env.RAIL_ENTRY_REQUIRE_ALL==='1'){
    const seen=[...railFrames.values()].sort((a,b)=>a.frame-b.frame);
    verifyWorkshopSeven(generated.railSkills,seen,range?.[0]??0,range?.[1]??composition.durationInFrames-1,railPost);
  }
  fs.writeFileSync(out.replace(/\.mp4$/, "_rail-native-trace.json"),JSON.stringify([...railFrames.values()].sort((a,b)=>a.frame-b.frame),null,2));
}
const ss = range ? (range[0] / composition.fps).toFixed(4) : "0"; // a range clip takes its own slice of the mix
execSync(`ffmpeg -y -loglevel error -i "${silent}" -ss ${ss} -i "${mix}" -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 192k -shortest "${out}"`);
console.log("draft:", out);
