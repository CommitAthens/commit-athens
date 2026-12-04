// Όλη η "AI" του OopSend: απλοί κανόνες που τρέχουν μόνο στον browser.
// Επιστρέφει μόνο ids και αριθμούς. Τα κείμενα βρίσκονται στο i18n.js.

const normalize = (text) =>
  text.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/['’΄]/g, '')

// Ταιριάζει μόνο από την αρχή λέξης, ώστε π.χ. το "hey" να μην πιάνει το "they".
const has = (...phrases) => {
  const pattern = new RegExp(`(?<!\\p{L})(?:${phrases.join('|')})`, 'u')
  return ({ clean }) => pattern.test(clean)
}

const RED_FLAGS = [
  { id: 'miss', points: 26, test: has('μου λειπεις', 'μου ελειψες', 'miss you', 'miss u', 'missing you', 'mou leipeis') },
  { id: 'love', points: 24, test: has('αγαπω', 'σαγαπω', 'love you', 'love u', 'agapw', 'agapo', 'sagapw', 'sagapo') },
  { id: 'comeback', points: 20, test: has('γυρνα', 'τα ξαναβρ', 'ευκαιρια', 'ξανα μαζι', 'come back', 'take me back', 'another chance', 'gurna', 'gyrna') },
  { id: 'sorry', points: 15, test: has('συγγνωμη', 'συγνωμη', 'sorry', 'signomi', 'sygnomi') },
  { id: 'drunk', points: 22, test: has('ηπια', 'μεθυσ', 'ποτακι', 'drunk', 'methus') },
  { id: 'wyd', points: 12, test: has('τι κανεις', 'ti kaneis', 'wyd', 'hey', 'what are you doing', 'u up', 'good ?night', 'καληνυχτα', 'kalinuxta') },
  { id: 'essay', points: 18, test: ({ raw }) => raw.length > 180 },
  {
    id: 'caps',
    points: 14,
    test: ({ raw }) => {
      const letters = raw.match(/\p{L}/gu) ?? []
      const caps = raw.match(/\p{Lu}/gu) ?? []
      return letters.length > 5 && caps.length / letters.length > 0.6
    },
  },
  { id: 'punctuation', points: 10, test: ({ raw }) => /[!?;]{2,}|\.{3,}/.test(raw) },
  { id: 'emoji', points: 12, test: ({ raw }) => /😭|🥺|💔|😢|🥹/u.test(raw) },
  { id: 'night', points: 15, test: ({ hour }) => hour < 5 },
]

const VERDICT_EMOJI = { low: '😌', mid: '😬', high: '💀', max: '🚨' }

const ROASTS_PER_TIER = 4

// Σε μηνύματα που δείχνουν πραγματικό κίνδυνο δεν κάνουμε πλάκα.
const CRISIS = [
  'αυτοκτον', 'να πεθανω', 'θελω να πεθ', 'δεν θελω να ζω', 'να σκοτωθω', 'θα σκοτωθω',
  'kill myself', 'want to die', 'end my life', 'dont want to live', 'suicid',
  'na pethanw', 'na pethano', 'autokton',
]

// Σταθερό hash, ώστε το ίδιο μήνυμα να βγάζει πάντα τα ίδια νούμερα.
const hash = (text) => [...text].reduce((h, ch) => (Math.imul(h, 31) + ch.codePointAt(0)) >>> 0, 7)

const tierFor = (score) => (score < 40 ? 'low' : score < 65 ? 'mid' : score < 85 ? 'high' : 'max')

export function analyze(message, now = new Date()) {
  const raw = message.trim()
  const clean = normalize(raw)

  if (CRISIS.some((p) => clean.includes(p))) return { crisis: true }

  const seed = hash(clean)
  const context = { raw, clean, hour: now.getHours() }
  const flags = RED_FLAGS.filter((flag) => flag.test(context))
  const total = flags.reduce((sum, flag) => sum + flag.points, 18 + (seed % 22))
  const regret = Math.min(99, total)
  const cryingHours = Math.round(((regret / 100) ** 2 * 14 + (seed % 20) / 10) * 10) / 10
  const tier = tierFor(regret)

  return {
    crisis: false,
    regret,
    cryingHours,
    flags: flags.map((flag) => flag.id),
    tier,
    emoji: VERDICT_EMOJI[tier],
    roastIndex: seed % ROASTS_PER_TIER,
    memeIndex: seed >>> 3,
  }
}
