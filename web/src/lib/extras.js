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
const song = (player, artist, title, el, en) => {
  const query = (text) => encodeURIComponent(`${artist} ${title}${text}`)
  return {
    artist,
    title,
    vibe: { el, en },
    playerUrl: `https://embed.music.apple.com/${player}`,
    listenUrl: `https://www.youtube.com/results?search_query=${query('')}`,
    lyricsUrl: `https://www.google.com/search?q=${query(' lyrics')}`,
  }
}

const naSoun = song('gr/album/na-soun-allios/1842603403?i=1842603531', 'Μιχάλης Χατζηγιάννης & Δέσποινα Ολυμπίου', 'Να ’σουν αλλιώς',
  'Για όταν ξαναγράφεις το παρελθόν στο μυαλό σου.', 'For when you rewrite the past in your head.')
const dodeka = song('gr/album/dodeka/1656901866?i=1656902929', 'Άννα Βίσση', 'Δώδεκα',
  'Για όταν κοιτάς το ρολόι και το κινητό εναλλάξ.', 'For when you keep checking the clock, then your phone.')
const ypofero = song('gr/album/ipofero/1444430478?i=1444430480', 'Δέσποινα Βανδή', 'Υποφέρω',
  'Για drama σε πλήρη ένταση, με τα παράθυρα κλειστά.', 'For full-volume drama with the windows shut.')
const nyxta = song('gr/album/h-nixta-dio-kommatia/1607658796?i=1607658797', 'Αντώνης Ρέμος', 'Η νύχτα δυο κομμάτια',
  'Για τις 3 το πρωί που όλα μοιάζουν καλή ιδέα.', 'For 3 a.m., when everything looks like a good idea.')
const party = song('us/album/when-the-partys-over/1450695723?i=1450695872', 'Billie Eilish', 'when the party’s over',
  'Για την ησυχία αφού φύγουν όλοι.', 'For the silence after everyone goes home.')
const happier = song('us/album/happier/1560734944?i=1560735859', 'Olivia Rodrigo', 'happier',
  'Για όταν λες "χαίρομαι για σένα" και δεν το εννοείς 100%.', 'For saying "happy for you" and meaning it about 40%.')
const heather = song('us/album/heather/1491987854?i=1491987867', 'Conan Gray', 'Heather',
  'Για σιωπηλή ζήλια με ακουστικά.', 'For quiet jealousy with headphones on.')
const falling = song('us/album/falling/1485802965?i=1485802975', 'Harry Styles', 'Falling',
  'Για υπαρξιακά στο μπαλκόνι.', 'For existential moments on the balcony.')
const license = song('us/album/drivers-license/1560734944?i=1560735480', 'Olivia Rodrigo', 'drivers license',
  'Για βόλτες που "τυχαία" περνάνε από τη γειτονιά του πρώην.', 'For drives that "accidentally" pass your ex’s street.')
const broke = song('us/album/you-broke-me-first-bedroom-sessions/1545225864?i=1545225867', 'Tate McRae', 'you broke me first',
  'Για όταν θυμάσαι ποιος το ξεκίνησε.', 'For when you remember who started it.')
const maniac = song('us/album/maniac/1491987854?i=1491987859', 'Conan Gray', 'Maniac',
  'Για όταν ο πρώην ξαναεμφανίζεται από το πουθενά.', 'For when your ex pops up out of nowhere.')
const nobody = song('us/album/nobody-gets-me/1658650093?i=1658650791', 'SZA', 'Nobody Gets Me',
  'Για να πείσεις τον εαυτό σου ότι ήταν μοναδικό.', 'For convincing yourself it was one of a kind.')
const loved = song('us/album/someone-you-loved/1452618876?i=1452619054', 'Lewis Capaldi', 'Someone You Loved',
  'Για κλάμα στο μπάνιο με καλή ακουστική.', 'For crying in the bathroom for the acoustics.')
const someone = song('us/album/someone-like-you/1544491232?i=1544491998', 'Adele', 'Someone Like You',
  'Το επίσημο soundtrack του stalking στο προφίλ.', 'The official soundtrack of profile stalking.')
const traitor = song('us/album/traitor/1560734944?i=1560735476', 'Olivia Rodrigo', 'traitor',
  'Για όταν βλέπεις με ποιον βγαίνει τώρα.', 'For when you see who they’re dating now.')
const goodbyes = song('us/album/too-good-at-goodbyes/1440899798?i=1440900165', 'Sam Smith', 'Too Good at Goodbyes',
  'Για τον δέκατο "τελευταίο" αποχαιρετισμό.', 'For your tenth "final" goodbye.')
const tooWell = song('us/album/all-too-well-taylors-version/1590368448?i=1590368456', 'Taylor Swift', 'All Too Well',
  'Για όταν θυμάσαι κάθε λεπτομέρεια, δυστυχώς.', 'For remembering every single detail, unfortunately.')
const missYou = song('us/album/i-miss-you-im-sorry/1521724990?i=1521724998', 'Gracie Abrams', 'I miss you, I’m sorry',
  'Για το μήνυμα που ξέρεις ότι δεν πρέπει να στείλεις.', 'For the text you know you shouldn’t send.')
const allIAsk = song('us/album/all-i-ask/1544494115?i=1544494912', 'Adele', 'All I Ask',
  'Για "μόνο μία τελευταία φορά".', 'For "just one last time".')
const wrecking = song('us/album/wrecking-ball/1460315055?i=1460315319', 'Miley Cyrus', 'Wrecking Ball',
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

// Δικοί μας, πρωτότυποι "στίχοι" του OopSend. Δεν προέρχονται από κανένα τραγούδι.
const line = (el, en) => ({ el, en })

export const ORIGINAL_LINES = {
  low: [
    line('Σου έγραψα ένα "γεια" χωρίς πολλά,\nκράτησα τα υπόλοιπα για μένα.',
      'I sent a small hello and nothing more,\nI kept the rest behind my own front door.'),
    line('Δεν κλαίω, απλώς θυμήθηκα,\nένα τραγούδι και σε ρώτησα.',
      'I’m not crying, I just recalled your name,\none quiet evening, nothing like a flame.'),
  ],
  mid: [
    line('Βλέπω το "online" και παγώνω,\nγράφω, σβήνω, και πάλι μόνος ο τόνος.',
      'Your little green dot keeps me wide awake,\nI type, erase, and call it a mistake.'),
    line('Είπα πως τέλειωσα μαζί σου,\nκι όμως ακόμα ψάχνω το προφίλ σου.',
      'I swore that I was over you in May,\nI checked your profile twice again today.'),
  ],
  high: [
    line('Διαβάστηκε στις τρεις και κάτι,\nκι εγώ μετράω το ταβάνι κομμάτι κομμάτι.',
      'You read it somewhere after half past three,\nthe ceiling’s all the answer left for me.'),
    line('Σου άφησα το φως αναμμένο,\nσ’ ένα μήνυμα ήδη ξεχασμένο.',
      'You left me on read, I left the light on,\nstill waiting for a ping that’s long gone.'),
  ],
  max: [
    line('Έγραψα "γύρνα" με κεφαλαία,\nκι έμεινα εγώ κι η μπαταρία η τελευταία.',
      'I wrote "come back" in letters ten feet tall,\nmy battery died before you read it all.'),
    line('Έστειλα όλη την καρδιά μου,\nκι έγινε screenshot η συμφορά μου.',
      'I sent my whole heart in a single scroll,\nit’s now a screenshot on your friends’ group poll.'),
  ],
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
