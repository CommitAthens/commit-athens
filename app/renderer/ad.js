// One fake ad. The big X dodges the cursor; the small "close ad" link always really closes it.

const params = new URLSearchParams(location.search);
const ad = ADS[Number(params.get('i')) % ADS.length];
// sfx = chance (0..1) that a sound plays on each event; 0 means sounds are off.
const sfxChance = Number(params.get('sfx') || 0);
SFX.enabled = sfxChance > 0;
const maybe = (name) => Math.random() < sfxChance && SFX.play(name);
// Arrival sound: mostly a ding or bonk, now and then the full modem screech.
maybe(Math.random() < 0.2 ? 'modem' : Math.random() < 0.5 ? 'ding' : 'bonk');
document.getElementById('title').textContent = ad.title;
document.getElementById('body').textContent = ad.body;
document.getElementById('cta').textContent = ad.cta;

// Fake countdown: hits zero, then the offer "extends" back to 9 seconds. Forever.
let left = 9;
setInterval(() => {
  left = left <= 0 ? 9 : left - 1;
  document.getElementById('count').textContent = `00:00:0${left}`;
}, 1000);

// The fake X runs away the first few times you go for it.
const fakeX = document.getElementById('fake-x');
let dodges = 0;
fakeX.addEventListener('mouseenter', () => {
  if (dodges++ >= 3) return;
  maybe('denied');
  fakeX.style.transform = `translate(${-40 - Math.random() * 180}px, ${Math.random() * 60}px)`;
});
fakeX.addEventListener('click', () => window.close());

// The CTA does nothing useful.
document.getElementById('cta').addEventListener('click', () => {
  const el = document.getElementById('ad');
  el.classList.remove('shake');
  void el.offsetWidth;
  el.classList.add('shake');
  document.getElementById('cta').textContent = 'PROCESSING... (NOT REALLY)';
});

document.getElementById('real-close').addEventListener('click', (e) => {
  e.preventDefault();
  window.close();
});
