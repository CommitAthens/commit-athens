/**
 * Αυτόματος παίκτης για τις δοκιμές δικαιοσύνης και αντοχής.
 *
 * Δεν είναι μέρος του παιχνιδιού. Παίζει πάνω στην ίδια προσομοίωση με τους
 * ίδιους φυσικούς περιορισμούς: 150 ms ανά λωρίδα, 700 ms άλμα, 650 ms
 * γλίστρημα, 300 ms χρόνος αντίδρασης πριν δεσμευτεί σε απόφαση.
 */
import { Sim } from '../src/sim/Sim.ts';
import { CONFIG, OBSTACLES, LANES, type Lane, type ObstacleKind } from '../src/core/Config.ts';

const STEP = CONFIG.sim.step;

interface Hazard { kind: ObstacleKind | 'grapple'; near: number; far: number; solve: 'jump' | 'slide' | 'none'; }

function hazards(sim: Sim, lane: Lane): Hazard[] {
  const out: Hazard[] = [];
  for (const o of sim.track.obstacles) {
    if (o.lane !== lane || o.destroyed || o.consumed) continue;
    const spec = OBSTACLES[o.kind];
    out.push({
      kind: o.kind,
      near: o.z + spec.length / 2 + CONFIG.player.depth / 2,
      far: o.z - spec.length / 2 - CONFIG.player.depth / 2,
      solve: spec.solve
    });
  }
  if ((sim.linPhase === 'aim' || sim.linPhase === 'strike') && sim.linLane === lane) {
    out.push({ kind: 'grapple', near: sim.linStrikeZ + 2.6, far: sim.linStrikeZ - 2.6, solve: 'none' });
  }
  return out.sort((a, b) => b.near - a.near);
}

/** Απόσταση μέχρι το πρώτο εμπόδιο που επιβάλλει αλλαγή λωρίδας. */
function blockDistance(sim: Sim, lane: Lane): number {
  const z = sim.player.z;
  let best = Infinity;
  for (const h of hazards(sim, lane)) {
    // αγνοούμε μόνο ό,τι έχει περάσει ΟΛΟΚΛΗΡΟ· ένα rack που είναι ακόμη
    // δίπλα μας εμποδίζει την είσοδο στη λωρίδα του
    if (h.far > z) continue;
    if (h.solve !== 'none') continue;
    best = Math.min(best, Math.max(0, z - h.near));
  }
  return best;
}

/** Το επόμενο εμπόδιο της λωρίδας που λύνεται με κίνηση. */
function nextAction(sim: Sim, lane: Lane): { dist: number; solve: 'jump' | 'slide' } | null {
  const z = sim.player.z;
  let best: { dist: number; solve: 'jump' | 'slide' } | null = null;
  for (const h of hazards(sim, lane)) {
    if (h.far > z || h.solve === 'none') continue;
    const d = z - h.near;
    if (d < -0.5) continue;                // ήδη μέσα του, δεν προλαβαίνουμε
    if (!best || d < best.dist) best = { dist: Math.max(0, d), solve: h.solve };
  }
  return best;
}

export interface AutoState { committed: Lane | null; }

export function makeAuto(): AutoState { return { committed: null }; }

/** Μία απόφαση ανά βήμα. Δεν στέλνει εντολή αν δεν αλλάζει κάτι. */
export function think(sim: Sim, st: AutoState): void {
  const p = sim.player;
  const speed = sim.speed;
  const decideAt = speed * 2.1;            // αποφασίζει νωρίς, όπως κάποιος που κοιτά μπροστά

  // --- επιλογή λωρίδας ---
  // Σημασία έχει η πραγματική θέση του σώματος: όσο διαρκεί η μετάβαση, ο
  // παίκτης αγγίζει ακόμη την παλιά λωρίδα.
  const mine = blockDistance(sim, p.lane);
  if (mine < decideAt) {
    let bestLane = p.lane;
    let bestScore = mine;
    for (const cand of LANES) {
      if (cand === p.lane) continue;
      const moves = Math.abs(cand - p.lane);
      const timeNeeded = moves * CONFIG.lanes.changeTime + 0.05;
      if (mine / speed < timeNeeded) continue;      // δεν προλαβαίνουμε
      const d = blockDistance(sim, cand);
      if (d > bestScore + 5) { bestScore = d; bestLane = cand; }
    }
    if (bestLane !== p.lane) st.committed = bestLane;
  }

  if (st.committed !== null && st.committed !== p.lane) {
    const dir = st.committed > p.lane ? 'right' : 'left';
    sim.input(dir);
    return;                                 // μία πρόθεση ανά βήμα
  }
  if (st.committed === p.lane) st.committed = null;

  // --- άλμα και γλίστρημα για τη λωρίδα στην οποία βρισκόμαστε ---
  const act = nextAction(sim, p.lane);
  if (!act) return;
  const tt = act.dist / speed;
  if (act.solve === 'jump') {
    // ξεκινάμε το άλμα ώστε να είμαστε ψηλά όταν φτάσουμε
    if (p.grounded && tt > 0 && tt <= CONFIG.player.jumpTime * 0.42) sim.input('jump');
  } else {
    if (p.grounded && !p.sliding && tt > 0 && tt <= 0.26) sim.input('slide');
  }
}

export interface PlayResult {
  ok: boolean;
  cause: string;
  meters: number;
  seed: number;
  snapshot: string;
}

/** Διαγνωστικό στιγμιότυπο τη στιγμή του θανάτου. */
function snapshot(sim: Sim): string {
  const p = sim.player;
  const lines: string[] = [];
  lines.push(`θέση z=${p.z.toFixed(1)} lane=${p.lane} x=${p.x.toFixed(2)} y=${p.y.toFixed(2)} v=${sim.speed.toFixed(1)}`);
  for (const lane of LANES) {
    const hs = hazards(sim, lane).filter(h => h.near <= p.z + 4 && h.near > p.z - 90)
      .slice(0, 3)
      .map(h => `${h.kind}@${(p.z - h.near).toFixed(0)}μ`);
    lines.push(`  λωρίδα ${lane}: ${hs.length ? hs.join(' ') : 'καθαρή'}`);
  }
  lines.push(`  lin=${sim.linPhase}/${sim.linLane}`);
  const killer = sim.track.obstacles.find(o => o.consumed);
  if (killer) {
    lines.push(`  ΧΤΥΠΗΜΑ: ${killer.kind} λωρίδα ${killer.lane} στο z=${killer.z.toFixed(1)} ` +
      `(απόσταση ${(p.z - killer.z).toFixed(1)}μ, πλάγια ${Math.abs(killer.lane * CONFIG.lanes.width - p.x).toFixed(2)})`);
  } else {
    lines.push(`  ΧΤΥΠΗΜΑ: ${sim.cause} στη λωρίδα ${sim.causeLane}`);
  }
  return lines.join('\n');
}

export function playSeed(seed: number, seconds: number, startSpeed?: number): PlayResult {
  const sim = new Sim(seed);
  sim.start();
  if (startSpeed) sim.speed = startSpeed;
  const st = makeAuto();
  const n = Math.round(seconds / STEP);
  for (let i = 0; i < n; i++) {
    think(sim, st);
    const before = sim.phase;
    sim.fixedStep(STEP);
    if (sim.phase === 'over' && before === 'running') {
      return { ok: false, cause: sim.cause, meters: sim.distance, seed, snapshot: snapshot(sim) };
    }
  }
  return { ok: true, cause: '', meters: sim.distance, seed, snapshot: '' };
}
