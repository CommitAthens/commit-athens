/**
 * A faithful port of the parts of Python's `difflib` the gift matcher uses:
 * `SequenceMatcher` (ratio, quick_ratio, real_quick_ratio) and `get_close_matches`.
 * Ported line for line from CPython 3.12 so scores and tie-breaks match the
 * Python reference exactly (checked by parity.json in the tests).
 *
 * Strings are compared by UTF-16 code unit. The matcher only ever passes
 * normalized ASCII, where that is identical to Python's code point indexing.
 */

type Match = [a: number, b: number, size: number];

export class SequenceMatcher {
  private a = "";
  private b = "";
  private b2j = new Map<string, number[]>();
  private fullbcount: Map<string, number> | null = null;
  private matchingBlocks: Match[] | null = null;

  constructor(a = "", b = "") {
    this.setSeqs(a, b);
  }

  setSeqs(a: string, b: string) {
    this.setSeq1(a);
    this.setSeq2(b);
  }

  setSeq1(a: string) {
    this.a = a;
    this.matchingBlocks = null;
  }

  setSeq2(b: string) {
    this.b = b;
    this.matchingBlocks = null;
    this.fullbcount = null;
    this.chainB();
  }

  /** No junk function; autojunk drops "popular" elements only when len(b) >= 200. */
  private chainB() {
    const b2j = new Map<string, number[]>();
    for (let i = 0; i < this.b.length; i++) {
      const elt = this.b[i];
      const indices = b2j.get(elt);
      if (indices) indices.push(i);
      else b2j.set(elt, [i]);
    }
    const n = this.b.length;
    if (n >= 200) {
      const ntest = Math.floor(n / 100) + 1;
      for (const [elt, idxs] of [...b2j]) if (idxs.length > ntest) b2j.delete(elt);
    }
    this.b2j = b2j;
  }

  findLongestMatch(alo: number, ahi: number, blo: number, bhi: number): Match {
    const { a, b, b2j } = this;
    let besti = alo;
    let bestj = blo;
    let bestsize = 0;
    let j2len = new Map<number, number>();
    for (let i = alo; i < ahi; i++) {
      const newj2len = new Map<number, number>();
      for (const j of b2j.get(a[i]) ?? []) {
        if (j < blo) continue;
        if (j >= bhi) break;
        const k = (j2len.get(j - 1) ?? 0) + 1;
        newj2len.set(j, k);
        if (k > bestsize) {
          besti = i - k + 1;
          bestj = j - k + 1;
          bestsize = k;
        }
      }
      j2len = newj2len;
    }
    // Extend over "popular" elements (bjunk is always empty here).
    while (besti > alo && bestj > blo && a[besti - 1] === b[bestj - 1]) {
      besti--;
      bestj--;
      bestsize++;
    }
    while (besti + bestsize < ahi && bestj + bestsize < bhi && a[besti + bestsize] === b[bestj + bestsize]) {
      bestsize++;
    }
    return [besti, bestj, bestsize];
  }

  getMatchingBlocks(): Match[] {
    if (this.matchingBlocks) return this.matchingBlocks;
    const la = this.a.length;
    const lb = this.b.length;
    const queue: [number, number, number, number][] = [[0, la, 0, lb]];
    const blocks: Match[] = [];
    while (queue.length) {
      const [alo, ahi, blo, bhi] = queue.pop()!;
      const x = this.findLongestMatch(alo, ahi, blo, bhi);
      const [i, j, k] = x;
      if (k) {
        blocks.push(x);
        if (alo < i && blo < j) queue.push([alo, i, blo, j]);
        if (i + k < ahi && j + k < bhi) queue.push([i + k, ahi, j + k, bhi]);
      }
    }
    blocks.sort((x, y) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2]);
    // Collapse adjacent blocks, then add the sentinel, as Python does.
    const collapsed: Match[] = [];
    let [i1, j1, k1] = [0, 0, 0];
    for (const [i2, j2, k2] of blocks) {
      if (i1 + k1 === i2 && j1 + k1 === j2) {
        k1 += k2;
      } else {
        if (k1) collapsed.push([i1, j1, k1]);
        [i1, j1, k1] = [i2, j2, k2];
      }
    }
    if (k1) collapsed.push([i1, j1, k1]);
    collapsed.push([la, lb, 0]);
    this.matchingBlocks = collapsed;
    return collapsed;
  }

  ratio(): number {
    const matches = this.getMatchingBlocks().reduce((sum, m) => sum + m[2], 0);
    return calculateRatio(matches, this.a.length + this.b.length);
  }

  quickRatio(): number {
    if (!this.fullbcount) {
      this.fullbcount = new Map();
      for (const elt of this.b) this.fullbcount.set(elt, (this.fullbcount.get(elt) ?? 0) + 1);
    }
    const avail = new Map<string, number>();
    let matches = 0;
    for (const elt of this.a) {
      const numb = avail.has(elt) ? avail.get(elt)! : (this.fullbcount.get(elt) ?? 0);
      avail.set(elt, numb - 1);
      if (numb > 0) matches++;
    }
    return calculateRatio(matches, this.a.length + this.b.length);
  }

  realQuickRatio(): number {
    const la = this.a.length;
    const lb = this.b.length;
    return calculateRatio(Math.min(la, lb), la + lb);
  }
}

function calculateRatio(matches: number, length: number): number {
  return length ? (2.0 * matches) / length : 1.0;
}

/**
 * `difflib.get_close_matches`, returning the scores too (Python drops them).
 * Best first; equal scores are ordered by the larger string, like `heapq.nlargest`.
 */
export function getCloseMatches(
  word: string,
  possibilities: Iterable<string>,
  n = 3,
  cutoff = 0.6,
): { key: string; score: number }[] {
  if (n <= 0) throw new RangeError(`n must be > 0: ${n}`);
  if (cutoff < 0 || cutoff > 1) throw new RangeError(`cutoff must be in [0.0, 1.0]: ${cutoff}`);
  const result: { key: string; score: number }[] = [];
  const s = new SequenceMatcher();
  s.setSeq2(word);
  for (const x of possibilities) {
    s.setSeq1(x);
    if (s.realQuickRatio() >= cutoff && s.quickRatio() >= cutoff && s.ratio() >= cutoff) {
      result.push({ key: x, score: s.ratio() });
    }
  }
  result.sort((p, q) => q.score - p.score || (q.key > p.key ? 1 : q.key < p.key ? -1 : 0));
  return result.slice(0, n);
}
