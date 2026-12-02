import {readFile,mkdir} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {dirname, join} from 'node:path';
import {parseArgs} from 'node:util';
import puppeteer from 'puppeteer-core';
import {railSchedule} from './scripts/story-plan.mjs';

const {values: options} = parseArgs({strict: false, options: {
  plan: {type: 'string'}, map: {type: 'string'}, output: {type: 'string'},
}});
if (Boolean(options.plan) !== Boolean(options.map)) throw new Error('按分镜渲染时请同时传入 --plan 和 --map。');
const plan = options.plan ? JSON.parse(await readFile(options.plan, 'utf8')) : undefined;
const schedule = plan
  ? railSchedule(plan, JSON.parse(await readFile(options.map, 'utf8')))
  : [51,52,33,54].map((frames, sceneShot) => ({frames, sceneShot, from: 0, to: 1}));
const fps = plan?.fps ?? 24;
const output = options.output ?? (options.plan ? join(dirname(options.plan), 'rail-preview.mp4') : 'out/rick-space-study/space-cabin-current.mp4');
await mkdir(dirname(output),{recursive:true});
let browser;
let encoder;
try{
  browser = await puppeteer.launch({executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium',headless:true,pipe:true,args:[
    '--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader',
  ]});
  const page = await browser.newPage();
  page.on('pageerror',error=>console.error(error));
  const html=await readFile('rick-space-study.html','utf8');
  await page.setContent(html.replace('<script type="module" src="rick-space-study.bundle.js"></script>',''));
  await page.addScriptTag({type:'module',path:'rick-space-study.bundle.js'});
  await page.waitForFunction(()=>typeof window.drawSpaceShot==='function');
  const brightCheck=process.argv.includes('--bright-check');
  const faceCheck=process.argv.includes('--face-check');
  const setCheck=process.argv.includes('--set-prop-check');
  const faceShapeCheck=process.argv.includes('--face-shape-check');
  const cabinLightCheck=process.argv.includes('--cabin-light-check');
  if(cabinLightCheck||faceShapeCheck||setCheck||process.argv.includes('--asset-check')){
    const {writeFile}=await import('node:fs/promises');
    const folder=`out/rick-space-study/${cabinLightCheck?'cabin-light-test':faceShapeCheck?'face-shape-test':setCheck?'set-prop-test':'asset-test'}`;
    await mkdir(folder,{recursive:true});
    const frames=cabinLightCheck?[[0,'opening',.18],[1,'approach',.84],[2,'lever',.58]]:
      faceShapeCheck?[[0,'opening',.18],[0,'reaction',.60],[1,'approach',.84]]:
      setCheck?[[0,'opening',.18],[2,'lever',.58]]:[[0,'opening',.18],[0,'reaction',.83]];
    for(const [shot,name,t] of frames){
      for(const revised of [false,true]){
        const png=await page.evaluate((shot,t,revised,setCheck,faceShapeCheck,cabinLightCheck)=>{
          if(cabinLightCheck){
            if(revised) window.drawSpacePreview(shot,t);
            else window.drawSpaceShot(shot,t,'bright','porcelain',true,true);
          }else{
            window.drawSpaceShot(shot,t,'bright','porcelain',faceShapeCheck||setCheck||revised,faceShapeCheck||(setCheck&&revised),faceShapeCheck&&revised);
          }
          return document.querySelector('canvas').toDataURL('image/png').split(',')[1];
        },shot,t,revised,setCheck,faceShapeCheck,cabinLightCheck);
        await writeFile(`${folder}/${name}-${revised?'redesigned':'previous'}.png`,Buffer.from(png,'base64'));
      }
    }
  }else if(faceCheck||brightCheck||process.argv.includes('--lighting-check')){
    const {writeFile}=await import('node:fs/promises');
    const folder='out/rick-space-study/lighting-test';
    await mkdir(folder,{recursive:true});
    const frames=faceCheck?[[0,.18],[1,.84]]:brightCheck?[[0,.18],[1,.84],[2,.58]]:[[0,.18],[1,.84],[2,.58],[3,.80]];
    const presets=faceCheck?['bright','porcelain']:brightCheck?['cyan','bright']:['original','hard','cyan','cyan-ungraded'];
    for(const [shot,t] of frames){
      for(const preset of presets){
        const png=await page.evaluate((shot,t,preset)=>{
          if(preset==='porcelain') window.drawSpaceShot(shot,t,'bright','porcelain');
          else window.drawSpaceShot(shot,t,preset);
          return document.querySelector('canvas').toDataURL('image/png').split(',')[1];
        },shot,t,preset);
        await writeFile(`${folder}/shot-${shot+1}-${preset}.png`,Buffer.from(png,'base64'));
      }
    }
  }else if(process.argv.includes('--check')){
    const {writeFile}=await import('node:fs/promises');
    const folder='out/rick-space-study/current-look';
    await mkdir(folder,{recursive:true});
    for(const [i,t] of [[0,.18],[0,.60],[0,.83],[1,.26],[1,.84],[2,.58],[3,.80]]){
      const png=await page.evaluate((i,t)=>{
        window.drawSpacePreview(i,t);
        return document.querySelector('canvas').toDataURL('image/png').split(',')[1];
      },i,t);
      await writeFile(`${folder}/check-${i}-${Math.round(t*100)}.png`,Buffer.from(png,'base64'));
    }
  }else{
  encoder=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-c:v','mjpeg','-i','pipe:0',
    '-an','-c:v','libx264','-preset','fast','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart',output],{stdio:['pipe','inherit','inherit']});
  const encoded=once(encoder,'close');
  for(const [index,{sceneShot,frames:count,from,to}] of schedule.entries()){
    for(let frame=0;frame<count;frame++){
      const t = count === 1 ? from : from + (to - from) * (frame / (count - 1));
      const jpg=await page.evaluate((shot,t)=>{
        window.drawSpacePreview(shot,t);
        return document.querySelector('canvas').toDataURL('image/jpeg',.93).split(',')[1];
      },sceneShot,t);
      if (!encoder.stdin.write(Buffer.from(jpg,'base64'))) await once(encoder.stdin,'drain');
      if(frame===0||((frame+1)%12===0)) console.log(`Shot ${index+1}/${schedule.length} · ${frame+1}/${count}`);
    }
  }
  encoder.stdin.end();
  const [code]=await encoded;
  if(code!==0) throw new Error(`FFmpeg returned ${code}`);
  console.log(output);
  }
}finally{
  if(encoder?.exitCode===null) encoder.kill();
  await browser?.close();
}
