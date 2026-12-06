/** Ενσωματώνει τα μοντέλα στο αυτόνομο αρχείο, ώστε να παίζει χωρίς δίκτυο. */
import { readFileSync, writeFileSync } from 'node:fs';
const files = ['hero-rigged.glb', 'chip.glb', 'server.glb', 'wife.glb', 'floral-chaser.glb', 'hero-rig.json'];
const payload = {};
let total = 0;
for (const f of files) {
  const buf = readFileSync(`public/models/${f}`);
  payload[f] = buf.toString('base64');
  total += buf.length;
}
const target = 'dist-single/index.html';
let html = readFileSync(target, 'utf8');
const tag = `<script>window.__GPURUN_MODELS=${JSON.stringify(payload)};</script>`;
html = html.replace('</head>', tag + '</head>');
writeFileSync(target, html);
console.log(`ενσωματώθηκαν ${files.length} μοντέλα (${Math.round(total/1024)} KB) → ` +
  `${Math.round(html.length/1024)} KB συνολικά`);
