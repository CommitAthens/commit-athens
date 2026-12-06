// One fake error dialog. Any button = OK: closes this one and (once, up to depth 2) spawns another.
// The title-bar X and the "close" link always just close it.

const params = new URLSearchParams(location.search);
const d = DIALOGS[Number(params.get('i')) % DIALOGS.length];
const depth = Number(params.get('depth') || 1);
const sfxChance = Number(params.get('sfx') || 0);
SFX.enabled = sfxChance > 0;
const maybe = (name) => Math.random() < sfxChance && SFX.play(name);

document.getElementById('title').textContent = d.title;
document.getElementById('icon').textContent = d.icon;
document.getElementById('text').textContent = d.text;
maybe(Math.random() < 0.7 ? 'bonk' : 'ding');

let spawned = false;
for (const label of d.buttons) {
  const b = document.createElement('button');
  b.textContent = label;
  b.addEventListener('click', () => {
    maybe('bonk');
    if (!spawned && depth < 2) window.popup.ok(depth);
    spawned = true;
    setTimeout(() => window.close(), 120);
  });
  document.getElementById('buttons').appendChild(b);
}

const close = (e) => {
  e.preventDefault();
  window.close();
};
document.getElementById('real-x').addEventListener('click', close);
document.getElementById('real-close').addEventListener('click', close);
