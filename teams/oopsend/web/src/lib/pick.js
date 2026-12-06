// Τυχαία επιλογή περιεχομένου χωρίς επαναλήψεις: κάθε "τράπουλα" μοιράζεται ολόκληρη πριν ξαναανακατευτεί.
import { MEMES, ORIGINAL_LINES, REACTIONS, SONGS } from './extras.js'
import { TEXTS } from './i18n.js'

const decks = new Map()
const lastDrawn = new Map()

function draw(key, size) {
  let deck = decks.get(key)
  if (!deck?.length) {
    deck = Array.from({ length: size }, (_, i) => i)
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[deck[i], deck[j]] = [deck[j], deck[i]]
    }
    // Η νέα τράπουλα δεν ξεκινάει με το φύλλο που μόλις είδαμε
    if (deck.length > 1 && deck.at(-1) === lastDrawn.get(key)) deck.unshift(deck.pop())
    decks.set(key, deck)
  }
  const card = deck.pop()
  lastDrawn.set(key, card)
  return card
}

export function pickContent(tier) {
  return {
    roast: draw(`roast-${tier}`, TEXTS.el.roasts[tier].length),
    meme: draw(`meme-${tier}`, MEMES[tier].length),
    reaction: draw(`reaction-${tier}`, REACTIONS[tier].length),
    song: draw(`song-${tier}`, SONGS.el[tier].length),
    line: draw(`line-${tier}`, ORIGINAL_LINES[tier].length),
  }
}
