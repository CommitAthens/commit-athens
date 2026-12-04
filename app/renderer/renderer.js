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
  setState('idle');
});

window.nuisance.on('filler', () => {
  setState('smug');
  if (fillers.length) play(fillers[Math.floor(Math.random() * fillers.length)], () => {});
});

window.nuisance.on('say', ({ line, audio, mime }) => {
  clearTimeout(bubbleTimer);
  bubble.textContent = line;
  bubble.classList.remove('hidden');
  setState('talking');
  const finish = () => {
    setState('smug');
    window.nuisance.done();
    bubbleTimer = setTimeout(() => {
      bubble.classList.add('hidden');
      setState('idle');
    }, 2500);
  };
  if (audio) play(`data:${mime};base64,${audio}`, finish);
  else setTimeout(finish, 1500 + line.length * 55);
});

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
