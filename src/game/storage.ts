import type { Difficulty } from "./engine.ts";
import type { GameState } from "./play.ts";
import { DEFAULT_CUSTOM, type SymbolSetId, customIsValid } from "./symbols.ts";

const GAME_KEY = "sudoku.game.v1";
const BEST_KEY = "sudoku.bests.v1";
const MUTE_KEY = "sudoku.mute.v1";
const WINS_KEY = "sudoku.wins.v1";
const SEAL_KEY = "sudoku.win-seals.v1";
const LEGACY_GAME = "glifo.game.v1";
const LEGACY_BEST = "glifo.bests.v1";
const LEGACY_MUTE = "glifo.mute.v1";

function readStored(key: string, legacy?: string): string | null {
  try {
    return localStorage.getItem(key) ?? (legacy ? localStorage.getItem(legacy) : null);
  } catch {
    return null;
  }
}

type SavedGame = Omit<GameState, "runningSince">;

const SETS: readonly SymbolSetId[] = [
  "digits",
  "latin",
  "greek",
  "hebrew",
  "roman",
  "pips",
  "custom",
];

const DIFFS: readonly Difficulty[] = ["easy", "medium", "hard"];

function isNumArray(value: unknown, length: number): value is number[] {
  return (
    Array.isArray(value) &&
    value.length === length &&
    value.every((n) => typeof n === "number" && Number.isInteger(n))
  );
}

export function serialize(state: GameState, now: number): SavedGame {
  const elapsed =
    state.runningSince == null
      ? state.elapsedMs
      : state.elapsedMs + Math.max(0, now - state.runningSince);
  return {
    puzzle: state.puzzle,
    solution: state.solution,
    values: state.values,
    notes: state.notes,
    difficulty: state.difficulty,
    symbolSet: state.symbolSet,
    custom: state.custom,
    selected: state.selected,
    notesMode: state.notesMode,
    revealErrors: state.revealErrors,
    hints: state.hints,
    elapsedMs: elapsed,
    won: state.won,
    history: state.history.slice(-80),
  };
}

export function loadGame(): GameState | null {
  try {
    const raw = readStored(GAME_KEY, LEGACY_GAME);
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<SavedGame>;
    if (!isNumArray(data.puzzle, 81) || !isNumArray(data.solution, 81)) return null;
    if (!isNumArray(data.values, 81) || !isNumArray(data.notes, 81)) return null;
    if (!DIFFS.includes(data.difficulty as Difficulty)) return null;
    const rawSet = data.symbolSet as string | undefined;
    const symbolSet = rawSet === "zodiac" ? "pips" : rawSet;
    if (!SETS.includes(symbolSet as SymbolSetId)) return null;
    if (!Array.isArray(data.custom) || !customIsValid(data.custom.map(String))) return null;
    const inRange = (n: number) => n >= 0 && n <= 9;
    if (!data.puzzle.every(inRange) || !data.solution.every((n) => n >= 1 && n <= 9)) return null;
    if (!data.values.every(inRange)) return null;
    for (let i = 0; i < 81; i++) {
      const given = data.puzzle[i]!;
      if (given !== 0 && (given !== data.solution[i] || data.values[i] !== given)) return null;
    }
    const selected = typeof data.selected === "number" ? data.selected : 0;
    return {
      puzzle: data.puzzle,
      solution: data.solution,
      values: data.values,
      notes: data.notes.map((n) => n & 0x1ff),
      difficulty: data.difficulty as Difficulty,
      symbolSet: symbolSet as SymbolSetId,
      custom: data.custom.map((s) => String(s).trim()),
      selected: selected >= 0 && selected < 81 ? selected : 0,
      notesMode: Boolean(data.notesMode),
      revealErrors: Boolean(data.revealErrors),
      hints: typeof data.hints === "number" && Number.isFinite(data.hints) ? Math.max(0, Math.floor(data.hints)) : 0,
      elapsedMs:
        typeof data.elapsedMs === "number" && Number.isFinite(data.elapsedMs) ? Math.max(0, data.elapsedMs) : 0,
      runningSince: null,
      won: Boolean(data.won),
      history: Array.isArray(data.history)
        ? data.history
            .filter(
              (snap) =>
                snap &&
                isNumArray(snap.values, 81) &&
                isNumArray(snap.notes, 81) &&
                snap.values.every(inRange),
            )
            .slice(-80)
        : [],
    };
  } catch {
    return null;
  }
}

export function saveGame(state: GameState, now: number): void {
  try {
    localStorage.setItem(GAME_KEY, JSON.stringify(serialize(state, now)));
  } catch {
    /* private mode / quota — the puzzle still plays */
  }
}

export type Bests = Partial<Record<Difficulty, number>>;

export function loadBests(): Bests {
  try {
    const raw = readStored(BEST_KEY, LEGACY_BEST);
    if (!raw) return {};
    const data = JSON.parse(raw) as Bests;
    const out: Bests = {};
    for (const diff of DIFFS) {
      const n = data[diff];
      if (typeof n === "number" && n >= 0) out[diff] = n;
    }
    return out;
  } catch {
    return {};
  }
}

/** Returns true when this time is a new record. Idempotent for an equal time. */
export function recordBest(difficulty: Difficulty, ms: number): boolean {
  const all = loadBests();
  const prev = all[difficulty];
  if (prev != null && prev <= ms) return false;
  all[difficulty] = ms;
  try {
    localStorage.setItem(BEST_KEY, JSON.stringify(all));
  } catch {
    return false;
  }
  return true;
}

export type Wins = Partial<Record<Difficulty, number>>;

export function loadWins(): Wins {
  try {
    const raw = localStorage.getItem(WINS_KEY);
    if (!raw) return {};
    const data = JSON.parse(raw) as Wins;
    const out: Wins = {};
    for (const diff of DIFFS) {
      const n = data[diff];
      if (typeof n === "number" && Number.isFinite(n) && n >= 0) out[diff] = Math.floor(n);
    }
    return out;
  } catch {
    return {};
  }
}

function loadSeals(): string[] {
  try {
    const raw = localStorage.getItem(SEAL_KEY);
    const data = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(data) ? data.filter((item) => typeof item === "string").slice(-40) : [];
  } catch {
    return [];
  }
}

/** Counts a finished grid once per seal, so a strict-mode replay does not add a second win. */
export function recordWin(difficulty: Difficulty, seal: string): boolean {
  const seals = loadSeals();
  if (seals.includes(seal)) return false;
  seals.push(seal);
  const wins = loadWins();
  wins[difficulty] = (wins[difficulty] ?? 0) + 1;
  try {
    localStorage.setItem(WINS_KEY, JSON.stringify(wins));
    localStorage.setItem(SEAL_KEY, JSON.stringify(seals.slice(-40)));
  } catch {
    return false;
  }
  return true;
}

export function loadMuted(): boolean {
  try {
    return readStored(MUTE_KEY, LEGACY_MUTE) === "1";
  } catch {
    return false;
  }
}

export function saveMuted(muted: boolean): void {
  try {
    localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
  } catch {
    /* ignore */
  }
}

export function freshCustom(custom: string[] | undefined): string[] {
  if (custom && customIsValid(custom)) return custom.map((s) => s.trim());
  return DEFAULT_CUSTOM.slice();
}
