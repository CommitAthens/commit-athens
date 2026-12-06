/**
 * GPU RUN · Midnight Delivery
 * Κεντρικές παράμετροι. Μονάδες: 1 μονάδα = 1 μέτρο, χρόνος σε δευτερόλεπτα
 * προσομοίωσης. Ο παίκτης τρέχει προς το -Z.
 */
export const CONFIG = {
  sim: {
    step: 1 / 120,          // σταθερό βήμα προσομοίωσης
    maxCatchUp: 0.25        // ανώτατο διάστημα που καλύπτουμε σε ένα καρέ
  },
  lanes: {
    width: 3.2,
    x: [-3.2, 0, 3.2] as const,
    changeTime: 0.15        // 150 ms ανά λωρίδα
  },
  player: {
    speed: 20,              // αρχική ταχύτητα
    maxSpeed: 34,
    accel: 0.42,            // μονάδες/δευτ² — ομαλή κλιμάκωση
    jumpTime: 0.70,         // συνολικός χρόνος στον αέρα
    jumpHeight: 1.78,       // καθαρή κορυφή, πάνω από καρότσι 1.0
    slideTime: 0.65,
    standHeight: 1.72,
    slideHeight: 0.82,
    width: 0.78,
    depth: 0.62,
    jumpBuffer: 0.13,       // πάτημα λίγο πριν την προσγείωση
    coyote: 0.08
  },
  chase: {
    hitWindow: 8.0,         // δεύτερο χτύπημα μέσα σε αυτό = σύλληψη
    invuln: 0.9,            // προστασία μετά από χτύπημα
    farGap: 14,
    nearGap: 2.4,
    approachRate: 7,
    reinforcementTimes: [10, 25, 40, 55] as const,
    reinforcementSpacing: 0.96,
    pressureGap: 3.1
  },
  lin: {
    firstAttackAt: 24,      // δευτερόλεπτα παιχνιδιού
    repeatEvery: [16, 26] as const,
    telegraph: 1.25,        // ακίνητο σημάδι πριν πέσει η αρπάγη
    strikeTime: 0.38,
    recover: 1.1,
    reserveAhead: 46        // πόσο μπροστά δεσμεύεται η λωρίδα
  },
  chips: {
    perCharge: 10,
    score: 10
  },
  overclock: {
    duration: 5.0,
    throwSpeed: 76,
    throwRange: 42
  },
  zones: {
    length: 780,            // μήκος κάθε περιοχής σε μέτρα
    names: ['Εργοστάσιο', 'Data Center', 'Μητρική'] as const
  },
  track: {
    aheadMeters: 260,       // πόσο μπροστά γεννιέται ο κόσμος
    behindMeters: 40,
    rowGap: [16, 26] as const
  },
  scoring: {
    perMeter: 1
  }
} as const;

export type Lane = -1 | 0 | 1;
export const LANES: Lane[] = [-1, 0, 1];
export const laneX = (lane: number) => lane * CONFIG.lanes.width;

export type Intent =
  | 'left' | 'right' | 'jump' | 'slide' | 'overclock';

export type ObstacleKind =
  | 'cart'      // χαμηλό καρότσι GPU — άλμα, καταστρέψιμο
  | 'crate'     // κιβώτιο — άλμα, καταστρέψιμο
  | 'rack'      // rack διακομιστών — μόνο αλλαγή λωρίδας, άθραυστο
  | 'slipper' | 'forklift'
  | 'arm';      // βραχίονας ψηλά — γλίστρημα από κάτω

export interface ObstacleSpec {
  height: number;        // ύψος σώματος από το έδαφος
  gapBottom?: number;    // κενό από κάτω (για τον βραχίονα)
  length: number;        // μήκος κατά μήκος του Z
  destructible: boolean;
  /** Τι ενέργεια απαιτεί για να περαστεί στην ίδια λωρίδα. */
  solve: 'jump' | 'slide' | 'none';
}

export const OBSTACLES: Record<ObstacleKind, ObstacleSpec> = {
  // πεσμένο rack διακομιστών: χαμηλό, πηδιέται
  cart:  { height: 1.20, length: 2.5, destructible: true,  solve: 'jump' },
  crate: { height: 1.26, length: 1.6, destructible: true,  solve: 'jump' },
  // όρθιο rack: 2,5 μ, πολύ ψηλό για άλμα (κορυφή άλματος 1,78 μ)
  rack:  { height: 2.50, length: 1.3, destructible: false, solve: 'none' },
  slipper: { height: 0.9, length: 1.8, destructible: true, solve: 'none' },
  forklift: { height: 2.45, length: 2.6, destructible: true, solve: 'none' },
  arm:   { height: 3.00, gapBottom: 1.34, length: 1.4, destructible: false, solve: 'slide' }
};

/** Η κίνηση περιορίζεται στο πλάτος της λωρίδας που δεσμεύει ο generator. */
export function obstacleX(kind: ObstacleKind, lane: Lane, z: number, playerZ: number): number {
  const approach = Math.min(1, Math.max(0, (25 - (playerZ - z)) / 22));
  const sweep = kind === 'slipper' ? 0.8 : kind === 'forklift' ? -0.55 : 0;
  return laneX(lane) + sweep * (2 * approach - 1);
}
