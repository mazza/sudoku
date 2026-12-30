import type { Dictionary } from "./types.ts";

const pips = ["1 pip", "2 pips", "3 pips", "4 pips", "5 pips", "6 pips", "7 pips", "8 pips", "9 pips"] as const;

export const en: Dictionary = {
  docTitle: "Sudoku — Training Logic",
  description:
    "Sudoku with digits, letters, Greek, Hebrew, Roman numerals, dice, or any nine symbols of your own.",
  eyebrow: "Symbol Sudoku",
  wordmark: "Sudoku",
  lede: "Row, column, and box — each symbol once.",
  source: "Source",
  language: "Language",
  mute: "Mute",
  unmute: "Unmute",
  sets: {
    digits: {
      name: "Digits",
      names: ["1", "2", "3", "4", "5", "6", "7", "8", "9"],
    },
    latin: {
      name: "Letters",
      names: ["A", "B", "C", "D", "E", "F", "G", "H", "I"],
    },
    greek: {
      name: "Greek",
      names: ["alpha", "beta", "gamma", "delta", "epsilon", "zeta", "eta", "theta", "iota"],
    },
    hebrew: {
      name: "Hebrew",
      names: ["alef", "bet", "gimel", "dalet", "he", "vav", "zayin", "chet", "tet"],
    },
    roman: {
      name: "Roman",
      names: ["Ⅰ", "Ⅱ", "Ⅲ", "Ⅳ", "Ⅴ", "Ⅵ", "Ⅶ", "Ⅷ", "Ⅸ"],
    },
    pips: { name: "Dice", names: pips },
  },
  custom: "Custom",
  moreSets: "More",
  symbolSlot: (n) => `Symbol ${n}`,
  customOk: "The grid stays. Only the face changes.",
  customBad: "Use nine different symbols.",
  progress: (filled, holes) => `${filled}/${holes} cells`,
  hints: (n) => `${n} ${n === 1 ? "hint" : "hints"}`,
  record: (time) => `record ${time}`,
  noRecord: "no record",
  wins: (n) => `${n} ${n === 1 ? "win" : "wins"}`,
  board: "Board",
  empty: "empty",
  cell: (row, col, name, given, selected, conflict) =>
    `Row ${row}, column ${col}, ${name}${given ? ", given" : ""}${selected ? ", selected" : ""}${conflict ? ", conflicting" : ""}`,
  pad: "Symbols",
  setsLabel: "Symbol set",
  keyOrder: "On the keyboard, 1 to 9 follow this order.",
  keyArrows: "Arrows move. N notes. Z undoes.",
  notes: "Notes",
  erase: "Erase",
  undo: "Undo",
  hint: "Hint",
  showErrors: "Mark errors",
  errorsOn: "Errors marked",
  nextDifficulty: "Difficulty of the next grid",
  diff: { easy: "Easy", medium: "Medium", hard: "Hard" },
  abandonTitle: "Leave this grid",
  abandonAsk: "Leave this grid?",
  abandon: "Leave",
  keep: "Keep going",
  tracing: "Setting…",
  newGame: "New grid",
  complete: "Complete",
  asideHint: "With a hint, the time stays off the record.",
  recordLevel: "Record for this level.",
  recordIs: (time) => `Record: ${time}`,
  closedClean: "Grid closed with nothing missing.",
  another: "Another grid",
  undoLast: "Undo last",
  liveWin: "Grid complete.",
  guideSummary: "How to play",
  guidePlayTitle: "The game",
  guidePlay:
    "A Sudoku grid is 9 rows, 9 columns, and nine 3×3 boxes. The goal is to fill every empty cell so that each row, each column, and each box contains all nine symbols, once each.",
  guideExample:
    "You get there by elimination. If a row already shows 1, 2, 3, 4, 6, 7, 8, and 9, the empty cell can only be 5 — the other eight are already used in that row. The same check works down a column, inside a box, and with any other set: a row that holds A through H and one gap must be I.",
  guideTrainTitle: "What this trains",
  guideTrain:
    "Sudoku is not arithmetic. There is no sum, no order, and no calculation. The nine symbols are only nine distinct labels, so you can switch between digits, letters, Greek, Hebrew, Roman numerals, dice, or your own set in the middle of a game and the logic stays the same. Switching symbols when you are stuck breaks a visual fixation.",
  guidePracticeTitle: "How to practice",
  guideEasy: "Easy: scan rows, columns, and boxes for obvious singles and hidden singles.",
  guideMedium: "Medium: keep disciplined notes, and reduce candidates where a box meets a line.",
  guideHard:
    "Hard: pairs and triples in the notes, elimination chains, and systematic patience. The clues always leave exactly one solution.",
};
