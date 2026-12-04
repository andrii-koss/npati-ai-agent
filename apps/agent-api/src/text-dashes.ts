/**
 * Text without long dashes (em and en dash): the product writes a plain hyphen. A range keeps its tight form ("2-5"),
 * a dash that starts a line becomes a list hyphen, and any other becomes " - ".
 */
export function withoutLongDashes(text: string): string {
  if (!/[–—]/u.test(text)) return text;
  return text
    .replace(/(\d)[ \t]*[–—][ \t]*(?=\d)/gu, "$1-")
    .replace(/^([ \t]*)[–—][ \t]*/gmu, "$1- ")
    .replace(/[ \t]*[–—]+[ \t]*/gu, " - ");
}
