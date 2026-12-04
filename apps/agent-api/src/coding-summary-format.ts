import type { CompanyChatLanguage } from "@npati/shared";

const explicitProse = /\b(?:one paragraph|single paragraph|plain text|no (?:markdown|bullets|lists)|without (?:markdown|bullets|lists)|un (?:seul paragraphe|solo párrafo|solo paragrafo)|sem (?:markdown|listas)|senza (?:markdown|elenchi)|sin (?:markdown|listas)|ohne (?:markdown|aufzählung)|bez (?:markdown|listy)|zonder (?:markdown|opsomming)|tek paragraf)\b|одним абзац|суцільним текстом|сплошным текстом|без\s+(?:списк|маркерів|розмітк|разметк|markdown)|不要(?:使用)?(?:列表|项目符号)|一段落で|箇条書きにしない|한 문단으로|글머리 기호 없이|فقرة واحدة|بدون قوائم|एक पैराग्राफ|बिना सूची/iu;
const markdownBlock = /^(?: {4}|\t|\s*(?:[*+\-•]\s|\d+[.)]\s|#{1,6}[ \t]|>|\||```|~~~|\[\[|[<{]))/mu;
const inlineMarkup = /(`+[^`\r\n]+`+|\[[^\]\r\n]+\]\([^\s)]+\)|\*\*[^*\r\n]+\*\*|__[^_\r\n]+__|https?:\/\/[^\s<>]+[^\s<>.,!?;:。！？)])/gu;
const strongSentenceEnd = /(\p{Sentence_Terminal}+[\p{Pe}\p{Pf}"']*)(?:\*\*|__)$/u;
const sourceLabel = /^([\p{L}\p{M}]+(?:[ \t]+[\p{L}\p{M}]+){0,3})(:(?=[ \t])|：|(?=[ \t]+[-–—][ \t]+))[ \t]*(.+)$/u;

/** Give flat implementation summaries the standard chat layout without rewriting the model's prose. */
export function formatCodingSummary(content: string, language: CompanyChatLanguage, userRequest = ""): string {
  if (explicitProse.test(userRequest)) return content;
  const firstParagraph = content.match(/^[^\S\r\n]*\S[\s\S]*?(?=\r?\n[ \t]*\r?\n|$)/u)?.[0];
  if (!firstParagraph || markdownBlock.test(firstParagraph) || /\r?\n/u.test(firstParagraph)) return content;

  // Keep code, links and emphasis together without changing offsets. Closing bold markers after sentence
  // punctuation stand in as closing punctuation so the segmenter keeps them with that sentence.
  const masked = firstParagraph.replace(inlineMarkup, span => {
    const ending = span.startsWith("**") || span.startsWith("__") ? span.match(strongSentenceEnd)?.[1] : undefined;
    return ending ? "X".repeat(span.length - ending.length - 2) + ending + "))" : "X".repeat(span.length);
  });
  const sentences = Array.from(new Intl.Segmenter(language, { granularity: "sentence" }).segment(masked), ({ index, segment }) =>
    firstParagraph.slice(index, index + segment.length).trim()).filter(Boolean);
  if (sentences.length < 3) return content;

  const [headline, ...details] = sentences as [string, ...string[]];
  // The chat's inline renderer treats bold spans as plain text. Leave code and links in their own spans.
  const title = headline.split(inlineMarkup)
    .map((part, index) => index % 2 === 0 && /\p{L}/u.test(part) ? part.replace(/\S(?:[\s\S]*\S)?/u, "**$&**") : part).join("");
  const bullets = details.map(detail => "- " + detail.replace(sourceLabel, "**$1$2** $3"));
  return `${title}\n\n${bullets.join("\n")}${content.slice(firstParagraph.length)}`;
}
