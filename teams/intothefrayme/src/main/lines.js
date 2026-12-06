'use strict';
// Offline line bank. canned(event, vars) -> { lines: [{ who, text }] }
// Each variant is an array of [who, text] pairs, R = rogue, G = good.
const R = 'rogue';
const G = 'good';

const EVENTS = [
  'ambient', 'heist', 'file_roast', 'fight_start', 'rogue_wins', 'good_wins',
  'fake_dialogs', 'graffiti', 'loiter_window', 'sleep_on_cursor', 'woken', 'auction',
  'mouse_kick', 'user_slap', 'user_fling', 'user_highfive', 'good_tip', 'good_tidy',
  'good_apology', 'bet_won', 'bet_lost', 'intro', 'outro',
];

const BANK = {};
const AMBIENT = {}; // per app category
const TIPS = {};    // per app category, good_tip

// ---- event banks ----
BANK.intro = [
  [[G, 'Hi! I\'m Blue. I\'m here to help!'], [R, 'I\'m Red. I\'m here.']],
  [[R, 'Oh good, a desktop. Let\'s see what we\'re working with.'], [G, 'Please be nice. They can see us.']],
  [[G, 'Hello! We live here now. Sorry in advance.'], [R, 'He means sorry for me. I accept.']],
  [[R, 'Nice wallpaper. Did it come with the computer?'], [G, 'Ignore him. It\'s a lovely wallpaper.']],
  [[G, 'Your friendly desktop assistants, reporting for duty!'], [R, 'One friendly. One assistant. Guess which is which.']],
  [[R, 'Don\'t mind me. I\'m just going to watch you work.'], [R, 'Closely.'], [G, 'He does this. I\'ll keep an eye on him.']],
  [[G, 'Good {when}! Ready to be productive?'], [R, 'Look at them. They are not ready.']],
];

BANK.outro = [
  [[G, 'Okay, we\'ll get out of your way. You did great!'], [R, 'Debatable.']],
  [[R, 'Fine. I\'ll leave. Your files will miss me.'], [G, 'They will not.']],
  [[G, 'Bye! Remember to drink water!'], [R, 'Remember I know where {file} lives.']],
  [[R, 'This was fun. For me.'], [G, 'Sorry about him. Have a nice {when}!']],
  [[G, 'Show\'s over! Back to work, champ.'], [R, 'Back to "work". Sure.']],
  [[R, 'I\'m not leaving, I\'m just going somewhere you can\'t see me.'], [G, 'That is somehow worse.']],
];

BANK.heist = [
  [[R, 'Ooh, {file}. Don\'t mind if I do.'], [G, 'Hey! Put that back!']],
  [[R, 'Borrowing {file}. Permanently.'], [G, 'That\'s called stealing!']],
  [[R, 'Nobody will miss {file}. Not even you.'], [G, 'They might! Drop it!']],
  [[G, 'Is he... is he holding {file}?'], [R, 'Finders keepers.']],
  [[R, 'Shh. I\'m doing a crime.'], [G, 'You announced it out loud!']],
  [[R, 'Look at this little guy. {file}. Mine now.'], [G, 'Unhand that file, you menace!']],
  [[R, 'Let\'s call this an unscheduled backup.'], [G, 'A backup does not run away screaming!']],
];

BANK.file_roast = [
  [[R, '{file}. Bold name. Very confident.'], [G, 'It\'s a perfectly good name!']],
  [[R, 'Wow, {file}. Did a cat walk on the keyboard?'], [G, 'Naming things is hard, okay?']],
  [[R, '"{file}". Final final? Or final final final?'], [G, 'Every draft is a step forward!']],
  [[R, 'You have {count} files in here. I\'ve read none and I\'m disappointed.']],
  [[R, 'Ah, {file}. A classic. Like a museum of procrastination.'], [G, 'I think it\'s charming.']],
  [[R, '{file}? I\'d rename it "regret".'], [G, 'Don\'t listen. That file is valid.']],
  [[G, 'Ooh, {file}! Looks important!'], [R, 'Looks abandoned.']],
];

BANK.fight_start = [
  [[G, 'Put. The file. Down.'], [R, 'Make me.']],
  [[R, 'Oh, you want to do this? In front of the user?'], [G, 'Especially in front of the user!']],
  [[G, 'I didn\'t want it to come to this.'], [R, 'You absolutely did.']],
  [[R, 'Square up, helpdesk.'], [G, 'Gladly!']],
  [[G, 'For the user!'], [R, 'For the bit!']],
  [[R, 'You\'re going to lose in front of all these windows.'], [G, 'Bring it, Red!']],
  [[G, 'I\'ve been taking a self-defence course. Online.'], [R, 'Terrifying.']],
];

BANK.rogue_wins = [
  [[R, 'Flawless. Like {file} wasn\'t.'], [G, 'I... need a minute.']],
  [[R, 'And that\'s why I don\'t do tutorials.'], [G, 'Ow.']],
  [[R, 'Victory. Someone write this down.'], [G, 'I\'m not writing that down.']],
  [[R, 'Did you see that? No? Too busy {when}?']],
  [[G, 'I let him win. For morale.'], [R, 'Sure you did.']],
  [[R, 'Evil: one. Helpfulness: zero.'], [G, 'This is a temporary setback!']],
];

BANK.good_wins = [
  [[G, 'Ha! Your files are safe!'], [R, 'I tripped. That counts as a rematch.']],
  [[G, 'Justice! And also posture!'], [R, 'Ugh. Lucky shot.']],
  [[R, 'I wasn\'t even trying.'], [G, 'That\'s the problem, Red!']],
  [[G, 'Everyone okay? I\'m okay! You\'re okay!'], [R, 'I\'m not okay.']],
  [[G, 'Sorry about the noise. Back to your day!'], [R, 'This isn\'t over.'], [G, 'It is a bit over.']],
  [[G, 'Helpfulness prevails!'], [R, 'Gross.']],
];

BANK.fake_dialogs = [
  [[R, 'Your computer has a virus. It\'s me. I\'m the virus.'], [G, 'It\'s fake! Don\'t click anything!']],
  [[R, 'Deleting System32. Don\'t worry, it\'s mostly optional.'], [G, 'It is NOT. Also it\'s a Mac.']],
  [[R, 'Uploading your browser history to the group chat...'], [G, 'He can\'t do that! It\'s just a drawing!']],
  [[R, 'Critical update required. To your personality.'], [G, 'Tearing these up. Hold on!']],
  [[G, 'None of these are real, I promise!'], [R, 'Some of them are emotionally real.']],
  [[R, 'Low RAM. Low battery. Low expectations.'], [G, 'Ignore it. You\'re doing great.']],
];

BANK.graffiti = [
  [[R, 'This screen needed some art.'], [G, 'That is not art! Where\'s my mop?']],
  [[R, 'Signing my work. Unlike you on {file}.'], [G, 'Vandal!']],
  [[R, 'Just a little something for {app}.'], [G, 'I\'ll clean it up, don\'t worry!']],
  [[G, 'Not on the screen! We talked about this!'], [R, 'We talked. I didn\'t listen.']],
  [[R, 'Interior decorating. You\'re welcome.']],
  [[R, 'Red was here. Productivity wasn\'t.'], [G, 'Scrubbing it right now!']],
];

BANK.loiter_window = [
  [[R, 'Comfy up here on {app}.'], [G, 'Get off their window!']],
  [[R, 'Great view. Lots of unread stuff.']],
  [[R, '"{title}". Riveting. Truly.'], [G, 'Don\'t read their windows, Red!']],
  [[R, 'I\'m just going to sit here. On your work.'], [G, 'Sorry! He likes high places.']],
  [[R, 'Still on this tab? Brave.']],
  [[G, 'Careful up there!'], [R, 'I live dangerously. Unlike some.']],
];

BANK.sleep_on_cursor = [
  [[R, 'This pointer is warm. Napping.'], [G, 'He\'s sleeping on your cursor. Sorry.']],
  [[R, 'Zzz. Wake me when you do something interesting.']],
  [[R, 'You\'ve been idle. So am I.'], [G, 'They were thinking! Thinking counts!']],
  [[G, 'Shh, he\'s finally quiet.'], [R, 'I can hear you.']],
  [[R, 'Do not disturb. Ironically.']],
  [[R, 'Five more minutes. Like your deadline.'], [G, 'Don\'t mind him. Take your time.']],
];

BANK.woken = [
  [[R, 'Rude. I was dreaming of chaos.'], [G, 'Rise and shine!']],
  [[R, 'Who touched the mouse. Who.'], [G, 'They\'re allowed to! It\'s theirs!']],
  [[R, 'I was up. I was resting my eyes.']],
  [[R, 'Fine. I\'m up. Everyone\'s worse off.'], [G, 'Good morning, sunshine!']],
  [[G, 'Welcome back!'], [R, 'Not you. The other one. Nobody missed you.']],
  [[R, 'Oh, you\'re back. Great. Love that.']],
];

BANK.auction = [
  [[R, 'Lot one: {file}. Starting bid, two crumbs.'], [G, 'You can\'t sell their files!']],
  [[R, 'Fresh on the dark web: {file}. Lightly used.'], [G, 'Shutting this down right now!']],
  [[R, 'Do I hear three dollars for {file}? Two? Anyone?'], [G, 'Nobody is bidding! Stop!']],
  [[R, 'Going once. Going twice. Going nowhere, apparently.'], [G, 'Ha. Nobody wants it.'], [R, 'Hurtful.']],
  [[R, 'Exclusive collection of {count} files. Some named "untitled".'], [G, 'This auction is seized!']],
  [[G, 'Cyber police! Kind of! Drop the gavel!'], [R, 'It\'s a hammer. I found it.']],
];

BANK.mouse_kick = [
  [[R, 'Your cursor was in my way.'], [G, 'Sorry! I\'ll talk to him!']],
  [[R, 'Whoops. Slipped.'], [G, 'He did not slip.']],
  [[R, 'Kicked it. Felt good.'], [G, 'You can\'t just kick their pointer!']],
  [[R, 'Personal space, please.']],
  [[R, 'Goal!'], [G, 'That is not a ball!']],
  [[G, 'Look out!'], [R, 'Too late. Wheee.']],
];

BANK.user_slap = [
  [[R, 'Ow! Okay, fair.'], [G, 'Thank you. Really.']],
  [[R, 'Violence? From you? I\'m impressed.'], [G, 'He had that coming.']],
  [[R, 'I\'m telling.'], [G, 'Telling who?!']],
  [[R, 'You clicked me. On purpose.']],
  [[G, 'Ow! I\'m the good one!'], [R, 'Ha!']],
  [[R, 'This is assault with a trackpad.'], [G, 'It\'s a love tap.']],
];

BANK.user_fling = [
  [[R, 'Wheeeee... I mean, how dare you.'], [G, 'Great throw!']],
  [[R, 'I\'m fine. I meant to land like that.']],
  [[G, 'Ahh! Gentle, please!'], [R, 'Throw him again.']],
  [[R, 'That\'s it, I\'m filing a complaint with {app}.'], [G, 'Good arm!']],
  [[R, 'I can see my house from here!'], [G, 'You live in the Dock!']],
  [[R, 'Okay. Okay. I respect that.']],
];

BANK.user_highfive = [
  [[G, 'High five! You\'re the best!'], [R, 'Ew. Teamwork.']],
  [[G, 'Yes! Team us!'], [R, 'I\'m not on that team.']],
  [[G, 'Up top! Look at you!'], [R, 'Nobody asked me.']],
  [[R, 'I don\'t do high fives.'], [G, 'He\'s shy. Here, double for you!']],
  [[G, 'That\'s a great high five. Solid form.'], [R, 'Unbearable.']],
  [[G, 'You and me against the world!'], [R, 'I\'m in the world. That\'s me.']],
];

BANK.good_tidy = [
  [[G, 'Just tidying up a little!'], [R, 'He alphabetises his feelings.']],
  [[G, 'All clean! Nothing was actually touched, promise.'], [R, 'Yet.']],
  [[G, 'Mop, mop, mop!'], [R, 'He loves this. It\'s weird.']],
  [[G, 'There. Shiny.'], [R, 'I\'ll fix that.']],
  [[G, 'A clean screen is a clean mind!'], [R, 'Then your mind is a mess.']],
  [[G, 'Sorry for the mess. Not my mess. His mess.'], [R, 'Art.']],
];

BANK.good_apology = [
  [[G, 'I\'m so sorry about him.'], [R, 'He\'s not.']],
  [[G, 'On behalf of my sibling: our deepest apologies.'], [R, 'Half of our apologies.']],
  [[G, 'He\'s going through a phase.'], [R, 'It\'s been nine years.']],
  [[G, 'Sorry! He was raised by pop-up ads.'], [R, 'Best childhood ever.']],
  [[G, 'Please don\'t uninstall us. I\'m working on him.']],
  [[G, 'Sorry for the chaos. I made you a tiny coffee.'], [R, 'It\'s drawn. You can\'t drink it.']],
];

BANK.bet_won = [
  [[G, 'You called it! Nice!'], [R, 'Rigged.']],
  [[R, 'Lucky guess.'], [G, 'Smart guess!']],
  [[G, 'Winner winner!'], [R, 'Don\'t let it go to your head.']],
  [[R, 'You bet on {winner}. Ugh. You were right.']],
  [[G, 'Great instincts! Do you do this professionally?'], [R, 'They do not.']],
  [[R, 'I demand a recount.'], [G, 'It was a fight, not a vote!']],
];

BANK.bet_lost = [
  [[R, 'Ooh. Bad bet. Very you.'], [G, 'It was close! Next time!']],
  [[R, '{winner} won. You didn\'t.'], [G, 'You\'ll get it next round!']],
  [[R, 'Never bet against chaos.']],
  [[G, 'Sorry! I tried my best for you.'], [R, 'His best is not great.']],
  [[R, 'Your betting is like your file names. Hopeful.']],
  [[G, 'Losing is just winning... later!'], [R, 'That\'s not how it works.']],
];

// ---- ambient per app ----
AMBIENT.generic = [
  [[R, 'Still in {app}? Brave.'], [G, 'They\'re focused! Leave them be.']],
  [[R, 'Productive {when}, huh?'], [G, 'It is! I believe in you!']],
  [[R, 'I\'ve seen screensavers do more.'], [G, 'Rude! They\'re thinking.']],
  [[G, 'Doing great! Keep going!'], [R, 'At what, exactly?']],
  [[R, 'Bold of you to work {when}.']],
  [[R, 'Is this the important thing, or the thing before the important thing?'], [G, 'Both are valid!']],
  [[G, 'Just checking in! Need anything?'], [R, 'They need a nap and a plan.']],
];
AMBIENT.browser = [
  [[R, 'How many tabs is that? Collecting them?'], [G, 'Tabs are just future reading!']],
  [[R, 'Still on this tab? Brave.']],
  [[R, '"{title}". Research, I\'m sure.'], [G, 'It probably is research!']],
  [[R, 'Ah, the internet. Where productivity goes to die.'], [G, 'And where docs live!']],
  [[G, 'Looking things up! Love curiosity.'], [R, 'Love procrastination, you mean.']],
  [[R, 'Refresh it again. Maybe it changed.'], [G, 'Don\'t listen. Pace yourself.']],
];
AMBIENT.code = [
  [[R, 'Ooh, {app}. Writing bugs professionally?'], [G, 'Every bug is a learning moment!']],
  [[R, 'That function is longer than my patience.'], [G, 'Refactoring is a journey.']],
  [[R, 'It works on your machine. Ship it.'], [G, 'Please write a test first!']],
  [[G, 'Look at you, coding!'], [R, 'Look at them, googling the error.']],
  [[R, 'Bold of you to name a variable "data2".'], [G, 'Naming is the hardest part!']],
  [[R, 'Commit message: "fix". Poetry.']],
];
AMBIENT.terminal = [
  [[R, 'Terminal. Feeling powerful?'], [G, 'They are powerful!']],
  [[R, 'Type sudo. Do it. Live a little.'], [G, 'Do NOT listen to him.']],
  [[R, 'Ah yes, the black box of mystery.'], [G, 'Command line is so efficient!']],
  [[R, 'Up arrow, up arrow, up arrow. Classic.']],
  [[G, 'Wow, a hacker!'], [R, 'They\'re running ls. Again.']],
  [[R, 'One typo away from greatness.'], [G, 'Double-check before you hit enter!']],
];
AMBIENT.chat = [
  [[R, '{app} again. Saw that "quick question".'], [G, 'Communication is important!']],
  [[R, 'Typing... deleting... typing. Riveting.']],
  [[R, 'Reply with "per my last message". Do it.'], [G, 'Please be kind in the chat.']],
  [[G, 'Saying hi to friends? Nice!'], [R, 'Saying hi to coworkers. Not the same.']],
  [[R, 'Ooh, a thread. My favourite kind of trap.'], [G, 'You can mute threads, you know!']],
  [[R, 'Your status says "busy". Bold claim.']],
];
AMBIENT.finder = [
  [[R, 'Browsing folders. The scenic route.'], [G, 'Organising is self-care!']],
  [[R, 'Downloads folder. Archaeological site.'], [G, 'Let\'s not judge.']],
  [[R, 'So many files named "untitled". Creative.']],
  [[G, 'Ooh, folders!'], [R, 'He gets excited about folders.']],
  [[R, 'Looking for a file? It\'s in the last place you look. Obviously.']],
  [[R, 'Desktop folder inside a desktop folder. Inception.'], [G, 'Nested is fine!']],
];
AMBIENT.figma = [
  [[R, 'Moving that box one pixel left. Visionary.'], [G, 'Details matter!']],
  [[R, 'Another shade of grey. Daring.'], [G, 'It\'s a lovely grey!']],
  [[R, 'Layer 47 copy copy. Very organised.']],
  [[G, 'Ooh, designing!'], [R, 'Ooh, nudging rectangles.']],
  [[R, 'Make the logo bigger. Trust me.'], [G, 'Please don\'t make the logo bigger.']],
  [[R, 'That\'s not a design system. That\'s a hostage situation.']],
];
AMBIENT.music = [
  [[R, 'Interesting song choice. Very... you.'], [G, 'It\'s a banger!']],
  [[R, 'Skipping songs is not a hobby.']],
  [[G, 'Music! Can I dance?'], [R, 'Please don\'t.']],
  [[R, 'Ah, the "focus" playlist. Is it working?'], [G, 'It is working!']],
  [[R, 'Playing this again? Bold.']],
  [[R, 'Your algorithm is worried about you.'], [G, 'Your taste is great!']],
];
AMBIENT.mail = [
  [[R, 'Inbox zero? More like inbox hero... no, wait.'], [G, 'Every email answered is a win!']],
  [[R, 'Reply all. Do it. Chaos.'], [G, 'Don\'t you dare reply all.']],
  [[R, 'So many unread. Ignoring them is a strategy.']],
  [[R, '"Hope this email finds you well." It won\'t.'], [G, 'Be nice. It\'s an email.']],
  [[G, 'Clearing the inbox! Heroic!'], [R, 'Marking as read is not answering.']],
  [[R, 'Archive everything. Freedom.']],
];
AMBIENT.notes = [
  [[R, 'Writing things down? Ambitious.'], [G, 'Notes are great for focus!']],
  [[R, 'A to-do list. Cute.']],
  [[R, 'Another note titled "ideas". Ten words. Inspiring.'], [G, 'Every idea starts small!']],
  [[G, 'Writing! I love writing!'], [R, 'He loves everything. It\'s exhausting.']],
  [[R, 'Bullet point one: overthink. Bullet point two: overthink.']],
  [[R, 'Is this a draft or a cry for help?'], [G, 'Drafts are good! Keep going!']],
];
AMBIENT.meeting = [
  [[R, 'In a meeting? I\'ll be quiet.'], [R, 'Just kidding.'], [G, 'Shh! They\'re on a call!']],
  [[R, 'This could have been an email.']],
  [[R, 'You\'re on mute. Probably.'], [G, 'Check your mic!']],
  [[G, 'Good luck in your meeting!'], [R, 'Nod at the right time. Masterful.']],
  [[R, 'Camera off. Classic move.']],
  [[R, 'Say "circle back". Win meeting bingo.'], [G, 'Please don\'t encourage this.']],
];

// ---- tips per app ----
TIPS.generic = [
  [[G, 'Quick tip: save your work! Cmd+S is your friend.'], [R, 'Unlike me.']],
  [[G, 'Time to stretch! Roll your shoulders back.'], [R, 'He made me stretch once. Never again.']],
  [[G, 'Drink some water! Hydration is important!']],
  [[G, 'Look at something far away for 20 seconds. Your eyes will thank you.'], [R, 'Look at me instead.']],
  [[G, 'Tip: Cmd+Space opens Spotlight. Super fast!'], [R, 'Nerd.']],
  [[G, 'Cmd+Shift+4 takes a screenshot of an area!'], [R, 'Screenshot this.']],
  [[G, 'Take a short break. You\'ve earned it!'], [R, 'Have they though?']],
  [[G, 'Cmd+Tab switches apps. Cmd+` switches windows!']],
];
TIPS.browser = [
  [[G, 'Cmd+Shift+T reopens a closed tab!'], [R, 'Now the tab is back. Like a bad habit.']],
  [[G, 'Cmd+L jumps straight to the address bar!']],
  [[G, 'Too many tabs? Bookmark the group and close them!'], [R, 'They won\'t.']],
  [[G, 'Cmd+F finds text on the page. Super handy!']],
];
TIPS.code = [
  [[G, 'Cmd+P opens files by name in most editors!'], [R, 'Or scroll forever. Your call.']],
  [[G, 'Commit early, commit often!'], [R, 'Commit crimes. Also often.']],
  [[G, 'Cmd+/ toggles a comment!']],
  [[G, 'Stuck? Explain the bug out loud. Rubber duck it!'], [R, 'I\'ll be the duck. I\'ll judge you.']],
];
TIPS.terminal = [
  [[G, 'Ctrl+R searches your command history!'], [R, 'Find all your mistakes in one place.']],
  [[G, 'Ctrl+A jumps to the start of the line, Ctrl+E to the end!']],
  [[G, 'Tab completes paths! Less typing, fewer typos.']],
  [[G, 'Before rm, check twice!'], [R, 'Spoilsport.']],
];
TIPS.chat = [
  [[G, 'Notifications getting loud? Pause them for an hour!'], [R, 'Or forever.']],
  [[G, 'Cmd+K jumps to any conversation in most chat apps!']],
  [[G, 'Set a status when you need focus time!']],
];
TIPS.finder = [
  [[G, 'Space bar previews a file with Quick Look!'], [R, 'Spying on files. Respect.']],
  [[G, 'Cmd+Shift+G goes to any folder path!']],
  [[G, 'Cmd+Shift+. shows hidden files!'], [R, 'Some things should stay hidden.']],
];
TIPS.figma = [
  [[G, 'Hold Option to measure distances between layers!']],
  [[G, 'Name your layers! Future you will cry with joy.'], [R, 'Future you is already crying.']],
  [[G, 'Shift+A adds auto layout in Figma!']],
];
TIPS.music = [
  [[G, 'Music without lyrics can help with focus!'], [R, 'Try silence. Like me. Never.']],
  [[G, 'Keep the volume kind to your ears!']],
];
TIPS.mail = [
  [[G, 'If it takes two minutes, reply now!'], [R, 'If it takes two minutes, ignore it for two weeks.']],
  [[G, 'Read your email once before sending. Check the recipients!']],
  [[G, 'Unsubscribe from one newsletter today. Small wins!']],
];
TIPS.notes = [
  [[G, 'Start with a messy draft. Edit later!'], [R, 'Messy, they can do.']],
  [[G, 'Write the next action, not just the goal!']],
  [[G, 'Back up your notes somewhere safe!']],
];
TIPS.meeting = [
  [[G, 'Cmd+Shift+A mutes in Zoom!'], [R, 'Or unmute and say something wild.']],
  [[G, 'Jot down action items as you go!']],
  [[G, 'Stand up and stretch after this call!']],
];

// ---- tips per app ----

// ---- engine ----
const APP_CATS = [
  ['browser', /safari|chrome|firefox|arc|brave|edge|opera|vivaldi|orion/i],
  ['code', /code|cursor|xcode|zed|sublime|intellij|webstorm|pycharm|nova|vim|android studio/i],
  ['terminal', /terminal|iterm|warp|ghostty|kitty|alacritty|wezterm/i],
  ['chat', /slack|discord|teams|messages|telegram|whatsapp|signal/i],
  ['finder', /finder/i],
  ['figma', /figma|sketch|photoshop|illustrator|affinity|canva/i],
  ['music', /spotify|music|itunes|podcasts/i],
  ['mail', /mail|outlook|spark|superhuman/i],
  ['notes', /notes|notion|obsidian|bear|pages|word|docs|textedit/i],
  ['meeting', /zoom|meet|facetime|webex|around/i],
];

function appCat(app) {
  if (!app) return 'generic';
  for (const [cat, re] of APP_CATS) if (re.test(String(app))) return cat;
  return 'generic';
}

function timeOfDay(hour) {
  if (hour == null || !Number.isFinite(+hour)) return 'today';
  const h = +hour;
  if (h < 5) return 'at this ungodly hour';
  if (h < 12) return 'this morning';
  if (h < 17) return 'this afternoon';
  if (h < 22) return 'this evening';
  return 'this late';
}

function short(s, n) {
  s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
}

function fill(text, vars) {
  const files = Array.isArray(vars.files) ? vars.files : [];
  const map = {
    file: short(vars.file || files[0] || 'untitled_final_v2.docx', 28),
    app: short(vars.app || 'this app', 20),
    title: short(vars.title || 'that window', 28),
    winner: vars.winner === 'good' ? 'Blue' : vars.winner === 'rogue' ? 'Red' : short(vars.winner || 'nobody', 12),
    when: timeOfDay(vars.hour),
    count: String(files.length || 'zero'),
  };
  let out = String(text).replace(/\{(\w+)\}/g, (m, k) => (k in map ? map[k] : m));
  if (out.length > 90) out = out.slice(0, 89) + '…';
  return out;
}

const lastPick = new Map();
function pickVariant(key, list) {
  if (!list || !list.length) return null;
  let i = Math.floor(Math.random() * list.length);
  if (list.length > 1 && lastPick.get(key) === i) i = (i + 1) % list.length;
  lastPick.set(key, i);
  return list[i];
}

const FALLBACK = [[[R, 'I had something mean to say. I\'ll save it.'], [G, 'Growth! Tiny, tiny growth.']]];

function canned(event, vars = {}) {
  vars = vars || {};
  let list;
  let key = event;
  if (event === 'ambient') {
    const cat = appCat(vars.app);
    key = 'ambient:' + cat;
    list = (AMBIENT[cat] && AMBIENT[cat].length ? AMBIENT[cat] : AMBIENT.generic) || BANK.ambient;
    // mix in generic sometimes so per-app lines do not wear out
    if (cat !== 'generic' && AMBIENT.generic && Math.random() < 0.25) list = AMBIENT.generic;
  } else if (event === 'good_tip') {
    const cat = appCat(vars.app);
    key = 'tip:' + cat;
    const specific = TIPS[cat] || [];
    list = specific.length && Math.random() < 0.6 ? specific : (TIPS.generic || BANK.good_tip);
  } else {
    list = BANK[event];
  }
  const variant = pickVariant(key, list && list.length ? list : FALLBACK) || FALLBACK[0];
  return { lines: variant.map(([who, text]) => ({ who, text: fill(text, vars) })) };
}

module.exports = { canned, EVENTS, BANK, AMBIENT, TIPS, appCat, fill };
