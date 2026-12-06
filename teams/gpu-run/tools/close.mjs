import { chromium } from 'playwright';
const OUT='/tmp/claude-0/s/592362424350/scratchpad/shots';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const p=await b.newPage({viewport:{width:900,height:700}});
await p.goto('http://127.0.0.1:5173/',{waitUntil:'load'});
await sleep(2600);
await p.click('#btn-play'); await sleep(250); await p.click('#btn-skip'); await sleep(1200);
await p.evaluate(()=>{
  const g=window.__gpurun, s=g.sim, r=g.renderer;
  s.track.obstacles=[]; s.track.chips=[];
  const z=s.player.z;
  s.track.obstacles.push({id:1,kind:'cart',lane:-1,z:z-9,destroyed:false,consumed:false,zone:0});
  s.track.obstacles.push({id:2,kind:'rack',lane:1,z:z-10,destroyed:false,consumed:false,zone:0});
  for(let i=0;i<4;i++) s.track.chips.push({id:50+i,lane:0,z:z-7-i*2.2,y:1.1,taken:false});
  s.pause();
  r.freezeCam=true;
  r.camera.position.set(s.player.x+0.2, 2.6, z+2.5);
  r.camera.lookAt(s.player.x, 1.0, z-10);
  r.camera.fov=55; r.camera.updateProjectionMatrix();
  document.getElementById('hud').style.display='none';
});
await sleep(500);
await p.evaluate(()=>{const r=window.__gpurun.renderer; r.renderer.render(r.scene,r.camera);});
await p.screenshot({path:`${OUT}/close.png`});
await b.close();
