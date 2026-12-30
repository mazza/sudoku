import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { conflictMask, countSolutions, generatePuzzle, mulberry32 } from "./engine.ts";
import { applySymbol, giveHint, starterGame, undo } from "./play.ts";
import { keyToIndex } from "./symbols.ts";

describe("sudoku engine", () => {
  for (const difficulty of ["easy", "medium", "hard"] as const) {
    it(`builds one ${difficulty} puzzle with a single solution`, () => {
      const { puzzle, solution } = generatePuzzle(difficulty, mulberry32(0x5eed + difficulty.length));
      assert.equal(solution.length, 81);
      assert.equal(countSolutions(solution, 2), 1);
      assert.ok(puzzle.some((cell) => cell === 0));
      puzzle.forEach((cell, index) => {
        assert.ok(cell === 0 || cell === solution[index]);
      });
      assert.equal(countSolutions(puzzle, 2), 1);
    });
  }

  it("marks a repeated digit in a row and a column", () => {
    const values = new Array<number>(81).fill(0);
    values[0] = 4;
    values[1] = 4;
    values[18] = 7;
    values[9] = 7;
    const bad = conflictMask(values);
    assert.equal(bad[0] && bad[1], true);
    assert.equal(bad[9] && bad[18], true);
    assert.equal(bad[2], false);
  });

  it("places, notes, undoes and hints without changing the puzzle", () => {
    const start = starterGame();
    const again = starterGame();
    assert.deepEqual(start.puzzle, again.puzzle);
    assert.equal(countSolutions(start.puzzle, 2), 1);

    const empty = start.selected;
    assert.equal(start.puzzle[empty], 0);
    const placed = applySymbol(start, 0, 0);
    assert.equal(placed.values[empty], 1);
    assert.notEqual(placed, start);

    const noting = applySymbol({ ...placed, notesMode: true }, 2, 0);
    assert.equal(noting.values[empty], 0);
    assert.equal(noting.notes[empty]! & (1 << 2), 1 << 2);

    const back = undo(placed, 50);
    assert.equal(back.values[empty], 0);
    assert.equal(back.history.length, placed.history.length - 1);

    const hinted = giveHint(start, 10);
    assert.equal(hinted.values[empty], start.solution[empty]);
    assert.equal(hinted.hints, 1);
    assert.deepEqual(hinted.puzzle, start.puzzle);
  });

  it("maps digit keys before letters, and leaves unknown keys alone", () => {
    assert.equal(keyToIndex("3", ["A", "B", "C"]), 2);
    assert.equal(keyToIndex("b", ["A", "B", "C"]), 1);
    assert.equal(keyToIndex("n", ["A", "B", "C"]), -1);
    assert.equal(keyToIndex("N", ["✦", "N"]), 1);
  });
});
