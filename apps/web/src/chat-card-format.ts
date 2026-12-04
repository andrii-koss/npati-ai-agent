// Match the subject in the draft's language, which may differ from the interface language.
const subjectLine = /^(?:Subject|Тема|Betreff|Objet|Asunto|Oggetto|Temat|Assunto|Onderwerp|Konu|主题|主旨|件名|제목|الموضوع|विषय)[^\S\r\n]*[:：][^\S\r\n]*\S[^\r\n]*$/iu;
const blockMarkdown = /^(?:#{1,6}\s|[-+*•]\s|\d+[.)]\s|>|\||`{3}|~{3})/mu;
const detailLabel = /^[\p{L}\p{M}][^:：*_`\[\]\n]{0,75}[:：](?=\s*\S)/u;

export function formatCardDraft(markdown: string): string {
  const paragraphs = markdown.trim().split(/\r?\n(?:[^\S\r\n]*\r?\n)+/);
  const [subject = "", greeting = "", intro = ""] = paragraphs;
  if (!subjectLine.test(subject)) return markdown;

  const styledSubject = `**${subject}**`;
  if (/\*\*|__/.test(subject)) return markdown;

  // Only group the body of a plain status letter with a greeting, brief intro, and signature.
  // Ordinary letters and drafts with their own Markdown keep their paragraph structure.
  const signature = paragraphs.at(-1) ?? "";
  const details = paragraphs.slice(3, -1);
  const labeledDetails = details.filter((detail) => detailLabel.test(detail));
  if (greeting.length <= 80 && intro.length <= 180 && /^[^\n]{1,60}[,，]\r?\n[^\n]{1,80}$/u.test(signature)
    && details.length >= 3 && labeledDetails.length >= 2 && !blockMarkdown.test(markdown)
    && details.every((detail) => detail.length >= 65 && !/[\n*_]/.test(detail))) {
    const list = details.map((detail) => `- ${detail.replace(detailLabel, "**$&**")}`).join("\n");
    return [styledSubject, greeting, intro, list, signature].join("\n\n");
  }

  return [styledSubject, ...paragraphs.slice(1)].join("\n\n");
}
