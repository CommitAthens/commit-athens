/**
 * Γεννήτρια πίστας με seed και έλεγχο δίκαιης διαδρομής.
 *
 * Η λογική: η πίστα παράγεται σε «σειρές». Πριν μπει μια σειρά, ελέγχεται
 * ότι υπάρχει λωρίδα προσβάσιμη από τις λωρίδες της προηγούμενης σειράς,
 * με τον πραγματικό χρόνο που έχει ο παίκτης στη δεδομένη ταχύτητα.
 *
 * Δύο πράγματα που δεν φαίνονται με το μάτι και προκαλούν άδικους θανάτους:
 *  1. μια κενή λωρίδα δεν αρκεί αν χρειάζονται δύο αλλαγές και υπάρχει χρόνος
 *     μόνο για μία·
 *  2. μια λωρίδα που ζήτησε άλμα παραμένει δεσμευμένη όσο ο παίκτης είναι
 *     στον αέρα, οπότε δεν μπορεί να ζητήσει γλίστρημα αμέσως μετά.
 * Και τα δύο ελέγχονται εδώ, πριν γεννηθεί η σειρά.
 */
import { CONFIG, LANES, OBSTACLES, type Lane, type ObstacleKind } from '../core/Config.ts';
import { Rng } from '../core/Rng.ts';

export interface Obstacle {
  id: number;
  kind: ObstacleKind;
  lane: Lane;
  z: number;
  destroyed: boolean;
  beeped?: boolean;
  /** Το ίδιο εμπόδιο δεν χτυπά δύο φορές στην ίδια διέλευση. */
  consumed: boolean;
  zone: number;
}

export interface Chip {
  id: number;
  lane: Lane;
  z: number;
  y: number;
  taken: boolean;
}

export interface Row {
  z: number;
  /** null = ελεύθερη λωρίδα */
  cells: (ObstacleKind | null)[];
  reachable: Lane[];
}

/** Χρόνος αντίδρασης που θεωρούμε δεδομένο για τον παίκτη. */
const REACTION = 0.34;
/** Περιθώριο εκτέλεσης μετά την αντίδραση. */
const EXECUTE = 0.16;

export interface Reservation {
  lane: Lane;
  fromZ: number;   // πιο κοντινό z (μεγαλύτερο)
  toZ: number;     // πιο μακρινό z (μικρότερο)
}

export class Track {
  readonly rng: Rng;
  obstacles: Obstacle[] = [];
  chips: Chip[] = [];
  rows: Row[] = [];
  /** Λωρίδες δεσμευμένες από την Agent Lin, δεν δέχονται εμπόδια. */
  reservations: Reservation[] = [];

  private nextId = 1;
  private nextRowZ = 0;
  private lastReachable: Lane[] = [-1, 0, 1];
  /** Μέχρι ποιο z η λωρίδα είναι ακόμη δεσμευμένη από ενέργεια του παίκτη. */
  private busyUntil: number[] = [0, 0, 0];
  private scriptedDone = false;
  /** Για διαγνωστικά: η σειρά των τμημάτων που επιλέχθηκαν. */
  readonly patternLog: string[] = [];
  rejectedRows = 0;

  constructor(seed: number, private difficultyAt: (z: number) => number,
              private speedAt: (z: number) => number) {
    this.rng = new Rng(seed);
    this.reset();
  }

  reset(): void {
    this.obstacles = [];
    this.chips = [];
    this.rows = [];
    this.reservations = [];
    this.nextId = 1;
    this.nextRowZ = -46;
    this.lastReachable = [-1, 0, 1];
    this.busyUntil = [0, 0, 0];
    this.scriptedDone = false;
    this.patternLog.length = 0;
    this.rejectedRows = 0;
  }

  zoneAt(z: number): number {
    return Math.floor(Math.abs(z) / CONFIG.zones.length) % 3;
  }

  /** Γεννά όσο χρειάζεται ώστε ο κόσμος να φτάνει aheadMeters μπροστά. */
  ensureAhead(playerZ: number): void {
    const horizon = playerZ - CONFIG.track.aheadMeters;
    let guard = 0;
    while (this.nextRowZ > horizon && guard++ < 64) {
      if (!this.scriptedDone) this.scriptedOpening();
      else this.generateRow();
    }
    this.cull(playerZ);
  }

  private cull(playerZ: number): void {
    const back = playerZ + CONFIG.track.behindMeters;
    this.obstacles = this.obstacles.filter(o => o.z < back);
    this.chips = this.chips.filter(c => c.z < back && !c.taken);
    this.rows = this.rows.filter(r => r.z < back);
    this.reservations = this.reservations.filter(r => r.fromZ < back);
  }

  addReservation(r: Reservation): void { this.reservations.push(r); }

  private isReserved(lane: Lane, z: number): boolean {
    return this.reservations.some(r => r.lane === lane && z <= r.fromZ && z >= r.toZ);
  }

  private addObstacle(kind: ObstacleKind, lane: Lane, z: number): Obstacle {
    const o: Obstacle = {
      id: this.nextId++, kind, lane, z,
      destroyed: false, consumed: false, zone: this.zoneAt(z)
    };
    this.obstacles.push(o);
    return o;
  }

  private addChip(lane: Lane, z: number, y = 1.05): void {
    this.chips.push({ id: this.nextId++, lane, z, y, taken: false });
  }

  /* ------------------------------------------------------------------ */
  /* Σκηνοθετημένο άνοιγμα: διδάσκει μία κίνηση κάθε φορά                 */
  /* ------------------------------------------------------------------ */
  private scriptedOpening(): void {
    // 0–4 s: ανοιχτός δρόμος, σειρά chips που στρίβει σε διπλανή λωρίδα
    for (let i = 0; i < 5; i++) this.addChip(0, -52 - i * 5);
    for (let i = 0; i < 5; i++) this.addChip(1, -78 - i * 5);
    this.pushRow(-60, [null, null, null]);

    // 4–10 s: καρότσι στη μεσαία, τόξο chips από πάνω, δεξιά ελεύθερη
    this.addObstacle('cart', 0, -118);
    for (let i = 0; i < 7; i++) {
      const k = i / 6;
      this.addChip(0, -106 - i * 4, 1.05 + Math.sin(k * Math.PI) * 1.5);
    }
    this.addObstacle('rack', -1, -131);           // αριστερά κλειστά, λίγο πιο πίσω
    this.pushRow(-118, ['rack', 'cart', null]);

    this.addObstacle('slipper', -1, -177);
    this.pushRow(-177, ['slipper', null, null]);

    // 10–17 s: βραχίονας ψηλά, chips κοντά στο έδαφος
    this.addObstacle('arm', 0, -222);
    this.addObstacle('arm', 1, -222);
    for (let i = 0; i < 6; i++) this.addChip(0, -214 - i * 4, 0.62);
    this.pushRow(-222, [null, 'arm', 'arm']);

    this.addObstacle('forklift', 1, -300);
    this.pushRow(-300, [null, null, 'forklift']);

    // 17–24 s: γεμάτη σειρά chips για τα δέκα, μετά καταστρέψιμο κιβώτιο
    for (let i = 0; i < 6; i++) this.addChip(-1, -356 - i * 4.5);
    this.addObstacle('crate', -1, -412);
    this.addObstacle('rack', 1, -412);
    this.pushRow(-356, [null, null, null]);
    this.pushRow(-412, ['crate', null, 'rack']);

    // ήρεμο πέρασμα πριν την πρώτη επίθεση της Lin
    for (let i = 0; i < 5; i++) this.addChip(0, -500 - i * 5);
    this.pushRow(-500, [null, null, null]);

    this.nextRowZ = -560;
    this.scriptedDone = true;
    this.patternLog.push('opening');
  }

  private pushRow(z: number, cells: (ObstacleKind | null)[]): void {
    this.rows.push({ z, cells, reachable: [...this.lastReachable] });
    this.markBusy(cells, z, this.speedAt(z));
  }

  /** Μετά από άλμα ή γλίστρημα η λωρίδα μένει δεσμευμένη για την ίδια ενέργεια. */
  private markBusy(cells: (ObstacleKind | null)[], z: number, speed: number): void {
    for (let i = 0; i < 3; i++) {
      const kind = cells[i];
      if (!kind) continue;
      const spec = OBSTACLES[kind];
      if (spec.solve === 'jump') {
        this.busyUntil[i] = z - speed * (CONFIG.player.jumpTime * 0.75 + 0.12);
      } else if (spec.solve === 'slide') {
        this.busyUntil[i] = z - speed * (CONFIG.player.slideTime * 0.55 + 0.12);
      }
    }
  }

  private isBusy(laneIdx: number, z: number): boolean {
    return z > this.busyUntil[laneIdx];
  }

  /* ------------------------------------------------------------------ */
  /* Διαδικαστικές σειρές με έλεγχο βατότητας                            */
  /* ------------------------------------------------------------------ */
  private generateRow(): void {
    const z = this.nextRowZ;
    const diff = this.difficultyAt(z);
    const speed = this.speedAt(z);
    const prevZ = this.rows.length ? this.rows[this.rows.length - 1].z : z + 30;
    const dt = Math.abs(prevZ - z) / speed;

    let cells: (ObstacleKind | null)[] | null = null;
    for (let attempt = 0; attempt < 8 && !cells; attempt++) {
      const candidate = this.rollPattern(diff, z, dt);
      if (this.validate(candidate, dt, z)) cells = candidate;
      else this.rejectedRows++;
    }
    // Εναλλακτικό ήρεμο τμήμα όταν κάθε συνδυασμός απορρίπτεται
    if (!cells) { cells = [null, null, null]; this.patternLog.push('calm'); }

    const reach = this.reachableAfter(cells, dt, z);
    for (let i = 0; i < 3; i++) {
      const kind = cells[i];
      if (kind) this.addObstacle(kind, LANES[i], z);
    }
    this.rows.push({ z, cells, reachable: reach });
    this.lastReachable = reach;
    this.markBusy(cells, z, speed);

    this.placeChips(cells, z, reach);

    // το κενό μέχρι την επόμενη σειρά κλιμακώνεται με την ταχύτητα, ώστε ο
    // χρόνος ανάγνωσης να μένει σταθερός αντί να συρρικνώνεται
    const base = this.rng.range(CONFIG.track.rowGap[0], CONFIG.track.rowGap[1]);
    const minGap = speed * (REACTION + EXECUTE + 0.30);
    const gap = Math.max(minGap, base * (1 - diff * 0.18));
    this.nextRowZ = z - gap;
  }

  private rollPattern(diff: number, z: number, dt: number): (ObstacleKind | null)[] {
    const cells: (ObstacleKind | null)[] = [null, null, null];
    const zone = this.zoneAt(z);
    // πλήθος κατειλημμένων λωρίδων: ποτέ και οι τρεις
    const occupied = this.rng.chance(0.28 + diff * 0.34) ? 2 : 1;
    const order = this.rng.shuffle([0, 1, 2]);

    // παλέτα ανά περιοχή: αλλάζει το ύφος χωρίς να αλλάζει ο κανόνας
    const palette: ObstacleKind[] =
      zone === 0 ? ['cart', 'slipper', 'crate', 'arm', 'rack', 'forklift']
      : zone === 1 ? ['rack', 'forklift', 'arm', 'crate', 'cart', 'slipper']
      : ['crate', 'arm', 'slipper', 'rack', 'forklift'];

    let placed = 0;
    for (const idx of order) {
      if (placed >= occupied) break;
      const lane = LANES[idx];
      if (this.isReserved(lane, z)) continue;
      let kind = this.rng.pick(palette);
      // σε λωρίδα που είναι ακόμη δεσμευμένη από προηγούμενη ενέργεια
      // επιτρέπεται μόνο εμπόδιο που λύνεται με αλλαγή λωρίδας
      if (this.isBusy(idx, z) && OBSTACLES[kind].solve !== 'none') {
        if (this.rng.chance(0.5)) continue;
        kind = 'rack';
      }
      // αν δεν υπάρχει χρόνος για ενέργεια, μόνο εμπόδια αλλαγής λωρίδας
      if (dt < REACTION + EXECUTE && OBSTACLES[kind].solve !== 'none') continue;
      cells[idx] = kind;
      placed++;
    }
    this.patternLog.push(`z${Math.round(z)}:${cells.map(c => c ?? '-').join('|')}`);
    return cells;
  }

  /**
   * Είναι η λωρίδα περατή, δεδομένων του χρόνου και του πόσες αλλαγές
   * λωρίδας χρειάστηκαν για να φτάσουμε εκεί;
   */
  private passable(kind: ObstacleKind | null, dt: number, laneIdx: number,
                   z: number, laneMoves: number): boolean {
    if (!kind) return true;
    const spec = OBSTACLES[kind];
    if (spec.solve === 'none') return false;
    // η λωρίδα μπορεί να είναι ακόμη δεσμευμένη από προηγούμενο άλμα
    if (this.isBusy(laneIdx, z)) return false;
    // χρόνος: αντίδραση + οι αλλαγές λωρίδας + η εκτέλεση της κίνησης
    const needed = REACTION + laneMoves * CONFIG.lanes.changeTime + EXECUTE;
    return dt >= needed;
  }

  private maxMoves(dt: number): number {
    return Math.floor(Math.max(0, dt - REACTION) / CONFIG.lanes.changeTime);
  }

  /** Οι λωρίδες που μπορεί να φτάσει ο παίκτης ξεκινώντας από τη `from`. */
  private exitsFrom(from: Lane, cells: (ObstacleKind | null)[], dt: number, z: number): Lane[] {
    const moves = this.maxMoves(dt);
    const out: Lane[] = [];
    for (let i = 0; i < 3; i++) {
      const lane = LANES[i];
      const d = Math.abs(from - lane);
      if (d > moves) continue;
      if (!this.passable(cells[i], dt, i, z, d)) continue;
      if (this.isReserved(lane, z)) continue;
      out.push(lane);
    }
    return out;
  }

  private reachableAfter(cells: (ObstacleKind | null)[], dt: number, z: number): Lane[] {
    const set = new Set<Lane>();
    for (const from of this.lastReachable) {
      for (const l of this.exitsFrom(from, cells, dt, z)) set.add(l);
    }
    return [...set];
  }

  private validate(cells: (ObstacleKind | null)[], dt: number, z: number): boolean {
    // καμία σειρά δεν κλείνει και τις τρεις λωρίδες
    if (cells.every(c => c !== null && OBSTACLES[c].solve === 'none')) return false;

    // Το κρίσιμο σημείο: ο παίκτης βρίσκεται σε ΜΙΑ από τις προσβάσιμες
    // λωρίδες και δεν ξέρουμε ποια. Άρα κάθε μία από αυτές πρέπει να έχει
    // δική της διέξοδο. Μια διέξοδος που υπάρχει μόνο για κάποιες από τις
    // πιθανές θέσεις είναι άδικος θάνατος για τις υπόλοιπες.
    for (const from of this.lastReachable) {
      const exits = this.exitsFrom(from, cells, dt, z);
      if (exits.length === 0) return false;
      // όταν ο χρόνος είναι πιεστικός, η διέξοδος πρέπει να είναι καθαρή
      // λωρίδα και όχι ακριβής χρονισμός άλματος
      if (dt < REACTION + EXECUTE + 0.25) {
        if (!exits.some(l => cells[LANES.indexOf(l)] === null)) return false;
      }
    }
    return true;
  }

  private placeChips(cells: (ObstacleKind | null)[], z: number, reach: Lane[]): void {
    if (reach.length === 0 || !this.rng.chance(0.82)) return;
    const lane = this.rng.pick(reach);
    const idx = LANES.indexOf(lane);
    const over = cells[idx];
    if (over && OBSTACLES[over].solve === 'jump') {
      // τόξο πάνω από το εμπόδιο: δείχνει ότι πηδιέται
      for (let i = 0; i < 7; i++) {
        const k = i / 6;
        this.addChip(lane, z + 10 - i * 4, 1.05 + Math.sin(k * Math.PI) * 1.45);
      }
    } else if (over && OBSTACLES[over].solve === 'slide') {
      for (let i = 0; i < 5; i++) this.addChip(lane, z + 8 - i * 4, 0.6);
    } else {
      const style = this.rng.int(0, 2);
      if (style === 0) {
        for (let i = 0; i < 6; i++) this.addChip(lane, z + 6 - i * 4.2);
      } else if (style === 1) {
        // διαγώνιο: οδηγεί σε διπλανή λωρίδα
        const dir = lane === 1 ? -1 : 1;
        for (let i = 0; i < 6; i++) {
          const l = Math.max(-1, Math.min(1, lane + (i > 2 ? dir : 0))) as Lane;
          this.addChip(l, z + 6 - i * 4.2);
        }
      } else {
        for (let i = 0; i < 5; i++) {
          const k = i / 4;
          this.addChip(lane, z + 5 - i * 4.4, 1.05 + Math.sin(k * Math.PI) * 1.1);
        }
      }
    }
  }
}
