/**
 * Η προσομοίωση. Καθαρό TypeScript, χωρίς Three.js και χωρίς DOM, ώστε να
 * τρέχει αυτούσια στα tests. Ο renderer, το HUD και ο ήχος διαβάζουν αυτή
 * την κατάσταση — δεν υπάρχει δεύτερη προσομοίωση πουθενά.
 */
import { CONFIG, LANES, OBSTACLES, laneX, obstacleX, type Intent, type Lane } from '../core/Config.ts';
import { Rng } from '../core/Rng.ts';
import { Track } from './Track.ts';

export type Phase = 'title' | 'intro' | 'running' | 'paused' | 'over';
export type ChaseState = 'far' | 'near' | 'caught';
export type LinPhase = 'idle' | 'aim' | 'strike' | 'recover';

export type SimEvent =
  | { t: 'chip'; combo: number }
  | { t: 'charge-full' }
  | { t: 'jump' } | { t: 'land'; hard: boolean } | { t: 'slide' }
  | { t: 'lane'; dir: -1 | 1 }
  | { t: 'hit'; cause: string; lane: Lane }
  | { t: 'destroy'; kind: string; lane: Lane; z: number; x: number }
  | { t: 'forklift-beep' }
  | { t: 'oc-on' } | { t: 'oc-off' }
  | { t: 'lin-appear' } | { t: 'lin-lock'; lane: Lane }
  | { t: 'lin-strike'; lane: Lane } | { t: 'lin-miss'; lane: Lane }
  | { t: 'lin-repel' }
  | { t: 'wife-near' } | { t: 'wife-far' }
  | { t: 'zone'; index: number }
  | { t: 'over'; cause: string };

export interface PlayerState {
  lane: Lane;            // λωρίδα στόχος
  x: number;             // πραγματική οριζόντια θέση
  z: number;
  y: number;
  vy: number;
  grounded: boolean;
  sliding: boolean;
  slideT: number;
  height: number;
}

const GRAV = 8 * CONFIG.player.jumpHeight / (CONFIG.player.jumpTime ** 2);
const JUMP_V = 4 * CONFIG.player.jumpHeight / CONFIG.player.jumpTime;

export const LANE_NAMES: Record<Lane, string> = {
  [-1]: 'αριστερή λωρίδα', 0: 'μεσαία λωρίδα', 1: 'δεξιά λωρίδα'
} as Record<Lane, string>;

export class Sim {
  phase: Phase = 'title';
  time = 0;              // χρόνος παιχνιδιού από τη στιγμή του ελέγχου
  distance = 0;
  speed: number = CONFIG.player.speed;
  chips = 0;
  charge = 0;
  score = 0;
  zone = 0;

  player: PlayerState = {
    lane: 0, x: 0, z: 0, y: 0, vy: 0,
    grounded: true, sliding: false, slideT: 0, height: CONFIG.player.standHeight
  };

  // καταδίωξη
  chase: ChaseState = 'far';
  chaseGap: number = CONFIG.chase.farGap;
  private chaseRetreatAt: number | null = null;
  private chaseStartedAt = 0;
  hitWindow: number = 0;
  invuln: number = 0;

  // Agent Lin
  linPhase: LinPhase = 'idle';
  linTimer: number = 0;
  linLane: Lane = 0;
  linStrikeZ = 0;
  linNextAt: number = CONFIG.lin.firstAttackAt;
  linMissedOnce = false;
  linVisible = false;

  // OVERCLOCK
  ocTime: number = 0;
  gpuThrow: { x: number; y: number; z: number; remaining: number } | null = null;
  get ocActive(): boolean { return this.ocTime > 0; }
  get ocReady(): boolean { return this.charge >= CONFIG.chips.perCharge; }

  cause = '';
  causeLane: Lane = 0;
  events: SimEvent[] = [];
  track: Track;
  readonly seed: number;
  private rng: Rng;
  private queued: Intent[] = [];
  private jumpBuffer = 0;
  private coyote = 0;
  private acc = 0;
  private comboChips = 0;
  private comboT = 0;
  /** Εμπόδια που διαπεράστηκαν με ενεργό OVERCLOCK: δεν χτυπούν στη λήξη. */
  private immune = new Set<number>();

  constructor(seed = Math.floor(Math.random() * 1e9)) {
    this.seed = seed >>> 0;
    this.rng = new Rng(this.seed ^ 0x9e3779b9);
    this.track = new Track(this.seed,
      z => this.difficultyAt(z),
      z => this.speedAtDistance(Math.abs(z)));
    this.track.ensureAhead(0);
  }

  /* ---------------- βοηθητικά καμπύλης ---------------- */
  difficultyAt(z: number): number {
    const m = Math.abs(z);
    return Math.min(1, m / 2200);
  }
  speedAtDistance(m: number): number {
    const t = Math.sqrt(Math.max(0, 2 * m / CONFIG.player.accel + 1e-6));
    const v = Math.sqrt(CONFIG.player.speed ** 2 + 2 * CONFIG.player.accel * m);
    void t;
    return Math.min(CONFIG.player.maxSpeed, v);
  }

  /* ---------------- κύκλος ζωής ---------------- */
  start(): void {
    this.phase = 'running';
    this.time = 0;
  }

  reset(seed = this.rng.int(1, 1e9)): void {
    const s = seed >>> 0;
    (this as { seed: number }).seed = s;
    this.rng = new Rng(s ^ 0x9e3779b9);
    this.phase = 'title';
    this.time = 0; this.distance = 0; this.speed = CONFIG.player.speed;
    this.chips = 0; this.charge = 0; this.score = 0; this.zone = 0;
    this.player = {
      lane: 0, x: 0, z: 0, y: 0, vy: 0,
      grounded: true, sliding: false, slideT: 0, height: CONFIG.player.standHeight
    };
    this.chase = 'far'; this.chaseGap = CONFIG.chase.farGap;
    this.chaseRetreatAt = null;
    this.chaseStartedAt = 0;
    this.hitWindow = 0; this.invuln = 0;
    this.linPhase = 'idle'; this.linTimer = 0; this.linLane = 0;
    this.linNextAt = CONFIG.lin.firstAttackAt; this.linMissedOnce = false;
    this.linVisible = false;
    this.gpuThrow = null;
    this.ocTime = 0; this.cause = ''; this.causeLane = 0;
    this.events.length = 0; this.queued.length = 0;
    this.jumpBuffer = 0; this.coyote = 0; this.acc = 0;
    this.comboChips = 0; this.comboT = 0;
    this.immune.clear();
    this.track = new Track(s, z => this.difficultyAt(z), z => this.speedAtDistance(Math.abs(z)));
    this.track.ensureAhead(0);
  }

  pause(): void { if (this.phase === 'running') this.phase = 'paused'; }
  resume(): void { if (this.phase === 'paused') this.phase = 'running'; }

  /** Μία κίνηση του παίκτη, μία πρόθεση. */
  input(i: Intent): void {
    if (this.phase !== 'running') return;
    this.queued.push(i);
  }

  /* ---------------- βρόχος με σταθερό βήμα ---------------- */
  advance(dtReal: number): void {
    if (this.phase !== 'running') { this.queued.length = 0; return; }
    this.acc = Math.min(this.acc + dtReal, CONFIG.sim.maxCatchUp);
    const step = CONFIG.sim.step;
    while (this.acc >= step) { this.fixedStep(step); this.acc -= step; }
  }

  /** Ντετερμινιστικό βήμα — το χρησιμοποιούν και τα tests. */
  fixedStep(dt: number): void {
    if (this.phase !== 'running') return;
    this.time += dt;
    this.consumeInput();

    // ταχύτητα και απόσταση
    this.speed = Math.min(CONFIG.player.maxSpeed, this.speed + CONFIG.player.accel * dt);
    const ds = this.speed * dt;
    const prevZ = this.player.z;
    this.player.z -= ds;
    this.distance += ds;

    // η ζώνη βγαίνει από τη θέση στον κόσμο, την ίδια που χρησιμοποιεί και ο
    // renderer για τα τμήματα· έτσι σκηνικό και HUD δεν μπορούν να διαφωνήσουν
    const zoneNow = this.track.zoneAt(this.player.z);
    if (zoneNow !== this.zone) { this.zone = zoneNow; this.events.push({ t: 'zone', index: zoneNow }); }

    this.stepPlayer(dt);
    this.track.ensureAhead(this.player.z);
    this.stepLin(dt);
    this.stepGpuThrow(dt);
    this.stepChips(prevZ);
    this.stepCollisions(prevZ);
    this.stepChase(dt);

    if (this.ocTime > 0) {
      this.ocTime -= dt;
      if (this.ocTime <= 0) { this.ocTime = 0; this.events.push({ t: 'oc-off' }); }
    }
    if (this.invuln > 0) this.invuln -= dt;
    if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) this.comboChips = 0; }

    this.score = Math.floor(this.distance * CONFIG.scoring.perMeter) +
                 this.chips * CONFIG.chips.score;
  }

  private consumeInput(): void {
    for (const i of this.queued) {
      switch (i) {
        case 'left':
          if (this.player.lane > -1) {
            this.player.lane = (this.player.lane - 1) as Lane;
            this.events.push({ t: 'lane', dir: -1 });
          }
          break;
        case 'right':
          if (this.player.lane < 1) {
            this.player.lane = (this.player.lane + 1) as Lane;
            this.events.push({ t: 'lane', dir: 1 });
          }
          break;
        case 'jump':
          this.jumpBuffer = CONFIG.player.jumpBuffer;
          break;
        case 'slide':
          if (this.player.grounded) this.beginSlide();
          else { this.player.vy = Math.min(this.player.vy, -GRAV * 0.42); }
          break;
        case 'overclock':
          this.tryOverclock();
          break;
      }
    }
    this.queued.length = 0;
  }

  private beginSlide(): void {
    this.player.sliding = true;
    this.player.slideT = CONFIG.player.slideTime;
    this.events.push({ t: 'slide' });
  }

  tryOverclock(): boolean {
    if (!this.ocReady || this.ocActive) return false;
    this.charge = 0;
    this.ocTime = CONFIG.overclock.duration;
    const p = this.player;
    this.gpuThrow = { x: p.x, y: p.y + 1.15, z: p.z - 0.5, remaining: CONFIG.overclock.throwRange };
    this.events.push({ t: 'oc-on' });
    return true;
  }

  private stepPlayer(dt: number): void {
    const p = this.player;
    // οριζόντια: σταθερή ταχύτητα ανά λωρίδα, ώστε 150 ms ανά μετάβαση
    const targetX = laneX(p.lane);
    const rate = CONFIG.lanes.width / CONFIG.lanes.changeTime;
    const dx = targetX - p.x;
    const move = Math.sign(dx) * Math.min(Math.abs(dx), rate * dt);
    p.x += move;

    // κατακόρυφη
    if (!p.grounded) {
      p.vy -= GRAV * dt;
      p.y += p.vy * dt;
      if (p.y <= 0) {
        const hard = p.vy < -JUMP_V * 0.7;
        p.y = 0; p.vy = 0; p.grounded = true; this.coyote = CONFIG.player.coyote;
        this.events.push({ t: 'land', hard });
      }
    } else {
      this.coyote = Math.max(0, this.coyote - dt);
    }

    if (this.jumpBuffer > 0) {
      this.jumpBuffer -= dt;
      if (p.grounded || this.coyote > 0) {
        p.vy = JUMP_V; p.grounded = false; p.sliding = false; p.slideT = 0;
        this.jumpBuffer = 0; this.coyote = 0;
        this.events.push({ t: 'jump' });
      }
    }

    if (p.sliding) {
      p.slideT -= dt;
      if (p.slideT <= 0 || !p.grounded) p.sliding = false;
    }
    p.height = p.sliding ? CONFIG.player.slideHeight : CONFIG.player.standHeight;
  }

  /* ---------------- Agent Lin ---------------- */
  private stepLin(dt: number): void {
    const C = CONFIG.lin;
    switch (this.linPhase) {
      case 'idle':
        this.linVisible = false;
        if (this.time >= this.linNextAt) this.beginLinAttack();
        break;
      case 'aim':
        this.linTimer -= dt;
        if (this.linTimer <= 0) {
          this.linPhase = 'strike';
          this.linTimer = C.strikeTime;
          this.events.push({ t: 'lin-strike', lane: this.linLane });
        }
        break;
      case 'strike': {
        this.linTimer -= dt;
        const inZone = Math.abs(this.player.z - this.linStrikeZ) < 2.4;
        if (inZone && this.player.lane === this.linLane && Math.abs(this.player.x - laneX(this.linLane)) < 1.4) {
          if (this.ocActive) {
            this.events.push({ t: 'lin-repel' });
            this.linPhase = 'recover'; this.linTimer = C.recover;
          } else if (this.invuln <= 0) {
            this.registerHit('grapple', this.linLane);
            this.linPhase = 'recover'; this.linTimer = C.recover;
          }
        } else if (this.linTimer <= 0) {
          this.linMissedOnce = true;
          this.events.push({ t: 'lin-miss', lane: this.linLane });
          this.linPhase = 'recover'; this.linTimer = C.recover;
        }
        break;
      }
      case 'recover':
        this.linTimer -= dt;
        if (this.linTimer <= 0) {
          this.linPhase = 'idle';
          this.linVisible = false;
          this.linNextAt = this.time + this.rng.range(C.repeatEvery[0], C.repeatEvery[1]);
        }
        break;
    }
  }

  private beginLinAttack(): void {
    const C = CONFIG.lin;
    // επιλέγεται λωρίδα και δεσμεύεται στη γεννήτρια, ώστε να μείνει έξοδος
    const lane = this.pickAttackLane();
    if (lane === null) { this.linNextAt = this.time + 3; return; }
    this.linLane = lane;
    this.linPhase = 'aim';
    this.linTimer = C.telegraph;
    this.linVisible = true;
    // το χτύπημα πέφτει εκεί που θα βρίσκεται ο παίκτης μετά το telegraph
    this.linStrikeZ = this.player.z - this.speed * C.telegraph;
    this.track.addReservation({
      lane, fromZ: this.linStrikeZ + 24, toZ: this.linStrikeZ - C.reserveAhead
    });
    this.events.push({ t: 'lin-appear' });
    this.events.push({ t: 'lin-lock', lane });
  }

  /** Η επίθεση πρέπει να αφήνει προσιτή διέξοδο, αλλιώς αναβάλλεται. */
  private pickAttackLane(): Lane | null {
    const strikeZ = this.player.z - this.speed * CONFIG.lin.telegraph;
    const candidates: Lane[] = [];
    for (const lane of LANES) {
      if (Math.abs(lane - this.player.lane) > 1) continue;
      const others = LANES.filter(l => l !== lane);
      const open = others.some(l => !this.laneBlockedNear(l, strikeZ));
      if (open) candidates.push(lane);
    }
    if (!candidates.length) return null;
    // προτιμά τη λωρίδα του παίκτη: διαβάζεται καλύτερα ως απειλή
    if (candidates.includes(this.player.lane)) return this.player.lane;
    return candidates[this.rng.int(0, candidates.length - 1)];
  }

  private laneBlockedNear(lane: Lane, z: number): boolean {
    return this.track.obstacles.some(o => {
      if (o.lane !== lane || o.destroyed) return false;
      const len = OBSTACLES[o.kind].length;
      return z <= o.z + len / 2 + 6 && z >= o.z - len / 2 - 6 &&
             OBSTACLES[o.kind].solve === 'none';
    });
  }

  /* ---------------- chips ---------------- */
  private stepChips(prevZ: number): void {
    const p = this.player;
    for (const c of this.track.chips) {
      if (c.taken) continue;
      if (c.z > prevZ + 1 || c.z < p.z - 1) continue;
      if (Math.abs(laneX(c.lane) - p.x) > 1.25) continue;
      const bottom = p.y, top = p.y + p.height;
      if (c.y < bottom - 0.55 || c.y > top + 0.45) continue;
      c.taken = true;
      this.chips++;
      this.comboChips++; this.comboT = 1.2;
      if (!this.ocActive) {
        if (this.charge < CONFIG.chips.perCharge) {
          this.charge++;
          if (this.charge === CONFIG.chips.perCharge) this.events.push({ t: 'charge-full' });
        }
      }
      this.events.push({ t: 'chip', combo: this.comboChips });
    }
  }

  /* ---------------- συγκρούσεις ---------------- */
  private destroyObstacle(o: Track['obstacles'][number], x: number): void {
    o.destroyed = true;
    this.events.push({ t: 'destroy', kind: o.kind, lane: o.lane, z: o.z, x });
  }

  private stepGpuThrow(dt: number): void {
    const gpu = this.gpuThrow;
    if (!gpu) return;
    const prevZ = gpu.z;
    const distance = Math.min(gpu.remaining, CONFIG.overclock.throwSpeed * dt);
    gpu.z -= distance;
    gpu.remaining -= distance;
    for (const o of this.track.obstacles) {
      if (o.destroyed || o.consumed || o.z >= this.player.z) continue;
      const halfLength = OBSTACLES[o.kind].length / 2;
      if (prevZ < o.z - halfLength || gpu.z > o.z + halfLength) continue;
      const x = obstacleX(o.kind, o.lane, o.z, this.player.z);
      if (Math.abs(gpu.x - x) <= 1.45) this.destroyObstacle(o, x);
    }
    if (gpu.remaining <= 0) this.gpuThrow = null;
  }

  private stepCollisions(prevZ: number): void {
    const p = this.player;
    const halfW = CONFIG.player.width / 2;
    const halfD = CONFIG.player.depth / 2;

    for (const o of this.track.obstacles) {
      if (o.destroyed || o.consumed) continue;
      const spec = OBSTACLES[o.kind];
      if (o.kind === 'forklift' && !o.beeped && p.z >= o.z && p.z - o.z < 24) {
        o.beeped = true;
        this.events.push({ t: 'forklift-beep' });
      }
      const x = obstacleX(o.kind, o.lane, o.z, p.z);
      const oNear = o.z + spec.length / 2;
      const oFar = o.z - spec.length / 2;
      // έλεγχος διαδρομής ανάμεσα στα δύο βήματα, ώστε να μη χάνεται λεπτό εμπόδιο
      const enter = prevZ + halfD, exit = p.z - halfD;
      if (enter < oFar || exit > oNear) continue;
      if (Math.abs(x - p.x) > halfW + 1.05) continue;

      const bottom = p.y;
      const top = p.y + p.height;

      // πέρασμα από κάτω ή από πάνω
      if (spec.gapBottom !== undefined) {
        if (top <= spec.gapBottom + 0.06) continue;            // γλίστρημα
      } else if (bottom >= spec.height - 0.10) {
        continue;                                              // άλμα από πάνω
      }

      // ενεργό OVERCLOCK
      if (this.ocActive) {
        this.immune.add(o.id);
        if (spec.destructible) {
          this.destroyObstacle(o, x);
        }
        continue;
      }
      // η προστασία έληξε ενώ ήμασταν ήδη μέσα στο ίδιο αντικείμενο
      if (this.immune.has(o.id)) continue;
      if (this.invuln > 0) continue;

      o.consumed = true;
      this.registerHit(o.kind, o.lane);
      return;
    }

    // καθαρισμός ανοσίας για όσα έμειναν πίσω
    if (this.immune.size) {
      for (const o of this.track.obstacles) {
        if (this.immune.has(o.id) && o.z > p.z + 6) this.immune.delete(o.id);
      }
    }
  }

  private registerHit(cause: string, lane: Lane): void {
    this.invuln = CONFIG.chase.invuln;
    this.events.push({ t: 'hit', cause, lane });
    if (this.chase === 'near' && this.hitWindow > 0) {
      this.chase = 'caught';
      this.endRun(cause, lane);
      return;
    }
    if (this.chaseRetreatAt !== null) {
      this.chaseRetreatAt = null;
      this.chaseStartedAt = this.time;
    }
    this.chase = 'near';
    this.hitWindow = CONFIG.chase.hitWindow;
    this.events.push({ t: 'wife-near' });
  }

  get chasersVisible(): boolean {
    return this.chaseRetreatAt === null || this.chaseGap < CONFIG.chase.farGap - 2;
  }

  get reinforcementCount(): number {
    if (!this.chasersVisible) return 0;
    const elapsed = (this.chaseRetreatAt ?? this.time) - this.chaseStartedAt;
    return CONFIG.chase.reinforcementTimes.filter(time => elapsed >= time).length;
  }

  private stepChase(dt: number): void {
    if (this.chase === 'near') {
      this.hitWindow -= dt;
      this.chaseGap += (CONFIG.chase.nearGap - this.chaseGap) * Math.min(1, dt * CONFIG.chase.approachRate);
      if (this.hitWindow <= 0) {
        this.chase = 'far';
        this.chaseRetreatAt = this.time;
        this.events.push({ t: 'wife-far' });
      }
    } else if (this.chaseRetreatAt !== null) {
      this.chaseGap += (CONFIG.chase.farGap - this.chaseGap) * Math.min(1, dt * 3);
    } else if (this.chase === 'far') {
      const times = CONFIG.chase.reinforcementTimes;
      const elapsed = this.time - this.chaseStartedAt;
      const early = Math.min(1, elapsed / times[0]);
      const late = Math.min(1, Math.max(0, (elapsed - times[0]) / (times[3] - times[0])));
      const joiningGap = 5.4;
      const target = CONFIG.chase.farGap - (CONFIG.chase.farGap - joiningGap) * early
        - (joiningGap - CONFIG.chase.pressureGap) * late;
      this.chaseGap += (target - this.chaseGap) * Math.min(1, dt * 2.2);
    } else {
      this.chaseGap += (1.6 - this.chaseGap) * Math.min(1, dt * 6);
    }
  }

  private endRun(cause: string, lane: Lane): void {
    this.cause = cause;
    this.causeLane = lane;
    this.phase = 'over';
    this.events.push({ t: 'over', cause });
  }

  /** Κείμενο αιτίας για την οθόνη αποτελεσμάτων. */
  causeText(): string {
    const where = LANE_NAMES[this.causeLane];
    switch (this.cause) {
      case 'grapple': return `Σε πρόλαβε η αρπάγη στη ${where}`;
      case 'slipper': return `Σε βρήκε η παντόφλα στη ${where}`;
      case 'forklift': return `Σε πρόλαβε το κλαρκ στη ${where}`;
      case 'rack':    return `Καρφώθηκες σε rack στη ${where}`;
      case 'cart':    return `Σκόνταψες σε πεσμένο server στη ${where}`;
      case 'crate':   return `Βρήκες κιβώτιο στη ${where}`;
      case 'arm':     return `Σε χτύπησε ο βραχίονας στη ${where}`;
      default:        return 'Σε πρόλαβαν';
    }
  }

  /** Ατάκα τέλους: αλλάζει αν η αρπάγη είχε αστοχήσει νωρίτερα. */
  endingLine(): string {
    if (this.cause === 'grapple' && this.linMissedOnce) {
      return 'Η Lin ανοίγει τη βαλίτσα, βλέπει την καρέκλα γραφείου και τη διπλώνει βιαστικά.';
    }
    if (this.cause === 'grapple') {
      return 'Η Lin κοιτά τη βαλίτσα της. Χωράει ακριβώς μία κάρτα.';
    }
    return 'Μια κάρτα γραφικών ήταν; Και γιατί έτρεχες;';
  }

  drain(): SimEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }
}

export { GRAV, JUMP_V };
