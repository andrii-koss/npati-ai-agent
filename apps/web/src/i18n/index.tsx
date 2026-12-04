import { ptExecutionTrace, additionalExecutionTrace } from "./locales/request-execution";
import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from "react";
import type { SupportedLanguage, LanguageInfo } from "./types";
import { SUPPORTED_LANGUAGES } from "./types";
import { englishDictionary, isSupportedLanguage, loadLanguage, loadedDictionary, onLanguageLoaded } from "./locale-loader";

const STORAGE_KEY = "npati_language";

interface I18nContextType {
  language: SupportedLanguage;
  languageInfo: LanguageInfo;
  supportedLanguages: LanguageInfo[];
  changeLanguage: (lang: SupportedLanguage) => void;
  t: (path: string, params?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextType | null>(null);

/**
 * The context itself, for a consumer that must be renderable **outside** a provider.
 *
 * `useTranslation` throws outside its provider, which is right for a page and wrong for a presentational panel
 * this repository's Node-only web test project renders directly (no jsdom, no provider harness). Reading the
 * context with `useContext` is always called, so such a component can fall back to an injected resolver without
 * ever making a hook call conditional.
 */
export const I18nContextRef = I18nContext;

function getInitialLanguage(): SupportedLanguage {
  try {
    const saved = localStorage.getItem(STORAGE_KEY) as SupportedLanguage | null;
    if (isSupportedLanguage(saved)) {
      return saved;
    }
  } catch {
    // ignore
  }
  return "en";
}

/**
 * Loads the saved interface language before the first render (main.tsx), so the app never paints in English first.
 * English is already part of the app.
 */
export function preloadInterfaceLanguage(): Promise<unknown> {
  return loadLanguage(getInitialLanguage());
}

/** A loaded dictionary, or English while `language` is still loading (and the load is started). */
function dictionaryFor(language: string) {
  const dictionary = loadedDictionary(language);
  if (!dictionary) void loadLanguage(language);
  return dictionary ?? englishDictionary;
}

function getNestedValue(obj: any, path: string): string | undefined {
  const parts = path.split(".");
  let current = obj;
  for (const part of parts) {
    if (current && typeof current === "object" && part in current) {
      current = current[part];
    } else {
      return undefined;
    }
  }
  return typeof current === "string" ? current : undefined;
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<SupportedLanguage>(getInitialLanguage);
  // A language that finishes loading re-renders the texts that showed English meanwhile.
  const [loadedVersion, setLoadedVersion] = useState(0);
  useEffect(() => onLanguageLoaded(() => setLoadedVersion((value) => value + 1)), []);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
  }, [language]);

  const changeLanguage = useCallback((newLang: SupportedLanguage) => {
    if (!isSupportedLanguage(newLang)) return;
    try {
      localStorage.setItem(STORAGE_KEY, newLang);
    } catch {
      // ignore
    }
    // A loaded language switches at once; another one switches when its dictionary is in, never through English.
    if (loadedDictionary(newLang)) setLanguage(newLang);
    else void loadLanguage(newLang).then((dictionary) => { if (dictionary) setLanguage(newLang); });
  }, []);

  const languageInfo =
    SUPPORTED_LANGUAGES.find((item) => item.code === language) || SUPPORTED_LANGUAGES[0]!;

  const t = useCallback(
    (path: string, params?: Record<string, string | number>): string => {
      const currentDict = dictionaryFor(language);
      let template = getNestedValue(currentDict, path);

      // Fallback to English if missing in current language
      if (!template && language !== "en") {
        template = getNestedValue(englishDictionary, path);
      }

      if (!template) {
        return path;
      }

      if (params) {
        for (const [key, val] of Object.entries(params)) {
          // Half of the locales write placeholders as {name}; Goals, Content and Memory showed them raw (V6 step 11).
          // Double braces first, so {{name}} never becomes {value}.
          template = template.replace(new RegExp(`{{${key}}}`, "g"), () => String(val)).replace(new RegExp(`{${key}}`, "g"), () => String(val));
        }
      }

      return template;
    },
    [language, loadedVersion]
  );

  return (
    <I18nContext.Provider
      value={{
        language,
        languageInfo,
        supportedLanguages: SUPPORTED_LANGUAGES,
        changeLanguage,
        t,
      }}
    >
      {children}
    </I18nContext.Provider>
  );
}

export function useTranslation() {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error("useTranslation must be used within an I18nProvider");
  }
  return context;
}

export { SUPPORTED_LANGUAGES };
export type { SupportedLanguage };

/** A dictionary text in a given language (the language a person wrote in), English when that language lacks it. */
export function textIn(language: string, path: string): string {
  return getNestedValue(dictionaryFor(language), path) ?? getNestedValue(englishDictionary, path) ?? path;
}

/** Reuse the same dictionaries for request-language activity without changing UI preferences. */
export function executionTraceText(language: string, key: string) {
  // The trace asks which language it is in for steps whose text is built outside the dictionaries.
  if (key === "__language") return language;
  const requestText = language === "pt" ? ptExecutionTrace[key] : additionalExecutionTrace[language]?.[key];
  return requestText ?? dictionaryFor(language).executionTrace[key] ?? englishDictionary.executionTrace[key] ?? key;
}
