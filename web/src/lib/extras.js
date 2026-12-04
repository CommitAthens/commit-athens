// Memes και τραγούδια ανά επίπεδο μετάνοιας (low, mid, high, max).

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
  ],
  mid: [
    meme('3oevdk.jpg', 'Bernie, I am once again asking',
      'Εγώ, ζητώντας για άλλη μια φορά λίγη προσοχή',
      'Me, once again asking for a crumb of attention'),
    meme('2fm6x.jpg', 'Waiting Skeleton',
      'Περιμένοντας την απάντηση',
      'Still waiting for that reply'),
  ],
  high: [
    meme('1c1uej.jpg', 'Sad Pablo Escobar',
      'Εσύ 3 λεπτά μετά το "διαβάστηκε"',
      'You, 3 minutes after "seen"'),
    meme('wxica.jpg', 'This Is Fine',
      '"Είμαι μια χαρά, απλά ήθελα να ρωτήσω"',
      '"I’m totally fine, just checking in"'),
  ],
  max: [
    meme('23ls.jpg', 'Disaster Girl',
      'Η αξιοπρέπειά σου μετά το SEND',
      'Your dignity after pressing SEND'),
    meme('345v97.jpg', 'Woman Yelling At Cat',
      'Οι φίλοι σου vs. εσύ που "δεν έκανες κάτι κακό"',
      'Your friends vs. you who "did nothing wrong"'),
  ],
}

const song = (artist, title) => ({
  artist,
  title,
  url: `https://www.youtube.com/results?search_query=${encodeURIComponent(`${artist} ${title}`)}`,
})

export const SONGS = {
  el: {
    low: [song('Μιχάλης Χατζηγιάννης & Δέσποινα Ολυμπίου', 'Να ’σουν αλλιώς'), song('Olivia Rodrigo', 'happier')],
    mid: [song('Άννα Βίσση', 'Δώδεκα'), song('Olivia Rodrigo', 'drivers license')],
    high: [song('Δέσποινα Βανδή', 'Υποφέρω'), song('Adele', 'Someone Like You')],
    max: [song('Αντώνης Ρέμος', 'Η νύχτα δυο κομμάτια'), song('Taylor Swift', 'All Too Well')],
  },
  en: {
    low: [song('Billie Eilish', 'when the party’s over'), song('Olivia Rodrigo', 'happier')],
    mid: [song('Olivia Rodrigo', 'drivers license'), song('Tate McRae', 'you broke me first')],
    high: [song('Lewis Capaldi', 'Someone You Loved'), song('Adele', 'Someone Like You')],
    max: [song('Taylor Swift', 'All Too Well'), song('Gracie Abrams', 'I miss you, I’m sorry')],
  },
}
