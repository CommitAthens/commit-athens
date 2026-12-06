import { chromium } from 'playwright';
const OUT='/tmp/claude-0/s/592362424350/scratchpad/shots';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const p=await b.newPage({viewport:{width:390,height:844}});
p.on('pageerror',e=>console.log('ΣΦΑΛΜΑ:',e.message));
await p.goto('http://127.0.0.1:5173/',{waitUntil:'load'});
await sleep(2600);
await p.click('#btn-play'); await sleep(250); await p.click('#btn-skip'); await sleep(1200);
// στήνουμε μια σκηνή με όλα τα είδη μπροστά μας
await p.evaluate(()=>{
  const s = window.__gpurun.sim;
  s.track.obstacles = [];
  s.track.chips = [];
  const z = s.player.z;
  const mk = (kind, lane, dz) => s.track.obstacles.push({id:Math.random()*1e6|0, kind, lane, z: z-dz, destroyed:false, consumed:false, zone:0});
  mk('cart', -1, 22); mk('rack', 0, 26); mk('arm', 1, 24);
  mk('crate', -1, 44);
  for (let i=0;i<6;i++) s.track.chips.push({id:1000+i, lane:1, z: z-30-i*3, y:1.05, taken:false});
  s.pause();
});
await sleep(600);
await p.screenshot({path:`${OUT}/obst-1.png`});
// και από ψηλά για να φανούν τα σχήματα
await p.evaluate(()=>{
  const g=window.__gpurun, r=g.renderer, s=g.sim.player;
  r.freezeCam = true;
  r.camera.position.set(s.x+0.5, 6.5, s.z+3);
  r.camera.lookAt(s.x, 0.8, s.z-28);
  r.camera.fov=52; r.camera.updateProjectionMatrix();
  r.renderer.render(r.scene, r.camera);
  document.getElementById('hud').style.display='none';
});
await sleep(300);
await p.screenshot({path:`${OUT}/obst-2.png`});
await b.close();
