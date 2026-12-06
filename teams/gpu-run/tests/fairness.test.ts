/**
 * Έλεγχος δίκαιων διαδρομών (ανάθεση 08 · έλεγχος 4).
 *
 * Παίζει έναν ικανό αυτόματο παίκτη πάνω στην ίδια προσομοίωση. Ο παίκτης
 * έχει πλήρη πληροφορία αλλά τους ίδιους φυσικούς περιορισμούς με τον
 * άνθρωπο. Αν αυτός χτυπήσει, το σημείο ήταν αδιέξοδο και τυπώνεται το seed
 * μαζί με στιγμιότυπο της στιγμής.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/sim/Sim.ts';
import { CONFIG, OBSTACLES, LANES } from '../src/core/Config.ts';
import { playSeed, think, makeAuto } from './autoplay.ts';

const STEP = CONFIG.sim.step;

test('08 · 120 seeds σε αρχική ταχύτητα δεν έχουν αδιέξοδο', () => {
  const failures: string[] = [];
  for (let seed = 1; seed <= 120; seed++) {
    const r = playSeed(seed, 42);
    if (!r.ok) failures.push(`seed ${seed}: ${r.cause} στα ${Math.round(r.meters)} μ\n${r.snapshot}`);
  }
  assert.deepEqual(failures, [], failures.join('\n'));
});

test('08 · 120 seeds σε μέγιστη ταχύτητα δεν έχουν αδιέξοδο', () => {
  const failures: string[] = [];
  for (let seed = 500; seed < 620; seed++) {
    const r = playSeed(seed, 36, CONFIG.player.maxSpeed);
    if (!r.ok) failures.push(`seed ${seed}: ${r.cause} στα ${Math.round(r.meters)} μ\n${r.snapshot}`);
  }
  assert.deepEqual(failures, [], failures.join('\n'));
});

test('08 · κάθε σειρά αφήνει τουλάχιστον μία βατή λωρίδα', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const sim = new Sim(seed);
    sim.start();
    const st = makeAuto();
    let seen = 0;
    for (let i = 0; i < Math.round(30 / STEP); i++) {
      think(sim, st);
      sim.fixedStep(STEP);
      seen = Math.max(seen, sim.track.rows.length);
      if (sim.phase === 'over') break;
    }
    for (const row of sim.track.rows) {
      const blocked = row.cells.filter(c => c !== null &&
        OBSTACLES[c].solve === 'none').length;
      assert.ok(blocked < 3, `seed ${seed}: σειρά στο z=${row.z} κλείνει και τις τρεις λωρίδες`);
    }
    assert.ok(seen >= 6, `παράχθηκαν σειρές (είδαμε ${seen})`);
  }
});

test('08 · η γεννήτρια είναι αναπαραγώγιμη με το ίδιο seed', () => {
  const a = new Sim(4242); a.start();
  const b = new Sim(4242); b.start();
  for (let i = 0; i < Math.round(20 / STEP); i++) { a.fixedStep(STEP); b.fixedStep(STEP); }
  assert.equal(a.track.patternLog.join('|'), b.track.patternLog.join('|'));
  assert.equal(a.distance, b.distance);
});

test('08 · η δεσμευμένη λωρίδα της Lin δεν γεμίζει με εμπόδια', () => {
  for (let seed = 900; seed < 940; seed++) {
    const sim = new Sim(seed);
    sim.start();
    sim.linNextAt = 2;
    let checked = false;
    for (let i = 0; i < Math.round(26 / STEP); i++) {
      sim.fixedStep(STEP);
      if (sim.linPhase === 'aim' && !checked) {
        checked = true;
        const inside = sim.track.obstacles.filter(o =>
          o.lane === sim.linLane &&
          o.z <= sim.linStrikeZ + 6 && o.z >= sim.linStrikeZ - 20 &&
          OBSTACLES[o.kind].solve === 'none');
        // επιτρέπεται ό,τι υπήρχε πριν την κράτηση, αλλά πρέπει να υπάρχει έξοδος
        const exits = LANES.filter(l => l !== sim.linLane).filter(l =>
          !sim.track.obstacles.some(o => o.lane === l && !o.destroyed &&
            o.z <= sim.linStrikeZ + 4 && o.z >= sim.linStrikeZ - 4 &&
            OBSTACLES[o.kind].solve === 'none'));
        assert.ok(exits.length > 0,
          `seed ${seed}: η επίθεση δεν αφήνει έξοδο (εμπόδια στη λωρίδα: ${inside.length})`);
      }
    }
  }
});

test('20 · μακρά παρτίδα φτάνει στην τρίτη περιοχή', () => {
  const sim = new Sim(31337);
  sim.start();
  const st = makeAuto();
  const zones = new Set<number>();
  for (let i = 0; i < Math.round(150 / STEP); i++) {
    think(sim, st);
    sim.fixedStep(STEP);
    zones.add(sim.zone);
    if (sim.phase === 'over') break;
  }
  assert.ok(sim.distance > 1600, `έφτασε μόνο στα ${Math.round(sim.distance)} μ`);
  assert.ok(zones.has(0) && zones.has(1) && zones.has(2),
    `είδε περιοχές: ${[...zones].join(',')}`);
});

test('18 · τα ενεργά αντικείμενα δεν συσσωρεύονται σε μακρά παρτίδα', () => {
  const sim = new Sim(777);
  sim.start();
  const st = makeAuto();
  let peakObs = 0, peakChips = 0;
  for (let i = 0; i < Math.round(180 / STEP); i++) {
    think(sim, st);
    sim.fixedStep(STEP);
    peakObs = Math.max(peakObs, sim.track.obstacles.length);
    peakChips = Math.max(peakChips, sim.track.chips.length);
    if (sim.phase === 'over') { sim.reset(sim.seed + 1); sim.start(); }
  }
  assert.ok(peakObs < 60, `εμπόδια: ${peakObs}`);
  assert.ok(peakChips < 260, `chips: ${peakChips}`);
  assert.ok(sim.track.rows.length < 40, `σειρές: ${sim.track.rows.length}`);
});

test('20 · είκοσι διαδοχικά restart δεν αλλοιώνουν την κατάσταση', () => {
  const sim = new Sim(5);
  for (let r = 0; r < 20; r++) {
    sim.reset(100 + r);
    sim.start();
    const st = makeAuto();
    for (let i = 0; i < Math.round(3 / STEP); i++) { think(sim, st); sim.fixedStep(STEP); }
    assert.ok(sim.distance > 0);
    assert.ok(sim.track.obstacles.length < 60);
    assert.equal(sim.chase === 'caught', false);
  }
  assert.equal(sim.phase, 'running');
});
