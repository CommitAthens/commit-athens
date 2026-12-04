import { chromium } from 'playwright';
const OUT='/tmp/claude-0/s/592362424350/scratchpad/shots';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const p=await b.newPage({viewport:{width:900,height:900}});
p.on('pageerror',e=>console.log('ΣΦΑΛΜΑ:',e.message));
await p.goto('http://127.0.0.1:5173/',{waitUntil:'load'});
await sleep(2600);
await p.click('#btn-play'); await sleep(250); await p.click('#btn-skip'); await sleep(1500);
// κλείνουμε το HUD και φέρνουμε την κάμερα μπροστά στον ήρωα
await p.evaluate(()=>{ document.getElementById('hud').style.display='none'; window.__gpurun.sim.pause(); });
for (const [name, cam, look] of [
  ['front', [0, 1.05, -3.2], [0, 1.0, 0]],
  ['side',  [3.0, 1.05, -0.4], [0, 1.0, 0]],
  ['face',  [0.12, 1.58, -1.15], [0, 1.5, 0]]
]) {
  await p.evaluate(({cam, look}) => {
    const g = window.__gpurun;
    const r = g.renderer;
    g.renderer.freezeCam = true;
    const c = r.camera, s = g.sim.player;
    c.position.set(s.x + cam[0], cam[1], s.z + cam[2]);
    c.lookAt(s.x + look[0], look[1], s.z + look[2]);
    c.fov = 42; c.updateProjectionMatrix();
    r.renderer.render(r.scene, c);
  }, {cam, look});
  await p.screenshot({path:`${OUT}/hero-${name}.png`});
}
await b.close();
