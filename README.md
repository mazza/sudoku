# Sudoku

[**Play**](https://mazza.github.io/sudoku/)

A 9×9 Sudoku in the browser. The grid is ordinary Sudoku. Only the face of the symbols changes: digits, letters, Greek, Hebrew, Roman numerals, dice, or any nine symbols you type yourself.

![Sudoku, English interface](docs/tela.png)

## Play

Open the [site](https://mazza.github.io/sudoku/). Fill every empty cell so that each row, each column, and each 3×3 box contains all nine symbols, once each. Click or tap a cell, then a symbol. Arrow keys move. Digits 1–9 always place the symbol in that position.

**Notes** (N) pencil-marks candidates. A note is cleared when that symbol is placed in the same row, column, or box. **Erase** removes your entry. Given clues cannot be changed. **Undo** (Z, or Ctrl/Cmd+Z) steps back. **Hint** fills one cell and keeps the time off the record. **Mark errors** highlights clashes.

The record stays in this browser (`localStorage`, keys `sudoku.game.v1`, `sudoku.bests.v1`, and `sudoku.wins.v1`). There is no account. A different device does not carry the record.

English is the first paint and the fallback. Brazilian Portuguese follows when the browser asks for `pt`. The selector switches language at any time. In Portuguese the line above the title is *Sudoku de símbolos* and the tagline is *Linha, coluna e bloco — cada símbolo, uma só vez.*

## Levels

| Level | What it trains |
| --- | --- |
| Easy | Scan rows, columns, and boxes for obvious singles and hidden singles. |
| Medium | Keep notes, and reduce candidates where a box meets a line. |
| Hard | Pairs and triples in the notes, then longer elimination. |

You get there by elimination. If a row already shows 1, 2, 3, 4, 6, 7, 8, and 9, the empty cell is 5. The same check works down a column, inside a box, and with any other set: a row that holds A through H and one gap must be I.

There is no arithmetic. The nine symbols are labels, so switching the set mid-game does not reset the grid. Only the face changes. Every deal has exactly one solution. A finished grid with no hints can set the time record for that level. Wins are counted per difficulty.

## Run it

Node 22.

```bash
npm ci
npm run dev
```

Serves `http://127.0.0.1:5173`.

```bash
npm run build
npm run preview
```

A local build uses `/sudoku/` unless `BASE_PATH` is set. A site at the domain root needs `BASE_PATH=/`. The published site is served from `/sudoku/`.

`npm test` checks that each difficulty still has a single solution.

## Layout

- React 19 and Vite. The game runs entirely in the browser.
- `src/game/engine.ts` builds a grid and counts solutions.
- `src/game/play.ts` is the clock, the notes, undo, and hints.
- `src/game/symbols.ts` is the faces: digits, letters, Greek, Hebrew, Roman numerals, dice, and a custom set.
- `src/components/game.tsx` is the board and the controls.
- `src/i18n/` is typed English and Brazilian Portuguese. English is the first paint and the fallback.

### Adding a language

1. Add the id to `LOCALE_IDS` in `src/i18n/locale.ts`, and to `LOCALE_SHORT` and `LOCALE_LABEL`. Put the preferred fallback for that language first. A bare `pt` tag uses the first Portuguese entry when the browser does not name a region, and a later exact tag such as `pt-PT` still wins when it is in the list.
2. Add every string to the `Copy` type, then add `en.ts` and a new dictionary.
3. Register the dictionary in `src/i18n/index.ts`.

The header selector reads `LOCALE_IDS`, so the new language appears on its own.

## License

Original source, documentation, and original artwork in this repository are dedicated to the public domain under [CC0 1.0](LICENSE).

Dependencies and the typefaces loaded in the browser are **not** part of that dedication. They keep their own licenses. See [NOTICE.md](NOTICE.md).

## Credits

Daniel de Mazza C. Mendes. Fraunces, Outfit, Noto Sans, and Noto Sans Hebrew.
