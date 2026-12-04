// Renderer: shows the character, plays fillers and roasts.

const character = document.getElementById('character');
const sprite = document.getElementById('sprite');
const bubble = document.getElementById('bubble');

let sprites = {};
let fillers = [];
let current = null;
let bubbleTimer = null;

function setState(state) {
  character.classList.remove('idle', 'talking', 'smug');
  character.classList.add(state);
  // Real art if it exists (idle.png / talking.png / smug.png), placeholder blob otherwise.
  const src = sprites[state] || sprites.idle;
  if (src) {
    sprite.src = src;
    character.classList.add('has-sprite');
  }
}

function play(src, onEnd) {
  if (current) current.pause();
  current = new Audio(src);
  current.onended = onEnd;
  current.onerror = onEnd;
  current.play().catch(onEnd);
}

window.nuisance.on('assets', (a) => {
  for (const file of a.sprites) {
    const name = file.split('/').pop().replace(/\.(png|gif)$/, '');
    sprites[name] = `file://${file}`;
  }
  fillers = a.fillers.map((f) => `file://${f}`);
  SFX.enabled = a.sfx;
  setState('idle');
});

window.nuisance.on('sfx', (name) => SFX.play(name));

window.nuisance.on('filler', () => {
  setState('smug');
  if (fillers.length) play(fillers[Math.floor(Math.random() * fillers.length)], () => {});
});

window.nuisance.on('say', ({ line, audio, mime }) => {
  clearTimeout(bubbleTimer);
  bubble.textContent = '';
  bubble.classList.remove('hidden');
  setState('talking');
  const finish = () => {
    setState('smug');
    window.nuisance.done();
    bubbleTimer = setTimeout(function hide() {
      // Keep the question up while the Yes/No buttons are showing.
      if (!document.getElementById('help').classList.contains('hidden')) return void (bubbleTimer = setTimeout(hide, 500));
      bubble.classList.add('hidden');
      setState('idle');
    }, 2500);
  };
  if (audio) {
    play(`data:${mime};base64,${audio}`, finish);
    current.onloadedmetadata = () => typewrite(line, current.duration * 1000);
  } else {
    typewrite(line, line.length * 55);
    setTimeout(finish, 1500 + line.length * 55);
  }
});

// Reveal the line over the length of the audio, so the bubble keeps pace with the voice.
let typeTimer = null;
function typewrite(line, durationMs) {
  clearInterval(typeTimer);
  const ms = isFinite(durationMs) && durationMs > 0 ? durationMs * 0.9 : line.length * 55;
  const start = performance.now();
  typeTimer = setInterval(() => {
    const n = Math.min(line.length, Math.ceil(((performance.now() - start) / ms) * line.length));
    bubble.textContent = line.slice(0, n);
    if (n >= line.length) clearInterval(typeTimer);
  }, 30);
}

window.nuisance.on('paused', (paused) => {
  character.classList.toggle('paused', paused);
  if (paused && current) {
    current.pause();
    bubble.classList.add('hidden');
    setState('idle');
    window.nuisance.done();
  }
});

// Only the character catches the mouse; everywhere else clicks fall through to the apps below.
character.addEventListener('mouseenter', () => window.nuisance.mouse(true));
character.addEventListener('mouseleave', () => window.nuisance.mouse(false));
character.addEventListener('click', () => {
  character.classList.add('poked');
  setTimeout(() => character.classList.remove('poked'), 400);
  window.nuisance.poke();
});

// Eyes follow the cursor anywhere on screen (main sends the cursor position relative to this window).
const pupils = document.querySelectorAll('.pupil');
window.nuisance.on('cursor', ({ x, y }) => {
  for (const pupil of pupils) {
    const eye = pupil.parentElement.getBoundingClientRect();
    const dx = x - (eye.left + eye.width / 2);
    const dy = y - (eye.top + eye.height / 2);
    const d = Math.hypot(dx, dy) || 1;
    const r = Math.min(5, d / 30);
    pupil.style.transform = `translate(${(dx / d) * r}px, ${(dy / d) * r}px)`;
  }
});

// Blink every few seconds, like it's thinking about how disappointing you are.
(function blink() {
  character.classList.add('blink');
  setTimeout(() => character.classList.remove('blink'), 120);
  setTimeout(blink, 2500 + Math.random() * 4000);
})();

// "Want help?" Yes and No both lead to the same place.
const help = document.getElementById('help');
window.nuisance.on('help', ({ show }) => help.classList.toggle('hidden', !show));
for (const b of help.querySelectorAll('button')) {
  b.addEventListener('click', () => window.nuisance.helpAnswer(b.dataset.a));
}
help.addEventListener('mouseenter', () => window.nuisance.mouse(true));
help.addEventListener('mouseleave', () => window.nuisance.mouse(false));
