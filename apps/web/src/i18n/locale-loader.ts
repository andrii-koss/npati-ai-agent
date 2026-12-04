import type { SupportedLanguage, TranslationSchema } from "./types";
import { en } from "./locales/en";

/**
 * Dictionaries by language. English is part of the app (the fallback for every missing text); every other language is
 * its own file, loaded when first needed: the interface language before the first render (main.tsx), a language a
 * person writes in when a text in it is asked for. Together the sixteen dictionaries were about 92% of the start file.
 */
const LOADERS: Record<SupportedLanguage, () => Promise<TranslationSchema>> = {
  en: async () => en,
  uk: () => import("./locales/uk").then((module) => module.uk),
  de: () => import("./locales/de").then((module) => module.de),
  fr: () => import("./locales/fr").then((module) => module.fr),
  es: () => import("./locales/es").then((module) => module.es),
  it: () => import("./locales/it").then((module) => module.it),
  pl: () => import("./locales/pl").then((module) => module.pl),
  pt: () => import("./locales/pt").then((module) => module.pt),
  nl: () => import("./locales/nl").then((module) => module.nl),
  tr: () => import("./locales/tr").then((module) => module.tr),
  ru: () => import("./locales/ru").then((module) => module.ru),
  zh: () => import("./locales/zh").then((module) => module.zh),
  ja: () => import("./locales/ja").then((module) => module.ja),
  ko: () => import("./locales/ko").then((module) => module.ko),
  ar: () => import("./locales/ar").then((module) => module.ar),
  hi: () => import("./locales/hi").then((module) => module.hi),
};

const loaded: Partial<Record<SupportedLanguage, TranslationSchema>> = { en };
const pending = new Map<SupportedLanguage, Promise<TranslationSchema>>();
const listeners = new Set<() => void>();

export const englishDictionary = en;

export function isSupportedLanguage(value: unknown): value is SupportedLanguage {
  return typeof value === "string" && Object.hasOwn(LOADERS, value);
}

/** The dictionary of `language` if it is already loaded. */
export function loadedDictionary(language: string): TranslationSchema | undefined {
  return isSupportedLanguage(language) ? loaded[language] : undefined;
}

/** Loads a language once; listeners hear about it, so texts shown in English meanwhile switch to it. */
export function loadLanguage(language: string): Promise<TranslationSchema | undefined> {
  if (!isSupportedLanguage(language)) return Promise.resolve(undefined);
  const ready = loaded[language];
  if (ready) return Promise.resolve(ready);
  let request = pending.get(language);
  if (!request) {
    request = LOADERS[language]().then((dictionary) => {
      loaded[language] = dictionary;
      pending.delete(language);
      for (const listener of listeners) listener();
      return dictionary;
    }, (error: unknown) => {
      pending.delete(language);
      throw error;
    });
    pending.set(language, request);
  }
  return request.catch(() => undefined);
}

/** Called whenever another language finishes loading. */
export function onLanguageLoaded(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
