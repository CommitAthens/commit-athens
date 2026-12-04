// Overlay entry point: wire the stage to the main process, then hand over
// to the director.
import { stage } from './stage.js';
import { sfx } from './sfx.js';
import { createDirector } from './director.js';

const bridge = window.frayme;
const params = new URLSearchParams(location.search);

stage.init(document.getElementById('stage'));
stage.onCapture = (on) => bridge.send('mouse-capture', on);

const director = createDirector({ bridge });

bridge.on('cursor', (c) => stage.setCursor(c.x, c.y, c.down));
bridge.on('world', (w) => {
  stage.world = w;
  if (Number.isFinite(w.ground)) stage.setGround(w.ground);
  if (Number.isFinite(w.top)) stage.top = w.top;
});
bridge.on('settings', (s) => {
  stage.settings = s;
  sfx.setEnabled(s.sfx !== false);
  director.onSettings(s);
});
bridge.on('files', (files) => director.onFiles(files));
bridge.on('command', (c) => director.command(c.type));

bridge.send('ready');

// Dev pages (scripts/snap.js) have no main process: start from the query.
if (params.has('dev')) {
  stage.settings = { chaos: 2, popMinSec: 3, popMaxSec: 5, fakeDialogs: true, graffiti: true, bets: true, sandboxName: 'Test' };
  director.onSettings(stage.settings);
  director.onFiles(
    ['final_final_v3_REAL.docx', 'taxes_2019_do_not_open.pdf', 'definitely_not_passwords.txt', 'IMG_4032.png', 'budget_lol.xlsx'].map(
      (name) => ({ name, isDir: false }),
    ),
  );
  director.command(params.get('dev') || 'demo');
}
