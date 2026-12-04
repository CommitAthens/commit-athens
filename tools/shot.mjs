import { chromium } from 'playwright';
const OUT='/tmp/claude-0/s/592362424350/scratchpad/shots';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const ctx=await b.newContext({viewport:{width:390,height:844}});
const p=await ctx.newPage();
const errs=[]; p.on('pageerror',e=>errs.push(e.message));
p.on('console',m=>{if(m.type()==='error')errs.push(m.text());});
await p.goto(process.env.URL||'http://127.0.0.1:5173/',{waitUntil:'load'});
await sleep(2500);
await p.screenshot({path:`${OUT}/new-1-title.png`});
await p.click('#btn-play'); await sleep(260); await p.click('#btn-skip'); await sleep(2000);
await p.screenshot({path:`${OUT}/new-2-run.png`});
await p.keyboard.press('ArrowUp'); await sleep(320);
await p.screenshot({path:`${OUT}/new-3-jump.png`});
await sleep(900); await p.keyboard.press('ArrowDown'); await sleep(260);
await p.screenshot({path:`${OUT}/new-4-slide.png`});
// πλησίασμα συζύγου
await p.evaluate(()=>{const s=window.__gpurun.sim; s.chase='near'; s.hitWindow=8; s.chaseGap=6;});
await sleep(900);
await p.screenshot({path:`${OUT}/new-5-wife.png`});
console.log('σφάλματα:', errs.length, errs.slice(0,4));
await b.close();
