import type { Dictionary } from "./types.ts";
import type { LocaleId } from "./locale.ts";
import { en } from "./en.ts";
import { ptBR } from "./pt-BR.ts";

export type { Dictionary, LocaleId };
export {
  LOCALE_IDS,
  LOCALE_LABEL,
  LOCALE_SHORT,
  detectLocale,
  isLocaleId,
  matchLocale,
  migrateLocale,
} from "./locale.ts";

export const dictionaries: Record<LocaleId, Dictionary> = {
  en,
  "pt-BR": ptBR,
};

export function copyFor(locale: LocaleId): Dictionary {
  return dictionaries[locale];
}
