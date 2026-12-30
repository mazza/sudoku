export type SymbolSetId =
  | "digits"
  | "latin"
  | "greek"
  | "hebrew"
  | "roman"
  | "pips"
  | "custom";

export type SymbolSet = {
  id: Exclude<SymbolSetId, "custom">;
  symbols: readonly string[];
};

export const SYMBOL_SETS: readonly SymbolSet[] = [
  { id: "digits", symbols: ["1", "2", "3", "4", "5", "6", "7", "8", "9"] },
  { id: "latin", symbols: ["A", "B", "C", "D", "E", "F", "G", "H", "I"] },
  { id: "greek", symbols: ["α", "β", "γ", "δ", "ε", "ζ", "η", "θ", "ι"] },
  { id: "hebrew", symbols: ["א", "ב", "ג", "ד", "ה", "ו", "ז", "ח", "ט"] },
  { id: "roman", symbols: ["Ⅰ", "Ⅱ", "Ⅲ", "Ⅳ", "Ⅴ", "Ⅵ", "Ⅶ", "Ⅷ", "Ⅸ"] },
  { id: "pips", symbols: ["1", "2", "3", "4", "5", "6", "7", "8", "9"] },
];

export const DEFAULT_CUSTOM = ["✦", "✧", "✶", "✷", "✸", "✹", "✺", "✻", "✼"];

export function setById(id: Exclude<SymbolSetId, "custom">): SymbolSet {
  const found = SYMBOL_SETS.find((set) => set.id === id);
  if (!found) throw new Error(`Conjunto desconhecido: ${id}`);
  return found;
}

export function symbolsFor(id: SymbolSetId, custom: readonly string[]): string[] {
  if (id === "custom") return custom.slice(0, 9);
  return setById(id).symbols.slice();
}

export function customIsValid(symbols: readonly string[]): boolean {
  const cleaned = symbols.map((s) => s.trim());
  return cleaned.length === 9 && cleaned.every((s) => s.length > 0) && new Set(cleaned).size === 9;
}

/** Map a physical key to a symbol index, or -1. Digits 1–9 always work, in order. */
export function keyToIndex(key: string, symbols: readonly string[]): number {
  if (key >= "1" && key <= "9") return key.charCodeAt(0) - 49;
  const upper = key.toUpperCase();
  const direct = symbols.findIndex((s) => s === key || s.toUpperCase() === upper);
  return direct;
}
