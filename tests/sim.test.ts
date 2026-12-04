/**
 * Δοκιμές προσομοίωσης. Τρέχουν την ίδια μηχανή που τρέχει στο παιχνίδι,
 * χωρίς renderer. Κάθε δοκιμή αποτυγχάνει αν χαλάσει η αντίστοιχη λειτουργία.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/sim/Sim.ts';
import { CONFIG, laneX, type Lane } from '../src/core/Config.ts';

const STEP = CONFIG.sim.step;
const run = (s: Sim, seconds: number) => {
  const n = Math.round(seconds / STEP);
  for (let i = 0; i < n; i++) s.fixedStep(STEP);
};

function fresh(seed = 12345): Sim {
  const s = new Sim(seed);
  s.start();
  return s;
}

test('04 · αλλαγή λωρίδας ολοκληρώνεται σε ~150 ms', () => {
  const s = fresh();
  s.input('right');
  run(s, CONFIG.lanes.changeTime * 0.5);
  assert.ok(Math.abs(s.player.x) > 0.4 && Math.abs(s.player.x) < laneX(1) - 0.3,
    'στα μισά της μετάβασης βρίσκεται ανάμεσα στις λωρίδες');
  run(s, CONFIG.lanes.changeTime * 0.6);
  assert.ok(Math.abs(s.player.x - laneX(1)) < 0.02, 'έφτασε στη δεξιά λωρίδα');
});

test('04 · δύο γρήγορα πατήματα μετακινούν δύο λωρίδες', () => {
  const s = fresh();
  s.player.lane = -1 as Lane; s.player.x = laneX(-1);
  s.input('right'); s.fixedStep(STEP);
  s.input('right'); s.fixedStep(STEP);
  assert.equal(s.player.lane, 1);
  run(s, 0.35);
  assert.ok(Math.abs(s.player.x - laneX(1)) < 0.02);
});

test('04 · άλμα έχει σωστή κορυφή και διάρκεια', () => {
  const s = fresh();
  s.input('jump');
  let peak = 0, air = 0;
  for (let i = 0; i < 400; i++) {
    s.fixedStep(STEP);
    peak = Math.max(peak, s.player.y);
    if (!s.player.grounded) air += STEP;
    else if (air > 0.1) break;
  }
  assert.ok(Math.abs(peak - CONFIG.player.jumpHeight) < 0.06, `κορυφή ${peak.toFixed(2)}`);
  assert.ok(Math.abs(air - CONFIG.player.jumpTime) < 0.05, `χρόνος αέρα ${air.toFixed(2)}`);
});

test('04 · το γλίστρημα χαμηλώνει το σώμα και τελειώνει καθαρά', () => {
  const s = fresh();
  s.input('slide'); s.fixedStep(STEP);
  assert.equal(s.player.height, CONFIG.player.slideHeight);
  run(s, CONFIG.player.slideTime + 0.05);
  assert.equal(s.player.sliding, false);
  assert.equal(s.player.height, CONFIG.player.standHeight);
});

test('04 · αλλαγή λωρίδας επιτρέπεται στον αέρα', () => {
  const s = fresh();
  s.input('jump'); run(s, 0.2);
  assert.equal(s.player.grounded, false);
  s.input('right'); run(s, 0.2);
  assert.equal(s.player.lane, 1);
  assert.equal(s.player.grounded, false, 'παραμένει στον αέρα κατά τη μετάβαση');
});

test('04 · πάτημα άλματος λίγο πριν την προσγείωση εκτελείται', () => {
  const s = fresh();
  s.input('jump');
  run(s, CONFIG.player.jumpTime - 0.06);     // ακόμη στον αέρα
  assert.equal(s.player.grounded, false);
  s.input('jump');                            // πολύ νωρίς, μπαίνει στο buffer
  run(s, 0.12);
  assert.equal(s.player.grounded, false, 'το δεύτερο άλμα ξεκίνησε μετά την προσγείωση');
});

test('07 · άλμα πάνω από καρότσι, σύγκρουση χωρίς άλμα', () => {
  for (const jump of [true, false]) {
    const s = fresh();
    s.track.obstacles = [];
    s.track.chips = [];
    const z = s.player.z - 24;
    s.track.obstacles.push({
      id: 999, kind: 'cart', lane: 0, z, destroyed: false, consumed: false, zone: 0
    });
    const timeToReach = 24 / s.speed;
    if (jump) run(s, timeToReach - CONFIG.player.jumpTime * 0.48);
    if (jump) s.input('jump');
    run(s, jump ? CONFIG.player.jumpTime : timeToReach + 0.2);
    const hit = s.events.some(e => e.t === 'hit');
    assert.equal(hit, !jump, jump ? 'με άλμα περνά' : 'χωρίς άλμα χτυπά');
  }
});

test('07 · γλίστρημα κάτω από βραχίονα', () => {
  for (const slide of [true, false]) {
    const s = fresh();
    s.track.obstacles = [];
    s.track.chips = [];
    const z = s.player.z - 20;
    s.track.obstacles.push({
      id: 998, kind: 'arm', lane: 0, z, destroyed: false, consumed: false, zone: 0
    });
    const t = 20 / s.speed;
    if (slide) { run(s, t - 0.25); s.input('slide'); run(s, 0.45); }
    else run(s, t + 0.2);
    const hit = s.events.some(e => e.t === 'hit');
    assert.equal(hit, !slide, slide ? 'με γλίστρημα περνά' : 'όρθιος χτυπά');
  }
});

test('07 · το rack δεν περνιέται με άλμα, μόνο με αλλαγή λωρίδας', () => {
  const s = fresh();
  s.track.obstacles = [{ id: 997, kind: 'rack', lane: 0, z: s.player.z - 20, destroyed: false, consumed: false, zone: 0 }];
  s.track.chips = [];
  const t = 20 / s.speed;
  run(s, t - CONFIG.player.jumpTime * 0.5);
  s.input('jump');
  run(s, CONFIG.player.jumpTime);
  assert.ok(s.events.some(e => e.t === 'hit'), 'το άλμα δεν σώζει από rack');
});

test('07 · το ίδιο εμπόδιο χτυπά μία φορά ανά διέλευση', () => {
  const s = fresh();
  s.track.obstacles = [{ id: 996, kind: 'rack', lane: 0, z: s.player.z - 12, destroyed: false, consumed: false, zone: 0 }];
  s.track.chips = [];
  run(s, 2.0);
  const hits = s.events.filter(e => e.t === 'hit').length;
  assert.equal(hits, 1);
});

test('09 · δύο χτυπήματα μέσα στο παράθυρο φέρνουν σύλληψη', () => {
  const s = fresh();
  s.track.obstacles = [];
  s.track.chips = [];
  s.track.obstacles.push({ id: 1, kind: 'rack', lane: 0, z: s.player.z - 14, destroyed: false, consumed: false, zone: 0 });
  run(s, 1.2);
  assert.equal(s.chase, 'near');
  assert.equal(s.phase, 'running', 'το πρώτο χτύπημα δεν τελειώνει την παρτίδα');
  run(s, 0.6);
  assert.ok(s.chaseGap < 3, 'η σύζυγος πλησιάζει σε λιγότερο από τρία μέτρα');
  assert.ok(s.chaseGap >= CONFIG.chase.nearGap, 'η σύζυγος μένει πίσω από τον ήρωα');
  s.track.obstacles.push({ id: 2, kind: 'rack', lane: 0, z: s.player.z - 40, destroyed: false, consumed: false, zone: 0 });
  run(s, 2.5);
  assert.equal(s.phase, 'over');
  assert.equal(s.chase, 'caught');
});

test('09 · μετά από οκτώ καθαρά δευτερόλεπτα η σύζυγος απομακρύνεται', () => {
  const s = fresh();
  s.time = 26;
  s.linNextAt = Infinity;
  s.track.obstacles = [{ id: 1, kind: 'rack', lane: 0, z: s.player.z - 14, destroyed: false, consumed: false, zone: 0 }];
  s.track.chips = [];
  run(s, 1.2);
  assert.equal(s.chase, 'near');
  s.track.obstacles = [];
  const nearGap = s.chaseGap;
  assert.equal(s.reinforcementCount, 2);
  run(s, CONFIG.chase.hitWindow + 0.3);
  assert.equal(s.chase, 'far');
  assert.ok(s.chaseGap > nearGap);
  run(s, 1);
  assert.equal(s.chasersVisible, false);
  assert.equal(s.reinforcementCount, 0);
  // νέο χτύπημα μετά την ανάκαμψη ξαναφέρνει την κατάσταση near, όχι σύλληψη
  s.track.obstacles = [{ id: 3, kind: 'rack', lane: 0, z: s.player.z - 30, destroyed: false, consumed: false, zone: 0 }];
  run(s, 2.0);
  assert.equal(s.chase, 'near');
  assert.equal(s.phase, 'running');
  assert.equal(s.chasersVisible, true);
  assert.equal(s.reinforcementCount, 0);
});

test('09 · η καταδίωξη ενισχύεται όσο τρέχει ο παίκτης', () => {
  const s = fresh();
  assert.equal(s.reinforcementCount, 0);
  const gaps: number[] = [];
  for (const [i, time] of CONFIG.chase.reinforcementTimes.entries()) {
    s.time = time + 0.1;
    s.chase = 'far';
    s.linNextAt = Infinity;
    s.invuln = 10;
    run(s, 1.5);
    assert.equal(s.reinforcementCount, i + 1);
    gaps.push(s.chaseGap);
  }
  assert.ok(gaps.every((gap, i) => i === 0 || gap < gaps[i - 1]));
  assert.ok(gaps.every(gap => gap >= CONFIG.chase.pressureGap));
  s.reset();
  assert.equal(s.reinforcementCount, 0);
  assert.equal(s.chaseGap, CONFIG.chase.farGap);
});

test('09 · η προστασία μετά το χτύπημα καλύπτει επικαλυπτόμενα εμπόδια', () => {
  const s = fresh();
  s.track.chips = [];
  s.track.obstacles = [
    { id: 1, kind: 'rack', lane: 0, z: s.player.z - 14, destroyed: false, consumed: false, zone: 0 },
    { id: 2, kind: 'rack', lane: 0, z: s.player.z - 19, destroyed: false, consumed: false, zone: 0 }
  ];
  run(s, 1.4);
  assert.equal(s.phase, 'running', 'δύο εμπόδια στη σειρά μετράνε ως ένα χτύπημα');
});

test('11 · δέκα chips γεμίζουν τη μπάρα και το OVERCLOCK σπάει εμπόδια', () => {
  const s = fresh();
  s.track.obstacles = [];
  s.track.chips = [];
  for (let i = 0; i < 10; i++) {
    s.track.chips.push({ id: 100 + i, lane: 0, z: s.player.z - 3 - i * 3, y: 1.05, taken: false });
  }
  run(s, 2.0);
  assert.equal(s.chips, 10);
  assert.equal(s.ocReady, true);
  assert.ok(s.events.some(e => e.t === 'charge-full'));

  s.track.obstacles = [
    { id: 7, kind: 'rack', lane: 0, z: s.player.z - 24, destroyed: false, consumed: false, zone: 0 },
    { id: 8, kind: 'forklift', lane: 0, z: s.player.z - 30, destroyed: false, consumed: false, zone: 0 },
    { id: 9, kind: 'slipper', lane: 1, z: s.player.z - 24, destroyed: false, consumed: false, zone: 0 }
  ];
  assert.equal(s.tryOverclock(), true);
  assert.equal(s.charge, 0);
  run(s, 0.45);
  assert.ok(s.player.z > s.track.obstacles[0].z + 10, 'η 5090 χτυπά πριν φτάσει ο παίκτης');
  assert.deepEqual(s.track.obstacles.map(o => o.destroyed), [true, true, false]);
  assert.equal(s.phase, 'running');
});

test('11 · δεύτερη εντολή ενεργοποίησης δεν κάνει τίποτα', () => {
  const s = fresh();
  s.charge = CONFIG.chips.perCharge;
  assert.equal(s.tryOverclock(), true);
  assert.equal(s.tryOverclock(), false);
});

test('11 · το OVERCLOCK απορροφά το rack που είναι πέρα από την εμβέλεια της 5090', () => {
  const s = fresh();
  s.track.chips = [];
  s.charge = CONFIG.chips.perCharge;
  s.tryOverclock();
  s.track.obstacles = [{ id: 8, kind: 'rack', lane: 0, z: s.player.z - 60, destroyed: false, consumed: false, zone: 0 }];
  run(s, 3.5);
  assert.equal(s.phase, 'running', 'δεν χτυπά');
  assert.equal(s.track.obstacles[0].destroyed, false, 'το rack μένει όρθιο');
});

test('11 · λήξη προστασίας μέσα σε εμπόδιο δεν τραυματίζει', () => {
  const s = fresh();
  s.track.chips = [];
  s.charge = CONFIG.chips.perCharge;
  s.tryOverclock();
  // το rack τοποθετείται ώστε να το διαπερνά τη στιγμή που λήγει το power up
  const z = s.player.z - s.speed * (CONFIG.overclock.duration - 0.05);
  s.track.obstacles = [{ id: 9, kind: 'rack', lane: 0, z, destroyed: false, consumed: false, zone: 0 }];
  run(s, CONFIG.overclock.duration + 0.5);
  assert.equal(s.phase, 'running');
});

test('11 · κατά το OVERCLOCK τα chips μετράνε στο σκορ χωρίς να φορτίζουν', () => {
  const s = fresh();
  s.track.obstacles = [];
  s.track.chips = [];
  s.charge = CONFIG.chips.perCharge;
  s.tryOverclock();
  for (let i = 0; i < 4; i++) {
    s.track.chips.push({ id: 200 + i, lane: 0, z: s.player.z - 3 - i * 3, y: 1.05, taken: false });
  }
  run(s, 1.2);
  assert.equal(s.chips, 4);
  assert.equal(s.charge, 0, 'η μπάρα δεν φορτίζει όσο τρέχει το power up');
  assert.ok(s.score >= 40);
});

test('10 · η αρπάγη κλειδώνει λωρίδα και δεν ακολουθεί τον παίκτη', () => {
  const s = fresh();
  s.linNextAt = 0.2;
  run(s, 0.4);
  assert.equal(s.linPhase, 'aim');
  const locked = s.linLane;
  s.input(locked === 1 ? 'left' : 'right');
  run(s, CONFIG.lin.telegraph + 0.1);
  assert.equal(s.linLane, locked, 'ο δείκτης μένει στην ίδια λωρίδα');
});

test('10 · ο παίκτης που αλλάζει λωρίδα εγκαίρως ξεφεύγει', () => {
  const s = fresh();
  s.track.obstacles = [];
  s.linNextAt = 0.2;
  run(s, 0.4);
  const target: Lane = s.linLane;
  const escape: Lane = (target === 1 ? 0 : (target + 1)) as Lane;
  s.input(escape > target ? 'right' : 'left');
  run(s, CONFIG.lin.telegraph + CONFIG.lin.strikeTime + 0.3);
  assert.equal(s.phase, 'running');
  assert.ok(s.events.some(e => e.t === 'lin-miss') || s.linPhase === 'recover');
});

test('10 · με ενεργό OVERCLOCK η αρπάγη αποκρούεται', () => {
  const s = fresh();
  s.track.obstacles = [];
  s.track.chips = [];
  s.linNextAt = 0.2;
  run(s, 0.4);
  s.player.lane = s.linLane; s.player.x = laneX(s.linLane);
  s.charge = CONFIG.chips.perCharge;
  s.tryOverclock();
  run(s, CONFIG.lin.telegraph + CONFIG.lin.strikeTime + 0.2);
  assert.ok(s.events.some(e => e.t === 'lin-repel'), 'η GPU απωθεί τον μαγνήτη');
  assert.equal(s.phase, 'running');
});

test('03 · η παύση παγώνει τον χρόνο και συνεχίζει από το ίδιο σημείο', () => {
  const s = fresh();
  s.charge = CONFIG.chips.perCharge;
  s.tryOverclock();
  run(s, CONFIG.overclock.duration - 1.0);
  const left = s.ocTime, dist = s.distance;
  s.pause();
  run(s, 3.0);                                   // δεν πρέπει να τρέξει τίποτα
  assert.equal(s.ocTime, left);
  assert.equal(s.distance, dist);
  s.resume();
  run(s, 0.5);
  assert.ok(s.ocTime < left && s.ocTime > 0, 'συνεχίζει από το υπόλοιπο');
});

test('03 · το restart καθαρίζει κατάσταση, χρόνους και εισόδους', () => {
  const s = fresh();
  s.input('right'); s.input('jump');
  run(s, 5);
  s.charge = 5;
  s.reset(777);
  assert.equal(s.phase, 'title');
  assert.equal(s.distance, 0);
  assert.equal(s.charge, 0);
  assert.equal(s.chips, 0);
  assert.equal(s.player.lane, 0);
  assert.equal(s.player.x, 0);
  assert.equal(s.linPhase, 'idle');
  assert.equal(s.chase, 'far');
  s.start();
  run(s, 1);
  assert.ok(s.distance > 0);
});

test('11 · το σκορ είναι μέτρα συν δέκα ανά chip', () => {
  const s = fresh();
  s.track.obstacles = [];
  s.track.chips = [{ id: 1, lane: 0, z: s.player.z - 5, y: 1.05, taken: false }];
  run(s, 2);
  assert.equal(s.score, Math.floor(s.distance) + 10);
});

test('15 · η αιτία θανάτου περιγράφεται με λωρίδα', () => {
  const s = fresh();
  s.track.chips = [];
  s.player.lane = 1; s.player.x = laneX(1);
  s.track.obstacles = [
    { id: 1, kind: 'rack', lane: 1, z: s.player.z - 14, destroyed: false, consumed: false, zone: 0 },
    { id: 2, kind: 'rack', lane: 1, z: s.player.z - 60, destroyed: false, consumed: false, zone: 0 }
  ];
  run(s, 3.5);
  assert.equal(s.phase, 'over');
  assert.match(s.causeText(), /rack|αρπάγη/);
  assert.match(s.causeText(), /δεξιά/);
});
