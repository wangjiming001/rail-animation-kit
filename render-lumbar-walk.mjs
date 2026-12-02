import {once} from 'node:events';
import {spawn} from 'node:child_process';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {dirname, join} from 'node:path';
import puppeteer from 'puppeteer-core';
import {moves, railSchedule, sizes} from './scripts/story-plan.mjs';

const planPath=process.argv[2];
if(!planPath) throw new Error('Usage: node render-lumbar-walk.mjs animation-plan.json [--check] [--plan-camera]');
const plan=JSON.parse(await readFile(planPath,'utf8'));
const schedule=railSchedule(plan,[0,1,2,3].map((sceneShot)=>({id:sceneShot+1,sceneShot})));
const planCamera=process.argv.includes('--plan-camera');
if(planCamera){
  for(const shot of plan.shots){
    if(!moves.includes(shot.move)||!sizes.includes(shot.size)||shot.id===1&&shot.move==='orbit') {
      throw new Error(`镜头 ${shot.id} 使用了当前素材无法执行的景别或运镜。`);
    }
  }
}
const folder=dirname(planPath);
await mkdir(folder,{recursive:true});
const browser=await puppeteer.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,pipe:true,
  args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
let encoder;
try{
  const page=await browser.newPage();
  page.on('pageerror',error=>console.error(error.message));
  await page.setContent('<!doctype html><html lang="zh"><meta charset="utf-8"><body style="margin:0"></body></html>');
  await page.addScriptTag({type:'module',path:'lumbar-walk.bundle.js'});
  await page.waitForFunction(()=>typeof window.drawLumbar==='function');
  async function draw(shot,t,frame,format){
    const {size,move}=plan.shots[shot-1];
    const cue=planCamera?{size,move}:null;
    const image=await page.evaluate((shot,t,seconds,format,cue)=>{
      window.drawLumbar(shot,t,seconds,cue);
      return document.querySelector('canvas').toDataURL(format,.94).split(',')[1];
    },shot,t,frame/plan.fps,format,cue);
    return Buffer.from(image,'base64');
  }
  if(process.argv.includes('--check')){
    for(const shot of plan.shots){
      const middle=Math.floor((shot.a+shot.b)/2);
      await writeFile(join(folder,`shot-${shot.id}.png`),await draw(shot.id,.5,middle,'image/png'));
    }
  }else{
    const output=join(folder,'lumbar-walk.mp4');
    encoder=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate',String(plan.fps),'-c:v','mjpeg','-i','pipe:0',
      '-an','-c:v','libx264','-crf','18','-preset','fast','-pix_fmt','yuv420p','-movflags','+faststart',output],{stdio:['pipe','inherit','inherit']});
    const finished=once(encoder,'close');
    for(const [index,{frames}] of schedule.entries()){
      const {a,id}=plan.shots[index];
      console.log(`Shot ${id} · ${frames} frames`);
      for(let f=0;f<frames;f++){
        const jpg=await draw(id,frames===1?0:f/(frames-1),a+f,'image/jpeg');
        if(!encoder.stdin.write(jpg)) await once(encoder.stdin,'drain');
      }
    }
    encoder.stdin.end();
    const [code]=await finished;
    if(code!==0) throw new Error(`FFmpeg returned ${code}`);
    console.log(output);
  }
}finally{
  if(encoder?.exitCode===null) encoder.kill();
  await browser.close();
}
