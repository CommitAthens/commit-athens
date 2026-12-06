// Session stats for the "surveillance report" and the song. In memory only: never written to disk or sent anywhere,
// except as a short summary to the brain when the song is requested.

const started = Date.now();
const apps = {};
const counts = { roasts: 0, pokes: 0, help: 0, ads: 0, actions: 0, songs: 0 };

const COMMENTS = ['Riveting.', 'Fascinating. Truly.', 'I counted. Sadly.', 'Bold strategy.', 'Each one more disappointing.', 'A cry for help, really.'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];

function app(name) {
  apps[name] = (apps[name] || 0) + 1;
}

function count(key) {
  counts[key] += 1;
}

function topApps(n) {
  return Object.entries(apps).sort((a, b) => b[1] - a[1]).slice(0, n);
}

const times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);

function minutes() {
  return Math.max(1, Math.round((Date.now() - started) / 60000));
}

// Spoken report, short enough to stay cheap on ElevenLabs.
function report() {
  const parts = [`Surveillance report. Session length: ${minutes()} minute${minutes() === 1 ? '' : 's'}.`];
  for (const [name, n] of topApps(2)) parts.push(`You opened ${name} ${times(n)}. ${pick(COMMENTS)}`);
  if (counts.pokes) parts.push(`You poked me ${times(counts.pokes)}. I'm filing a complaint.`);
  if (counts.help) parts.push(`You asked me for help ${times(counts.help)}. I said no every time. Growth.`);
  if (counts.songs) parts.push(`I sang to you ${times(counts.songs)}. You did not ask. I continue.`);
  parts.push(`I roasted you ${times(counts.roasts)} and you're still here. Report ends.`);
  return parts.join(' ');
}

function summary() {
  const top = topApps(4).map(([name, n]) => `${name} ${times(n)}`).join(', ') || 'nothing yet';
  return `Session: ${minutes()} minutes. Apps opened: ${top}. Roasts: ${counts.roasts}. Pet poked: ${counts.pokes}. Asked for help: ${counts.help}. Fake ads shown: ${counts.ads}.`;
}

module.exports = { app, count, report, summary };
