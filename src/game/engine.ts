/** Bitmasks: bit 0 = digit 1 … bit 8 = digit 9. */
const FULL = 0x1ff;

export type Difficulty = "easy" | "medium" | "hard";

const CLUE_TARGET: Record<Difficulty, number> = {
  easy: 42,
  medium: 33,
  hard: 27,
};

export type Rng = () => number;

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function popcount(n: number): number {
  let c = 0;
  while (n) {
    n &= n - 1;
    c++;
  }
  return c;
}

function shuffle<T>(items: T[], rng: Rng): void {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = items[i]!;
    items[i] = items[j]!;
    items[j] = tmp;
  }
}

function boxOf(i: number): number {
  const r = (i / 9) | 0;
  const c = i % 9;
  return ((r / 3) | 0) * 3 + ((c / 3) | 0);
}

/** How many solutions, stopping once `limit` is reached. 0 means the grid is illegal. */
export function countSolutions(grid: readonly number[], limit = 2): number {
  const rows = new Uint16Array(9);
  const cols = new Uint16Array(9);
  const boxes = new Uint16Array(9);
  const empty: number[] = [];

  for (let i = 0; i < 81; i++) {
    const v = grid[i] ?? 0;
    const r = (i / 9) | 0;
    const c = i % 9;
    const b = boxOf(i);
    if (v) {
      const bit = 1 << (v - 1);
      if (rows[r]! & bit || cols[c]! & bit || boxes[b]! & bit) return 0;
      rows[r] = (rows[r]! | bit) as unknown as number;
      cols[c] = (cols[c]! | bit) as unknown as number;
      boxes[b] = (boxes[b]! | bit) as unknown as number;
    } else {
      empty.push(i);
    }
  }

  let count = 0;

  const dfs = (k: number): boolean => {
    if (k === empty.length) {
      count++;
      return count >= limit;
    }

    let best = k;
    let bestMask = 0;
    let bestCount = 10;
    for (let n = k; n < empty.length; n++) {
      const i = empty[n]!;
      const r = (i / 9) | 0;
      const c = i % 9;
      const b = boxOf(i);
      const mask = FULL & ~(rows[r]! | cols[c]! | boxes[b]!);
      const cnt = popcount(mask);
      if (cnt < bestCount) {
        bestCount = cnt;
        best = n;
        bestMask = mask;
        if (cnt <= 1) break;
      }
    }
    if (bestCount === 0) return false;

    const swap = empty[k]!;
    empty[k] = empty[best]!;
    empty[best] = swap;

    const i = empty[k]!;
    const r = (i / 9) | 0;
    const c = i % 9;
    const b = boxOf(i);
    let mask = bestMask;
    while (mask) {
      const bit = mask & -mask;
      mask ^= bit;
      rows[r] = (rows[r]! | bit) as unknown as number;
      cols[c] = (cols[c]! | bit) as unknown as number;
      boxes[b] = (boxes[b]! | bit) as unknown as number;
      if (dfs(k + 1)) return true;
      rows[r] = (rows[r]! ^ bit) as unknown as number;
      cols[c] = (cols[c]! ^ bit) as unknown as number;
      boxes[b] = (boxes[b]! ^ bit) as unknown as number;
    }
    return false;
  };

  dfs(0);
  return count;
}

function maskDigits(mask: number, rng: Rng): number[] {
  const digits: number[] = [];
  let m = mask;
  while (m) {
    const bit = m & -m;
    m ^= bit;
    let d = 1;
    let b = bit;
    while (b > 1) {
      b >>= 1;
      d++;
    }
    digits.push(d);
  }
  shuffle(digits, rng);
  return digits;
}

export function generateSolved(rng: Rng = Math.random): number[] {
  const values = new Array<number>(81).fill(0);
  const rows = new Uint16Array(9);
  const cols = new Uint16Array(9);
  const boxes = new Uint16Array(9);

  const search = (filled: number): boolean => {
    if (filled === 81) return true;
    let bestI = -1;
    let bestMask = 0;
    let bestCount = 10;
    for (let i = 0; i < 81; i++) {
      if (values[i]) continue;
      const r = (i / 9) | 0;
      const c = i % 9;
      const b = boxOf(i);
      const mask = FULL & ~(rows[r]! | cols[c]! | boxes[b]!);
      const cnt = popcount(mask);
      if (cnt < bestCount) {
        bestCount = cnt;
        bestMask = mask;
        bestI = i;
        if (cnt <= 1) break;
      }
    }
    if (bestI < 0 || bestCount === 0) return false;
    const i = bestI;
    const r = (i / 9) | 0;
    const c = i % 9;
    const b = boxOf(i);
    for (const d of maskDigits(bestMask, rng)) {
      const bit = 1 << (d - 1);
      values[i] = d;
      rows[r] = (rows[r]! | bit) as unknown as number;
      cols[c] = (cols[c]! | bit) as unknown as number;
      boxes[b] = (boxes[b]! | bit) as unknown as number;
      if (search(filled + 1)) return true;
      rows[r] = (rows[r]! ^ bit) as unknown as number;
      cols[c] = (cols[c]! ^ bit) as unknown as number;
      boxes[b] = (boxes[b]! ^ bit) as unknown as number;
      values[i] = 0;
    }
    return false;
  };

  if (!search(0)) throw new Error("Could not generate a solved grid.");
  return values;
}

function tryRemove(grid: number[], indices: number[], deadline: number): boolean {
  if (Date.now() > deadline) return false;
  const backup = indices.map((i) => grid[i]!);
  if (backup.some((v) => v === 0)) return false;
  for (const i of indices) grid[i] = 0;
  if (countSolutions(grid, 2) === 1) return true;
  indices.forEach((i, k) => {
    grid[i] = backup[k]!;
  });
  return false;
}

export function generatePuzzle(
  difficulty: Difficulty,
  rng: Rng = Math.random,
  deadline = Date.now() + (difficulty === "hard" ? 1100 : 700),
): { puzzle: number[]; solution: number[] } {
  const solution = generateSolved(rng);
  const puzzle = solution.slice();
  const target = CLUE_TARGET[difficulty];

  const pairs: number[][] = [];
  for (let i = 0; i < 40; i++) pairs.push([i, 80 - i]);
  pairs.push([40]);
  shuffle(pairs, rng);

  let clues = 81;
  for (const pair of pairs) {
    if (clues - pair.length < target) continue;
    if (tryRemove(puzzle, pair, deadline)) clues -= pair.length;
    if (clues <= target) break;
  }

  if (clues > target) {
    const rest: number[] = [];
    for (let i = 0; i < 81; i++) if (puzzle[i]) rest.push(i);
    shuffle(rest, rng);
    for (const i of rest) {
      if (clues <= target || Date.now() > deadline) break;
      if (tryRemove(puzzle, [i], deadline)) clues--;
    }
  }

  return { puzzle, solution };
}

export function conflictMask(values: readonly number[]): boolean[] {
  const bad = new Array<boolean>(81).fill(false);
  const mark = (indices: number[]) => {
    const buckets = new Map<number, number[]>();
    for (const i of indices) {
      const v = values[i] ?? 0;
      if (!v) continue;
      const list = buckets.get(v);
      if (list) list.push(i);
      else buckets.set(v, [i]);
    }
    for (const list of buckets.values()) {
      if (list.length > 1) for (const i of list) bad[i] = true;
    }
  };

  for (let r = 0; r < 9; r++) {
    const row: number[] = [];
    for (let c = 0; c < 9; c++) row.push(r * 9 + c);
    mark(row);
  }
  for (let c = 0; c < 9; c++) {
    const col: number[] = [];
    for (let r = 0; r < 9; r++) col.push(r * 9 + c);
    mark(col);
  }
  for (let br = 0; br < 3; br++) {
    for (let bc = 0; bc < 3; bc++) {
      const box: number[] = [];
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) box.push((br * 3 + r) * 9 + (bc * 3 + c));
      }
      mark(box);
    }
  }
  return bad;
}

export function peerMask(index: number): boolean[] {
  const marks = new Array<boolean>(81).fill(false);
  const r = (index / 9) | 0;
  const c = index % 9;
  const br = ((r / 3) | 0) * 3;
  const bc = ((c / 3) | 0) * 3;
  for (let k = 0; k < 9; k++) {
    marks[r * 9 + k] = true;
    marks[k * 9 + c] = true;
  }
  for (let rr = 0; rr < 3; rr++) {
    for (let cc = 0; cc < 3; cc++) marks[(br + rr) * 9 + (bc + cc)] = true;
  }
  return marks;
}

export function isComplete(values: readonly number[], solution: readonly number[]): boolean {
  for (let i = 0; i < 81; i++) if (values[i] !== solution[i]) return false;
  return true;
}

export function clueCount(puzzle: readonly number[]): number {
  let n = 0;
  for (const v of puzzle) if (v) n++;
  return n;
}
