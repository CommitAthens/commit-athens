import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath:'/usr/bin/google-chrome',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const p = await b.newPage({ viewport:{width:1440, height:860}});
p.on('pageerror', e=>console.log('ΣΦΑΛΜΑ:', e.message));
await p.goto('http://127.0.0.1:5173/tools/model-preview.html', {waitUntil:'load'});
await p.waitForFunction(()=>window.__ready===true, {timeout:60000}).catch(()=>console.log('λήξη χρόνου'));
await new Promise(r=>setTimeout(r,800));
await p.screenshot({path:'/tmp/claude-0/s/592362424350/scratchpad/shots/models.png', fullPage:true});
await b.close();
