// Memes, τραγούδια και αντιδράσεις ανά επίπεδο μετάνοιας (low, mid, high, max).

// Οι εικόνες φορτώνουν από τη δημόσια λίστα templates του imgflip (api.imgflip.com/get_memes).
const meme = (file, name, el, en) => ({ url: `https://i.imgflip.com/${file}`, name, caption: { el, en } })

export const MEMES = {
  low: [
    meme('145qvv.jpg', 'Squidward window',
      'Εσύ να βλέπεις τους άλλους να στέλνουν στον πρώην',
      'You watching everyone else text their ex'),
    meme('1bij.jpg', 'One Does Not Simply',
      'Δεν στέλνεις απλά "ένα αθώο μηνυματάκι"',
      'One does not simply send "just a casual text"'),
    meme('2xscjb.png', 'You Guys Are Getting Paid',
      'Εσείς παίρνετε απάντηση από τον πρώην;',
      'You guys are getting replies from your ex?'),
    meme('2odckz.jpg', 'Marked Safe From',
      'Σήμερα γλίτωσες (οριακά)',
      'You survived today (barely)'),
  ],
  mid: [
    meme('3oevdk.jpg', 'Bernie, I am once again asking',
      'Εγώ, ζητώντας για άλλη μια φορά λίγη προσοχή',
      'Me, once again asking for a crumb of attention'),
    meme('2fm6x.jpg', 'Waiting Skeleton',
      'Περιμένοντας την απάντηση',
      'Still waiting for that reply'),
    meme('1otk96.jpg', 'Mocking Spongebob',
      '"ΔεΝ μΕ νΟιΆζΕι ΠιΑ"',
      '"i’M tOtAlLy OvEr ThEm"'),
    meme('1ur9b0.jpg', 'Distracted Boyfriend',
      'Εσύ, η αξιοπρέπειά σου και το chat με τον πρώην',
      'You, your dignity, and your ex’s chat'),
  ],
  high: [
    meme('1c1uej.jpg', 'Sad Pablo Escobar',
      'Εσύ 3 λεπτά μετά το "διαβάστηκε"',
      'You, 3 minutes after "seen"'),
    meme('wxica.jpg', 'This Is Fine',
      '"Είμαι μια χαρά, απλά ήθελα να ρωτήσω"',
      '"I’m totally fine, just checking in"'),
    meme('1b42wl.jpg', 'Bike Fall',
      'Εσύ να σαμποτάρεις μόνος/η σου το healing σου',
      'You sabotaging your own healing'),
    meme('3lmzyx.jpg', 'UNO Draw 25 Cards',
      'Μην του/της στείλεις ή τράβα 25 κάρτες. Εσύ:',
      'Don’t text them or draw 25. You:'),
  ],
  max: [
    meme('23ls.jpg', 'Disaster Girl',
      'Η αξιοπρέπειά σου μετά το SEND',
      'Your dignity after pressing SEND'),
    meme('345v97.jpg', 'Woman Yelling At Cat',
      'Οι φίλοι σου vs. εσύ που "δεν έκανες κάτι κακό"',
      'Your friends vs. you who "did nothing wrong"'),
    meme('8d317n.png', 'Absolute Cinema',
      'Το group chat διαβάζοντας το μήνυμά σου',
      'The group chat reading your text'),
    meme('9ehk.jpg', 'Batman Slapping Robin',
      'Ο κολλητός σου πριν προλάβεις να πεις "μα μου λείπει"',
      'Your bestie before you can finish "but I miss them"'),
  ],
}

// Το "vibe" είναι δικό μας κείμενο. Δεν αντιγράφουμε στίχους (πνευματικά δικαιώματα), βάζουμε μόνο link.
const song = (artist, title, el, en) => {
  const query = (text) => encodeURIComponent(`${artist} ${title}${text}`)
  return {
    artist,
    title,
    vibe: { el, en },
    listenUrl: `https://www.youtube.com/results?search_query=${query('')}`,
    lyricsUrl: `https://www.google.com/search?q=${query(' lyrics')}`,
  }
}

const naSoun = song('Μιχάλης Χατζηγιάννης & Δέσποινα Ολυμπίου', 'Να ’σουν αλλιώς',
  'Για όταν ξαναγράφεις το παρελθόν στο μυαλό σου.', 'For when you rewrite the past in your head.')
const dodeka = song('Άννα Βίσση', 'Δώδεκα',
  'Για όταν κοιτάς το ρολόι και το κινητό εναλλάξ.', 'For when you keep checking the clock, then your phone.')
const ypofero = song('Δέσποινα Βανδή', 'Υποφέρω',
  'Για drama σε πλήρη ένταση, με τα παράθυρα κλειστά.', 'For full-volume drama with the windows shut.')
const nyxta = song('Αντώνης Ρέμος', 'Η νύχτα δυο κομμάτια',
  'Για τις 3 το πρωί που όλα μοιάζουν καλή ιδέα.', 'For 3 a.m., when everything looks like a good idea.')
const party = song('Billie Eilish', 'when the party’s over',
  'Για την ησυχία αφού φύγουν όλοι.', 'For the silence after everyone goes home.')
const happier = song('Olivia Rodrigo', 'happier',
  'Για όταν λες "χαίρομαι για σένα" και δεν το εννοείς 100%.', 'For saying "happy for you" and meaning it about 40%.')
const heather = song('Conan Gray', 'Heather',
  'Για σιωπηλή ζήλια με ακουστικά.', 'For quiet jealousy with headphones on.')
const falling = song('Harry Styles', 'Falling',
  'Για υπαρξιακά στο μπαλκόνι.', 'For existential moments on the balcony.')
const license = song('Olivia Rodrigo', 'drivers license',
  'Για βόλτες που "τυχαία" περνάνε από τη γειτονιά του πρώην.', 'For drives that "accidentally" pass your ex’s street.')
const broke = song('Tate McRae', 'you broke me first',
  'Για όταν θυμάσαι ποιος το ξεκίνησε.', 'For when you remember who started it.')
const maniac = song('Conan Gray', 'Maniac',
  'Για όταν ο πρώην ξαναεμφανίζεται από το πουθενά.', 'For when your ex pops up out of nowhere.')
const nobody = song('SZA', 'Nobody Gets Me',
  'Για να πείσεις τον εαυτό σου ότι ήταν μοναδικό.', 'For convincing yourself it was one of a kind.')
const loved = song('Lewis Capaldi', 'Someone You Loved',
  'Για κλάμα στο μπάνιο με καλή ακουστική.', 'For crying in the bathroom for the acoustics.')
const someone = song('Adele', 'Someone Like You',
  'Το επίσημο soundtrack του stalking στο προφίλ.', 'The official soundtrack of profile stalking.')
const traitor = song('Olivia Rodrigo', 'traitor',
  'Για όταν βλέπεις με ποιον βγαίνει τώρα.', 'For when you see who they’re dating now.')
const goodbyes = song('Sam Smith', 'Too Good at Goodbyes',
  'Για τον δέκατο "τελευταίο" αποχαιρετισμό.', 'For your tenth "final" goodbye.')
const tooWell = song('Taylor Swift', 'All Too Well',
  'Για όταν θυμάσαι κάθε λεπτομέρεια, δυστυχώς.', 'For remembering every single detail, unfortunately.')
const missYou = song('Gracie Abrams', 'I miss you, I’m sorry',
  'Για το μήνυμα που ξέρεις ότι δεν πρέπει να στείλεις.', 'For the text you know you shouldn’t send.')
const allIAsk = song('Adele', 'All I Ask',
  'Για "μόνο μία τελευταία φορά".', 'For "just one last time".')
const wrecking = song('Miley Cyrus', 'Wrecking Ball',
  'Για όταν τα γκρέμισες όλα με ένα SEND.', 'For when one SEND knocked everything down.')

export const SONGS = {
  el: {
    low: [naSoun, happier, party, heather],
    mid: [dodeka, license, broke, maniac],
    high: [ypofero, someone, loved, traitor],
    max: [nyxta, tooWell, missYou, allIAsk],
  },
  en: {
    low: [party, happier, heather, falling],
    mid: [license, broke, maniac, nobody],
    high: [loved, someone, traitor, goodbyes],
    max: [tooWell, missYou, allIAsk, wrecking],
  },
}

// Η φανταστική αντίδραση του πρώην. Εμφανίζεται μόνο μία κάθε φορά.
const reaction = (icon, el, en) => ({ icon, text: { el, en } })

export const REACTIONS = {
  low: [
    reaction('✓✓', 'Παραδόθηκε. Και μέχρι εκεί.', 'Delivered. And that’s it.'),
    reaction('💬', 'Απάντησε: "χαχα οκ, εσύ;"', 'Replied: "haha ok, u?"'),
    reaction('👍', 'Αντέδρασε με ένα 👍. Αυτό ήταν.', 'Reacted with a 👍. That’s it.'),
    reaction('🤝', 'Απάντησε ευγενικά. Σαν email από τη δουλειά.', 'Replied politely. Like a work email.'),
    reaction('🐢', 'Θα απαντήσει σε 6 με 8 εργάσιμες.', 'Will reply in 6 to 8 business days.'),
    reaction('🙂', 'Απάντησε: "να ’σαι καλά 🙂"', 'Replied: "take care 🙂"'),
  ],
  mid: [
    reaction('👀', 'Διαβάστηκε. Καμία απάντηση.', 'Read. No reply.'),
    reaction('💬', 'Απάντησε: "ποιος είναι;"', 'Replied: "who is this?"'),
    reaction('⌨️', 'Πληκτρολογεί… σταμάτησε. Για πάντα.', 'Typing… stopped. Forever.'),
    reaction('🕰️', 'Αδιάβαστο για 3 μέρες, ενώ ανεβάζει stories.', 'Unread for 3 days while posting stories.'),
    reaction('😂', 'Αντέδρασε με 😂. Δεν ήταν αστείο.', 'Reacted with 😂. It wasn’t a joke.'),
    reaction('🤖', 'Απάντησε με AI: "Κατανοώ πώς νιώθεις."', 'Replied with AI: "I understand how you feel."'),
  ],
  high: [
    reaction('🔥', 'Γίνεται roast στο group chat: "ΟΧΙ ΠΑΛΙ 💀"', 'Roasted in the group chat: "NOT AGAIN 💀"'),
    reaction('💚', 'Story στους close friends: "μερικοί δεν καταλαβαίνουν"', 'Close friends story: "some people just don’t get it"'),
    reaction('📸', 'Screenshot και αποστολή στην κολλητή παρέα.', 'Screenshotted and forwarded to the squad.'),
    reaction('💑', 'Απαντάει το καινούργιο ταίρι.', 'Their new partner replies.'),
    reaction('🔇', 'Σε έκανε mute για έναν χρόνο.', 'Muted you for a year.'),
    reaction('🗳️', 'Poll στο story: "να απαντήσω;" 92% ΟΧΙ', 'Story poll: "should I reply?" 92% NO'),
  ],
  max: [
    reaction('💚', 'Screenshot κατευθείαν στους close friends στο Instagram', 'Screenshotted straight to Instagram close friends'),
    reaction('🚫', 'Block παντού. Και στο LinkedIn.', 'Blocked everywhere. LinkedIn too.'),
    reaction('🔊', 'Διαβάζεται δυνατά σε όλη την παρέα.', 'Being read out loud to the whole squad.'),
    reaction('🎬', 'Έγινε ήδη TikTok με λυπητερή μουσική.', 'Already a TikTok with sad music.'),
    reaction('👵', 'Το έδειξε στη μαμά. Η μαμά γέλασε.', 'Showed it to their mom. Mom laughed.'),
    reaction('📽️', 'Θα προβληθεί σε projector στο επόμενο πάρτι.', 'Going on the projector at the next party.'),
  ],
}
