import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import {
  ChevronDown,
  Eraser,
  Eye,
  EyeOff,
  Lightbulb,
  Pencil,
  Undo2,
  Volume2,
  VolumeX,
} from "lucide-react";
import { conflictMask, peerMask, type Difficulty } from "@/game/engine";
import {
  applySymbol,
  createGame,
  erase,
  formatTime,
  giveHint,
  hasProgress,
  moveSelection,
  selectCell,
  starterGame,
  undo,
  type GameState,
} from "@/game/play";
import {
  DEFAULT_CUSTOM,
  SYMBOL_SETS,
  customIsValid,
  keyToIndex,
  symbolsFor,
  type SymbolSetId,
} from "@/game/symbols";
import { playSound, unlockAudio, type SoundName } from "@/game/audio";
import { PipFace } from "./pip-face";
import { copyFor, detectLocale, LOCALE_IDS, LOCALE_LABEL, LOCALE_SHORT, migrateLocale } from "@/i18n";
import type { LocaleId } from "@/i18n";
import {
  loadBests,
  loadGame,
  loadMuted,
  loadWins,
  recordBest,
  recordWin,
  saveGame,
  saveMuted,
  type Bests,
  type Wins,
} from "@/game/storage";

const DIFFICULTIES: Difficulty[] = ["easy", "medium", "hard"];

function segments(value: string): string[] {
  if (typeof Intl !== "undefined" && typeof Intl.Segmenter === "function") {
    return [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(value)].map(
      (part) => part.segment,
    );
  }
  return Array.from(value);
}

function graphemes(value: string, max: number): string {
  return segments(value).slice(0, max).join("");
}

function Clock({ elapsedMs, runningSince }: { elapsedMs: number; runningSince: number | null }) {
  const [pulse, setPulse] = useState(0);
  useEffect(() => {
    if (runningSince == null) return;
    setPulse(performance.now());
    const id = window.setInterval(() => setPulse(performance.now()), 1000);
    return () => window.clearInterval(id);
  }, [runningSince]);
  const ms =
    runningSince == null ? elapsedMs : elapsedMs + Math.max(0, (pulse || runningSince) - runningSince);
  return <div className="clock">{formatTime(ms)}</div>;
}

function Shell({
  clock,
  eyebrow,
  wordmark,
  lede,
  source,
  children,
}: {
  clock?: ReactNode;
  eyebrow: string;
  wordmark: string;
  lede: string;
  source: string;
  children?: ReactNode;
}) {
  return (
    <main className="shell">
      <div className="column">
        <header className="topbar">
          <div>
            <p className="eyebrow">{eyebrow}</p>
            <h1 className="wordmark">{wordmark}</h1>
            <p className="source">
              <a href="https://github.com/mazza/sudoku">{source}</a>
            </p>
          </div>
          {clock}
        </header>
        <p className="lede">{lede}</p>
        {children}
      </div>
    </main>
  );
}

const MORE_SETS = ["pips", "greek", "hebrew", "roman", "custom"] as const satisfies readonly SymbolSetId[];

const LOCALE_KEY = "sudoku.locale.v1";

function readSavedLocale(): LocaleId | null {
  try {
    return migrateLocale(localStorage.getItem(LOCALE_KEY));
  } catch {
    return null;
  }
}

function applyLocale(locale: LocaleId): void {
  const copy = copyFor(locale);
  document.documentElement.lang = locale;
  document.title = copy.docTitle;
  document.querySelector('meta[name="description"]')?.setAttribute("content", copy.description);
}

function useLocale(): [LocaleId, (next: LocaleId) => void] {
  const [locale, setLocale] = useState<LocaleId>("en");
  useEffect(() => {
    const saved = readSavedLocale();
    const languages =
      navigator.languages && navigator.languages.length > 0
        ? navigator.languages
        : navigator.language
          ? [navigator.language]
          : [];
    const next = saved ?? detectLocale(languages);
    applyLocale(next);
    setLocale(next);
  }, []);
  const choose = (next: LocaleId) => {
    try {
      localStorage.setItem(LOCALE_KEY, next);
    } catch {
      /* private mode */
    }
    applyLocale(next);
    setLocale(next);
  };
  return [locale, choose];
}

export function SudokuApp() {
  const [locale, chooseLocale] = useLocale();
  const copy = copyFor(locale);
  const [game, setGame] = useState<GameState>(() => loadGame() ?? starterGame());
  const [bests, setBests] = useState<Bests>(loadBests);
  const [wins, setWins] = useState<Wins>(loadWins);
  const [muted, setMuted] = useState(loadMuted);
  const [generating, setGenerating] = useState(false);
  const [confirm, setConfirm] = useState<Difficulty | "new" | null>(null);
  const [draft, setDraft] = useState<string[]>(() => loadGame()?.custom ?? DEFAULT_CUSTOM.slice());
  const [moreOpen, setMoreOpen] = useState(false);
  const gameRef = useRef<GameState | null>(null);
  const mutedRef = useRef(false);
  const moreRef = useRef<HTMLDivElement>(null);
  const moreOpenRef = useRef(false);
  gameRef.current = game;
  mutedRef.current = muted;
  moreOpenRef.current = moreOpen;

  useEffect(() => {
    setGame((current) => {
      if (current.won || current.runningSince != null) return current;
      return { ...current, runningSince: performance.now() };
    });
  }, []);

  useEffect(() => {
    saveGame(game, performance.now());
  }, [game]);

  useEffect(() => {
    if (!moreOpen) return;
    const close = (event: PointerEvent) => {
      if (!moreRef.current?.contains(event.target as Node)) setMoreOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setMoreOpen(false);
      moreRef.current?.querySelector<HTMLButtonElement>(".chip")?.focus();
    };
    document.addEventListener("pointerdown", close);
    window.addEventListener("keydown", onKey);
    const selected =
      moreRef.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]') ??
      moreRef.current?.querySelector<HTMLButtonElement>('[role="menuitemradio"]');
    selected?.focus();
    return () => {
      document.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", onKey);
    };
  }, [moreOpen]);

  const hidePaused = useRef(false);
  useEffect(() => {
    const flush = () => {
      const current = gameRef.current;
      if (current) saveGame(current, performance.now());
    };
    const onVis = () => {
      const current = gameRef.current;
      if (!current) return;
      if (document.hidden) {
        if (current.runningSince != null) {
          hidePaused.current = true;
          const frozen: GameState = {
            ...current,
            elapsedMs: current.elapsedMs + Math.max(0, performance.now() - current.runningSince),
            runningSince: null,
          };
          gameRef.current = frozen;
          setGame(frozen);
          saveGame(frozen, performance.now());
        } else {
          flush();
        }
        return;
      }
      if (hidePaused.current) {
        hidePaused.current = false;
        const latest = gameRef.current;
        if (latest && !latest.won) {
          setGame({ ...latest, runningSince: performance.now() });
        }
      }
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  const puzzleKey = game.puzzle.join(",");
  useEffect(() => {
    if (!game.won) return;
    const seal = `${game.difficulty}:${puzzleKey}`;
    if (game.hints === 0) recordBest(game.difficulty, game.elapsedMs);
    recordWin(game.difficulty, seal);
    setBests(loadBests());
    setWins(loadWins());
  }, [game.won, game.difficulty, game.elapsedMs, game.hints, puzzleKey]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target;
      if (target instanceof HTMLElement && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) {
        return;
      }
      if (moreOpenRef.current) return;
      const current = gameRef.current;
      if (!current || generating) return;
      const undoKey = event.key === "z" || event.key === "Z";
      if (event.ctrlKey || event.metaKey || event.altKey) {
        if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && undoKey) {
          event.preventDefault();
          const next = undo(current, performance.now());
          if (next !== current) setGame(next);
        }
        return;
      }
      if (current.won) {
        if (undoKey) {
          event.preventDefault();
          const next = undo(current, performance.now());
          if (next !== current) setGame(next);
        }
        return;
      }
      const symbols = symbolsFor(current.symbolSet, current.custom);
      const now = performance.now();

      if (event.key === "ArrowUp" || event.key === "ArrowDown" || event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        const delta = {
          ArrowUp: [-1, 0],
          ArrowDown: [1, 0],
          ArrowLeft: [0, -1],
          ArrowRight: [0, 1],
        }[event.key] as [number, number];
        setGame(moveSelection(current, delta[0], delta[1]));
        return;
      }

      if (event.key === "Backspace" || event.key === "Delete") {
        event.preventDefault();
        const next = erase(current);
        if (next !== current) {
          setGame(next);
          playSound("erase", mutedRef.current);
        }
        return;
      }

      const index = keyToIndex(event.key, symbols);
      if (index >= 0) {
        event.preventDefault();
        commitSymbol(current, index);
        return;
      }

      if (event.key === "n" || event.key === "N") {
        event.preventDefault();
        setGame({ ...current, notesMode: !current.notesMode });
        return;
      }

      if (event.key === "z" || event.key === "Z") {
        event.preventDefault();
        const next = undo(current, now);
        if (next !== current) {
          setGame(next);
          playSound("erase", mutedRef.current);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [generating]);

  function soundFor(prev: GameState, next: GameState): SoundName | null {
    if (next === prev) return null;
    if (next.won && !prev.won) return "win";
    if (next.hints !== prev.hints) return "place";
    if (prev.notesMode) return "note";
    if (!next.values[prev.selected] && prev.values[prev.selected]) return "erase";
    if (conflictMask(next.values)[prev.selected]) return "clash";
    return "place";
  }

  function commitSymbol(current: GameState, index: number) {
    const now = performance.now();
    const next = applySymbol(current, index, now);
    const sound = soundFor(current, next);
    if (next !== current) setGame(next);
    if (sound) playSound(sound, mutedRef.current);
  }

  function begin(difficulty: Difficulty) {
    const current = gameRef.current;
    if (!current) return;
    setConfirm(null);
    setGenerating(true);
    const symbolSet = current.symbolSet;
    const custom = current.custom.slice();
    const revealErrors = current.revealErrors;
    window.setTimeout(() => {
      try {
        const next = createGame(difficulty, symbolSet, custom, performance.now());
        next.revealErrors = revealErrors;
        setGame(next);
      } finally {
        setGenerating(false);
      }
    }, 30);
  }

  function openSet(id: SymbolSetId) {
    const current = gameRef.current;
    if (!current) return;
    const broken = !customIsValid(draft.map((item) => item.trim()));
    if (broken && (id === "custom" || current.symbolSet === "custom")) setDraft(current.custom);
    setGame({ ...current, symbolSet: id });
    setMoreOpen(false);
  }

  function requestNew(difficulty: Difficulty | "new") {
    const current = gameRef.current;
    if (!current || generating) return;
    const diff = difficulty === "new" ? current.difficulty : difficulty;
    if (diff === current.difficulty && difficulty !== "new" && !hasProgress(current)) return;
    if (hasProgress(current)) {
      setConfirm(difficulty);
      return;
    }
    begin(diff);
  }

  const symbols = symbolsFor(game.symbolSet, game.custom);
  const names =
    game.symbolSet === "custom" ? game.custom : copy.sets[game.symbolSet].names;
  const long = symbols.some((symbol) => segments(symbol).length > 1);
  const conflicts = conflictMask(game.values);
  const peers = peerMask(game.selected);
  const selectedValue = game.values[game.selected] ?? 0;
  const locked = game.won || Boolean(game.puzzle[game.selected]);
  const given = game.puzzle.reduce((n, v) => n + (v ? 1 : 0), 0);
  const filled = game.values.reduce((n, v, i) => n + (v && !game.puzzle[i] ? 1 : 0), 0);
  const holes = 81 - given;
  const progress = holes === 0 ? 1 : filled / holes;
  const best = bests[game.difficulty];
  const record =
    game.won && game.hints === 0 && best != null && best === game.elapsedMs;
  const trimmed = draft.map((symbol) => symbol.trim());
  const seen = new Set<string>();
  const dups = new Set<string>();
  for (const symbol of trimmed) {
    if (!symbol) continue;
    if (seen.has(symbol)) dups.add(symbol);
    seen.add(symbol);
  }

  const clock = (
        <div className="clock-row">
          <Clock elapsedMs={game.elapsedMs} runningSince={game.runningSince} />
          <div className="lang" role="group" aria-label={copy.language}>
            {LOCALE_IDS.map((id: LocaleId) => (
              <button
                key={id}
                type="button"
                className={locale === id ? "is-on" : undefined}
                aria-pressed={locale === id}
                aria-label={LOCALE_LABEL[id]}
                onClick={() => chooseLocale(id)}
              >
                {LOCALE_SHORT[id]}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="icon-btn"
            aria-pressed={muted}
            aria-label={muted ? copy.unmute : copy.mute}
            onClick={() => {
              unlockAudio();
              const next = !muted;
              setMuted(next);
              saveMuted(next);
            }}
          >
            {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
        </div>
      );

      return (
        <Shell clock={clock} eyebrow={copy.eyebrow} wordmark={copy.wordmark} lede={copy.lede} source={copy.source}>
          <p className="sr-only" aria-live="polite">
            {game.won ? copy.liveWin : game.hints > 0 ? copy.hints(game.hints) : ""}
          </p>
          <div className="play">
          <div className="play-main">
          <div className="chips" role="group" aria-label={copy.setsLabel}>
            {SYMBOL_SETS.filter((set) => set.id === "digits" || set.id === "latin").map((set) => (
              <button
                key={set.id}
                type="button"
                aria-pressed={game.symbolSet === set.id}
                className={game.symbolSet === set.id ? "chip is-on" : "chip"}
                onClick={() => openSet(set.id)}
              >
                <span className="chip-glyph">{set.symbols[0]}</span>
                {copy.sets[set.id].name}
              </button>
            ))}
            <div className={moreOpen ? "set-more is-open" : "set-more"} ref={moreRef}>
              <button
                type="button"
                className={
                  game.symbolSet !== "digits" && game.symbolSet !== "latin" ? "chip is-on" : "chip"
                }
                aria-haspopup="menu"
                aria-expanded={moreOpen}
                onClick={() => setMoreOpen((open) => !open)}
              >
                {game.symbolSet !== "digits" && game.symbolSet !== "latin" ? (
                  <span className="chip-glyph">
                    {game.symbolSet === "pips" ? (
                      <PipFace n={5} />
                    ) : game.symbolSet === "custom" ? (
                      game.custom[0]
                    ) : (
                      SYMBOL_SETS.find((set) => set.id === game.symbolSet)?.symbols[0]
                    )}
                  </span>
                ) : null}
                {game.symbolSet === "custom"
                  ? copy.custom
                  : game.symbolSet !== "digits" && game.symbolSet !== "latin"
                    ? copy.sets[game.symbolSet].name
                    : copy.moreSets}
                <ChevronDown className="set-caret" size={16} aria-hidden="true" />
              </button>
              {moreOpen ? (
                <div
                  className="set-menu"
                  role="menu"
                  aria-label={copy.moreSets}
                  onKeyDown={(event) => {
                    const items = [
                      ...event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]'),
                    ];
                    const index = items.indexOf(document.activeElement as HTMLButtonElement);
                    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                      event.preventDefault();
                      const step = event.key === "ArrowDown" ? 1 : -1;
                      const next = index < 0 ? 0 : (index + step + items.length) % items.length;
                      items[next]?.focus();
                    }
                    if (event.key === "Home" || event.key === "End") {
                      event.preventDefault();
                      items[event.key === "Home" ? 0 : items.length - 1]?.focus();
                    }
                  }}
                >
                  {MORE_SETS.map((id) => (
                    <button
                      key={id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={game.symbolSet === id}
                      className={game.symbolSet === id ? "set-option is-on" : "set-option"}
                      onClick={() => openSet(id)}
                    >
                      <span className="chip-glyph">
                        {id === "pips" ? (
                          <PipFace n={5} />
                        ) : id === "custom" ? (
                          game.custom[0]
                        ) : (
                          SYMBOL_SETS.find((set) => set.id === id)?.symbols[0]
                        )}
                      </span>
                      {id === "custom" ? copy.custom : copy.sets[id].name}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          </div>

          {game.symbolSet === "custom" ? (
            <div className="custom-block">
              <div className="custom-grid">
                {draft.map((symbol, index) => {
                  const clean = symbol.trim();
                  const bad = clean.length === 0 || dups.has(clean);
                  return (
                    <input
                      key={index}
                      aria-label={copy.symbolSlot(index + 1)}
                      value={symbol}
                      className={bad ? "is-bad" : undefined}
                      autoCapitalize="off"
                      autoCorrect="off"
                      spellCheck={false}
                      onChange={(event) => {
                        const next = draft.slice();
                        next[index] = graphemes(event.target.value, 2);
                        setDraft(next);
                        const cleaned = next.map((item) => item.trim());
                        if (customIsValid(cleaned)) {
                          setGame({ ...game, symbolSet: "custom", custom: cleaned });
                        }
                      }}
                    />
                  );
                })}
              </div>
              {customIsValid(trimmed) ? (
                <p className="key-hint">{copy.customOk}</p>
              ) : (
                <p className="field-error">{copy.customBad}</p>
              )}
            </div>
          ) : null}

          <p className="hud-line">
            <span>
              {copy.progress(filled, holes)}
              {game.hints > 0 ? ` · ${copy.hints(game.hints)}` : ""}
            </span>
            <span>
              {copy.wins(wins[game.difficulty] ?? 0)}
              {" · "}
              {best != null ? copy.record(formatTime(best)) : copy.noRecord}
            </span>
          </p>

          <div
            className="meter"
            aria-hidden="true"
            style={{ "--meter": `${Math.round(progress * 100)}%` } as CSSProperties}
          >
            <span />
          </div>

      <div className={generating ? "board-wrap is-busy" : "board-wrap"}>
        <div
          className="board"
          role="group"
          aria-label={copy.board}
          aria-busy={generating}
        >
          {game.values.map((value, index) => {
            const row = Math.floor(index / 9) + 1;
            const col = (index % 9) + 1;
            const givenCell = Boolean(game.puzzle[index]);
            const conflict =
              conflicts[index] ||
              (game.revealErrors && value !== 0 && value !== game.solution[index]);
            const same = value !== 0 && value === selectedValue && index !== game.selected;
            const symbol = value ? symbols[value - 1] : "";
            const name = value ? names[value - 1] : copy.empty;
            const classes = [
              "cell",
              givenCell ? "is-given" : value ? "is-entry" : "",
              index === game.selected ? "is-selected" : "",
              same ? "is-same" : "",
              !same && index !== game.selected && peers[index] ? "is-peer" : "",
              conflict ? "is-conflict" : "",
            ]
              .filter(Boolean)
              .join(" ");
            return (
              <button
                key={index}
                type="button"
                className={classes}
                aria-label={copy.cell(row, col, name, givenCell, index === game.selected, Boolean(conflict))}
                onClick={() => {
                  unlockAudio();
                  setGame(selectCell(game, index));
                }}
              >
                {value ? (
                  <span
                    className={[
                      "glyph",
                      game.symbolSet === "pips" ? "is-pips" : "",
                      long && game.symbolSet !== "pips" ? "is-long" : "",
                      givenCell ? "" : "pop",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  >
                    {game.symbolSet === "pips" ? <PipFace n={value} /> : symbol}
                  </span>
                ) : game.notes[index] ? (
                  <span className="notes">
                    {symbols.map((glyph, bit) => (
                      <i key={`${bit}-${glyph}`}>
                        {game.notes[index]! & (1 << bit) ? (
                          game.symbolSet === "pips" ? (
                            <PipFace n={bit + 1} />
                          ) : (
                            glyph
                          )
                        ) : (
                          ""
                        )}
                      </i>
                    ))}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>
          </div>

      <div className="play-side">
      <div className="pad" role="group" aria-label={copy.pad}>
        {symbols.map((symbol, index) => {
          const on = game.notesMode
            ? Boolean(game.notes[game.selected]! & (1 << index))
            : selectedValue === index + 1;
          return (
            <button
              key={`${game.symbolSet}-${index}`}
              type="button"
              className={`pad-key${on ? " is-on" : ""}${long ? " is-long" : ""}`}
              disabled={locked || generating}
              aria-label={names[index] ?? symbol}
              aria-pressed={on}
              onClick={() => {
                unlockAudio();
                const current = gameRef.current;
                if (current) commitSymbol(current, index);
              }}
            >
              {game.symbolSet === "pips" ? <PipFace n={index + 1} /> : symbol}
            </button>
          );
        })}
      </div>
      {game.symbolSet !== "digits" ? (
        <p className="key-hint">{copy.keyOrder}</p>
      ) : (
        <p className="key-hint">{copy.keyArrows}</p>
      )}

      <div className="tools">
        <button
          type="button"
          className={game.notesMode ? "tool is-on" : "tool"}
          aria-pressed={game.notesMode}
          onClick={() => {
            unlockAudio();
            setGame({ ...game, notesMode: !game.notesMode });
          }}
        >
          <Pencil size={16} />
          {copy.notes}
        </button>
        <button
          type="button"
          className="tool"
          disabled={locked || generating}
          onClick={() => {
            unlockAudio();
            const next = erase(game);
            if (next !== game) {
              setGame(next);
              playSound("erase", muted);
            }
          }}
        >
          <Eraser size={16} />
          {copy.erase}
        </button>
        <button
          type="button"
          className="tool"
          disabled={game.history.length === 0 || generating}
          onClick={() => {
            unlockAudio();
            const next = undo(game, performance.now());
            if (next !== game) {
              setGame(next);
              playSound("erase", muted);
            }
          }}
        >
          <Undo2 size={16} />
          {copy.undo}
        </button>
        <button
          type="button"
          className="tool"
          disabled={game.won || generating}
          onClick={() => {
            unlockAudio();
            const next = giveHint(game, performance.now());
            const sound = soundFor(game, next);
            if (next !== game) setGame(next);
            if (sound) playSound(sound, muted);
          }}
        >
          <Lightbulb size={16} />
          {copy.hint}
        </button>
      </div>

      <button
        type="button"
        className={game.revealErrors ? "tool wide-toggle is-on" : "tool wide-toggle"}
        aria-pressed={game.revealErrors}
        onClick={() => setGame({ ...game, revealErrors: !game.revealErrors })}
      >
        {game.revealErrors ? <Eye size={16} /> : <EyeOff size={16} />}
        {game.revealErrors ? copy.errorsOn : copy.showErrors}
      </button>

      <div className="seg" role="group" aria-label={copy.nextDifficulty}>
        {DIFFICULTIES.map((id) => (
          <button
            key={id}
            type="button"
            className={game.difficulty === id ? "is-on" : undefined}
            disabled={generating}
            onClick={() => requestNew(id)}
          >
            {copy.diff[id]}
          </button>
        ))}
      </div>

      {confirm ? (
        <div className="banner" role="alertdialog" aria-label={copy.abandonTitle}>
          <p>{copy.abandonAsk}</p>
          <div className="banner-actions">
            <button
              type="button"
              className="ghost"
              onClick={() => begin(confirm === "new" ? game.difficulty : confirm)}
            >
              {copy.abandon}
            </button>
            <button type="button" className="primary" onClick={() => setConfirm(null)}>
              {copy.keep}
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="primary" disabled={generating} onClick={() => requestNew("new")}>
          {generating ? copy.tracing : copy.newGame}
        </button>
      )}

      {game.won ? (
        <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="win-title">
          <div className="overlay-card">
            <div className="seal" aria-hidden="true">
              {symbols.map((symbol, index) =>
                game.symbolSet === "pips" ? <PipFace key={index} n={index + 1} /> : <span key={index}>{symbol}</span>,
              )}
            </div>
            <h2 id="win-title">{copy.complete}</h2>
            <p className="overlay-time">{formatTime(game.elapsedMs)}</p>
            <p className="overlay-note">
              {game.hints > 0
                ? copy.asideHint
                : record
                  ? copy.recordLevel
                  : best != null
                    ? copy.recordIs(formatTime(best))
                    : copy.closedClean}
            </p>
            <div className="overlay-actions">
              <button
                type="button"
                className="primary"
                onClick={() => {
                  unlockAudio();
                  begin(game.difficulty);
                }}
              >
                {copy.another}
              </button>
              <button
                type="button"
                className="ghost"
                onClick={() => {
                  unlockAudio();
                  const next = undo(game, performance.now());
                  if (next !== game) setGame(next);
                }}
              >
                {copy.undoLast}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <details className="guide" open>
        <summary>{copy.guideSummary}</summary>
        <h3>{copy.guidePlayTitle}</h3>
        <p>{copy.guidePlay}</p>
        <p>{copy.guideExample}</p>
        <h3>{copy.guideTrainTitle}</h3>
        <p>{copy.guideTrain}</p>
        <h3>{copy.guidePracticeTitle}</h3>
        <p>{copy.guideEasy}</p>
        <p>{copy.guideMedium}</p>
        <p>{copy.guideHard}</p>
      </details>
      </div>
          </div>
    </Shell>
  );
}
