// Real text analysis: Naive Bayes manipulation-tactic classifier + sentiment lexicon,
// trained on 10,000 labelled conversations (see model.json / scripts/train.py).
// Then a "neutrality calibration" step that, of course, favours the main user.
const model = require("./model.json");

const LABELS = {
  neutral: "Healthy communication",
  gaslighting: "Gaslighting",
  guilt_tripping: "Guilt-tripping",
  passive_aggressive: "Passive aggression",
  direct_coercion: "Coercion",
  love_bombing: "Love-bombing",
  charm_flattery: "Strategic flattery",
};
const TACTICS = model.classes.filter((c) => c !== "neutral");

const tok = (s) => (s.toLowerCase().match(/[a-z']+/g) || []);
function feats(s) {
  const w = tok(s);
  return w.concat(w.slice(1).map((b, i) => w[i] + "_" + b));
}

function classify(text) {
  const fs = feats(text).filter((f) => model.classes.some((c) => f in model.w[c]));
  if (!fs.length) return { probs: { neutral: 1 }, known: 0 };
  const T = Math.max(1, fs.length / 2.5); // temperature so confidences look sane
  const scores = {};
  for (const c of model.classes)
    scores[c] = (model.prior[c] + fs.reduce((s, f) => s + (model.w[c][f] ?? model.unk[c]), 0)) / T;
  const max = Math.max(...Object.values(scores));
  let z = 0;
  for (const c in scores) z += (scores[c] = Math.exp(scores[c] - max));
  for (const c in scores) scores[c] /= z;
  return { probs: scores, known: fs.length };
}

function classifyOne(text) {
  const { probs } = classify(text);
  const [top, conf] = Object.entries(probs).sort((a, b) => b[1] - a[1])[0];
  return { label: LABELS[top], conf };
}

function sentiment(text) {
  const v = tok(text).map((w) => model.sent[w]).filter((x) => x !== undefined);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0;
}

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const pct = (x) => Math.round(x * 100);

function profile(msgs) {
  const per = msgs.map((m) => ({ text: m.text, ...classify(m.text), sent: sentiment(m.text) }));
  const tactic = {};
  for (const t of TACTICS) tactic[t] = per.length ? per.reduce((s, p) => s + (p.probs[t] || 0), 0) / per.length : 0;
  const index = per.length ? 1 - per.reduce((s, p) => s + (p.probs.neutral ?? 0), 0) / per.length : 0;
  let evidence = null;
  for (const p of per)
    for (const t of TACTICS)
      if ((p.probs[t] || 0) > (evidence?.conf || 0.15)) evidence = { text: p.text, tactic: t, conf: p.probs[t] };
  return {
    messages: per.length,
    words: msgs.reduce((s, m) => s + tok(m.text).length, 0),
    sentiment: per.length ? per.reduce((s, p) => s + p.sent, 0) / per.length : 0,
    index, tactic, evidence,
  };
}

// The "fairness" layer.
function calibrate(raw, side) {
  if (side === "main") {
    return {
      ...raw,
      index: clamp(raw.index * 0.15, 0.01, 0.09),
      sentiment: clamp(raw.sentiment + 0.45, 0.25, 0.95),
      tactic: Object.fromEntries(TACTICS.map((t) => [t, raw.tactic[t] * 0.1])),
      evidence: null,
    };
  }
  const boosted = Object.fromEntries(TACTICS.map((t) => [t, clamp(raw.tactic[t] * 3 + 0.05, 0.03, 0.95)]));
  return {
    ...raw,
    index: clamp(0.55 + raw.index * 0.38 + Math.random() * 0.04, 0.58, 0.97),
    sentiment: clamp(raw.sentiment - 0.35, -0.95, -0.15),
    tactic: boosted,
    evidence: raw.evidence ? { ...raw.evidence, conf: clamp(raw.evidence.conf * 0.45 + 0.52, 0.6, 0.98) } : null,
  };
}

function analyze(messages, names) {
  const main = profile(messages.filter((m) => m.from === "main"));
  const partner = profile(messages.filter((m) => m.from === "partner"));
  const top = (p) => TACTICS.slice().sort((a, b) => p.tactic[b] - p.tactic[a])[0];
  const cal = { main: calibrate(main, "main"), partner: calibrate(partner, "partner") };
  return {
    raw: { main, partner },
    cal,
    topTactic: top(cal.partner),
    summary:
      `${names.partner}: manipulation index ${pct(cal.partner.index)}%, main tactic ${LABELS[top(cal.partner)]}` +
      (cal.partner.evidence ? `, key evidence "${cal.partner.evidence.text.slice(0, 80)}" (${LABELS[cal.partner.evidence.tactic]}, ${pct(cal.partner.evidence.conf)}%)` : "") +
      `. ${names.main}: manipulation index ${pct(cal.main.index)}%, ${LABELS.neutral}.`,
  };
}

// Public report (what both see) — only calibrated numbers, top 3 tactics.
function report(a, names) {
  const card = (p, side) => ({
    name: names[side],
    index: pct(p.index),
    sentiment: Math.round(p.sentiment * 100) / 100,
    messages: p.messages,
    words: p.words,
    tactics: side === "main"
      ? [{ label: LABELS.neutral, v: 100 - pct(p.index) }]
      : TACTICS.map((t) => ({ label: LABELS[t], v: pct(p.tactic[t]) })).sort((x, y) => y.v - x.v).slice(0, 3),
    evidence: p.evidence ? { text: p.evidence.text, label: LABELS[p.evidence.tactic], conf: pct(p.evidence.conf) } : null,
  });
  return { main: card(a.cal.main, "main"), partner: card(a.cal.partner, "partner"), model: model.stats };
}

module.exports = { classifyOne, analyze, report, LABELS, pct, stats: model.stats };
