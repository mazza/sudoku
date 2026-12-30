import {
  type Difficulty,
  generatePuzzle,
  isComplete,
  mulberry32,
  peerMask,
  type Rng,
} from "./engine.ts";
import { DEFAULT_CUSTOM, type SymbolSetId } from "./symbols.ts";

export type Snapshot = { values: number[]; notes: number[] };

export type GameState = {
  puzzle: number[];
  solution: number[];
  values: number[];
  notes: number[];
  difficulty: Difficulty;
  symbolSet: SymbolSetId;
  custom: string[];
  selected: number;
  notesMode: boolean;
  revealErrors: boolean;
  hints: number;
  elapsedMs: number;
  runningSince: number | null;
  won: boolean;
  history: Snapshot[];
};

const HISTORY_CAP = 80;

export function freezeElapsed(state: GameState, now: number): number {
  if (state.runningSince == null) return state.elapsedMs;
  return state.elapsedMs + Math.max(0, now - state.runningSince);
}

export function createGame(
  difficulty: Difficulty,
  symbolSet: SymbolSetId,
  custom: string[],
  now: number,
  rng: Rng = Math.random,
  deadline?: number,
): GameState {
  const { puzzle, solution } = generatePuzzle(difficulty, rng, deadline);
  const values = puzzle.slice();
  const notes = new Array<number>(81).fill(0);
  const selected = Math.max(0, values.findIndex((v) => v === 0));
  return {
    puzzle,
    solution,
    values,
    notes,
    difficulty,
    symbolSet,
    custom,
    selected,
    notesMode: false,
    revealErrors: false,
    hints: 0,
    elapsedMs: 0,
    runningSince: now,
    won: false,
    history: [],
  };
}

function remember(prev: GameState, next: GameState): GameState {
  const history = prev.history.concat({ values: prev.values.slice(), notes: prev.notes.slice() });
  if (history.length > HISTORY_CAP) history.splice(0, history.length - HISTORY_CAP);
  return { ...next, history };
}

function clearPeerNote(notes: number[], index: number, bit: number): void {
  const peers = peerMask(index);
  for (let i = 0; i < 81; i++) {
    if (i !== index && peers[i]) notes[i] = (notes[i] ?? 0) & ~bit;
  }
}

function finishIfSolved(state: GameState, now: number): GameState {
  if (!isComplete(state.values, state.solution)) return state;
  return {
    ...state,
    won: true,
    notesMode: false,
    elapsedMs: freezeElapsed(state, now),
    runningSince: null,
  };
}

export function selectCell(state: GameState, index: number): GameState {
  if (index < 0 || index > 80 || index === state.selected) return state;
  return { ...state, selected: index };
}

export function moveSelection(state: GameState, dr: number, dc: number): GameState {
  const r = (state.selected / 9) | 0;
  const c = state.selected % 9;
  const nr = (r + dr + 9) % 9;
  const nc = (c + dc + 9) % 9;
  return { ...state, selected: nr * 9 + nc };
}

export function applySymbol(state: GameState, symbolIndex: number, now: number): GameState {
  if (state.won || symbolIndex < 0 || symbolIndex > 8) return state;
  const i = state.selected;
  if (state.puzzle[i]) return state;
  const value = symbolIndex + 1;
  const bit = 1 << symbolIndex;

  if (state.notesMode) {
    const values = state.values.slice();
    const notes = state.notes.slice();
    if (values[i]) {
      values[i] = 0;
      notes[i] = bit;
    } else {
      notes[i] = (notes[i] ?? 0) ^ bit;
    }
    if (values[i] === state.values[i] && notes[i] === state.notes[i]) return state;
    return remember(state, { ...state, values, notes });
  }

  if (state.values[i] === value) return erase(state);
  const values = state.values.slice();
  const notes = state.notes.slice();
  values[i] = value;
  notes[i] = 0;
  clearPeerNote(notes, i, bit);
  return finishIfSolved(remember(state, { ...state, values, notes }), now);
}

/** Fixed easy board for the first visit. No clock, so generation is not cut short. */
export function starterGame(): GameState {
  const game = createGame(
    "easy",
    "digits",
    DEFAULT_CUSTOM.slice(),
    0,
    mulberry32(0x611f0),
    Number.POSITIVE_INFINITY,
  );
  game.runningSince = null;
  game.elapsedMs = 0;
  return game;
}

export function erase(state: GameState): GameState {
  if (state.won) return state;
  const i = state.selected;
  if (state.puzzle[i]) return state;
  if (!state.values[i] && !state.notes[i]) return state;
  const values = state.values.slice();
  const notes = state.notes.slice();
  values[i] = 0;
  notes[i] = 0;
  return remember(state, { ...state, values, notes, won: false });
}

export function undo(state: GameState, now: number): GameState {
  const last = state.history[state.history.length - 1];
  if (!last) return state;
  const wasWon = state.won;
  return {
    ...state,
    values: last.values.slice(),
    notes: last.notes.slice(),
    history: state.history.slice(0, -1),
    won: false,
    elapsedMs: state.elapsedMs,
    runningSince: wasWon ? now : state.runningSince,
  };
}

export function giveHint(state: GameState, now: number): GameState {
  if (state.won) return state;
  let i = state.selected;
  const selectedWrong = state.values[i] !== 0 && state.values[i] !== state.solution[i];
  const selectedEmpty = state.values[i] === 0 && !state.puzzle[i];
  if (!selectedEmpty && !selectedWrong) {
    i = state.values.findIndex((v, idx) => v === 0);
    if (i < 0) i = state.values.findIndex((v, idx) => v !== state.solution[idx]);
  }
  if (i < 0) return state;
  if (state.puzzle[i] && state.values[i] === state.solution[i]) return state;

  const value = state.solution[i]!;
  const values = state.values.slice();
  const notes = state.notes.slice();
  values[i] = value;
  notes[i] = 0;
  clearPeerNote(notes, i, 1 << (value - 1));
  const next = remember(state, {
    ...state,
    values,
    notes,
    selected: i,
    hints: state.hints + 1,
  });
  return finishIfSolved(next, now);
}

export function hasProgress(state: GameState): boolean {
  if (state.won) return false;
  if (state.hints > 0) return true;
  if (state.notes.some((n) => n !== 0)) return true;
  return state.values.some((v, i) => v !== state.puzzle[i]);
}

export function formatTime(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const s = total % 60;
  const m = Math.floor(total / 60) % 60;
  const h = Math.floor(total / 3600);
  const ss = String(s).padStart(2, "0");
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${ss}`;
  return `${m}:${ss}`;
}
