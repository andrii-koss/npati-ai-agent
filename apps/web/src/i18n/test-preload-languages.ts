// Web tests: every dictionary loaded before a test renders, so texts in any language are there at once, as they were
// when all sixteen were part of the app (i18n/locale-loader.ts).
import { SUPPORTED_LANGUAGES } from "./types";
import { loadLanguage } from "./locale-loader";

await Promise.all(SUPPORTED_LANGUAGES.map((language) => loadLanguage(language.code)));
