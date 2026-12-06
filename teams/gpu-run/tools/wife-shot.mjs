import { chromium } from 'playwright';
const OUT='/tmp/claude-0/s/592362424350/scratchpad/shots';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const p=await b.newPage({viewport:{width:390,height:844}});
await p.goto('http://127.0.0.1:5173/',{waitUntil:'load'});
await sleep(2600);
await p.click('#btn-play'); await sleep(250); await p.click('#btn-skip'); await sleep(1500);
await p.evaluate(()=>{
  const s=window.__gpurun.sim;
  s.track.obstacles=[];
  s.chase='near'; s.hitWindow=8; s.chaseGap=5.2;
});
await sleep(1400);
await p.screenshot({path:`${OUT}/wife-near.png`});
await b.close();
