# Contributing

Sudoku is a small client-side puzzle. Issues and pull requests are welcome.

## Before opening a pull request

```bash
npm test
npm run typecheck
npm run build
```

`npm run dev` serves the game at `http://127.0.0.1:5173/`.

Keep the game playable with no server and no account. Every deal has exactly one solution. A hint keeps the time off the record.

New copy goes in both `src/i18n/en.ts` and `src/i18n/pt-BR.ts`. Register the id in `src/i18n/locale.ts` and the catalog in `src/i18n/index.ts`. English is the first paint and the fallback.

## License of contributions

By contributing, you agree that your contribution to the original work of this repository is dedicated to the public domain under CC0 1.0, the same dedication as [LICENSE](LICENSE). Do not add code you cannot dedicate, and do not vendor a dependency under a different license without listing it in [NOTICE.md](NOTICE.md).
