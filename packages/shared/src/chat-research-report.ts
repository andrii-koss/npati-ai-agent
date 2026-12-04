import type { CompanyChatLanguage } from "./chat-language";

export const researchSourceLabels: Readonly<Record<CompanyChatLanguage, string>> = {
  en: "Sources", uk: "Джерела", ru: "Источники", fr: "Sources", de: "Quellen", es: "Fuentes", it: "Fonti",
  pl: "Źródła", pt: "Fontes", nl: "Bronnen", tr: "Kaynaklar", zh: "来源", ja: "出典", ko: "출처", ar: "المصادر", hi: "स्रोत",
};

const briefReportLabels = [
  /\b(?:short|brief|quick|concise)\s+(?:report|summary|overview)\b/iu,
  /коротк\p{L}*\s+(?:звіт|звід|огляд|резюме|зведення)/iu,
  /кратк\p{L}*\s+(?:отч[её]т|обзор|сводк|резюме)/iu,
  /(?:bref|court)\s+(?:résumé|rapport|aperçu)|(?:résumé|rapport|aperçu)\s+(?:bref|court)/iu,
  /kurz(?:bericht|(?:en|e|es|er)?\s+(?:bericht|überblick|zusammenfassung))/iu,
  /(?:resumen|informe|descripción)\s+(?:breve|cort[oa])|breve\s+(?:resumen|informe|descripción)/iu,
  /breve\s+(?:resoconto|rapporto|riassunto|riepilogo|relazione|panoramica|resumo|relatório)|(?:resumo|relatório)\s+(?:breve|curto)/iu,
  /krótk\p{L}*\s+(?:raport|podsumowanie|opis|notatkę)/iu,
  /(?:kort|beknopt)e?\s+(?:verslag|rapport|overzicht|samenvatting)/iu,
  /kısa\s+(?:bir\s+)?(?:özet|rapor|açıklama)/iu,
  /(?:简短|简要|简单)(?:的)?\s*(?:报告|摘要|介绍|说明|概述)/u,
  /(?:短い|簡単な|簡潔な)\s*(?:レポート|報告|概要|要約)/u,
  /(?:짧은|간단한|간략한)\s*(?:보고서|요약|개요)/u,
  /(?:تقرير|ملخص|وصف)\p{M}*ا?\p{M}*\s+(?:موجز|مختصر|قصير)|نبذة\s+(?:موجزة|مختصرة|قصيرة)/u,
  /(?:संक्षिप्त|छोटी|छोटा)\s+(?:रिपोर्ट|सारांश|विवरण)/u,
];

export function isBriefReportLabel(value: string) {
  return briefReportLabels.some(label => label.test(value));
}

const labeledParagraph = /^([\p{L}\p{M}][\p{L}\p{M}\p{N} ’'/-]{0,55})(:[ \t]+|：[ \t]*)(.+)$/u;

/** Preserve the model's prose and citations while making consecutive labeled sections scannable. */
export function formatResearchReportSections(content: string): string {
  const paragraphs = content.split(/(?:\r?\n[ \t]*){2,}/u);
  const labels = paragraphs.map(paragraph => labeledParagraph.exec(paragraph.trim()));
  if (!labels.some((label, index) => label && labels[index + 1])) return content;
  const sections = paragraphs.map((paragraph, index) => {
    const match = labels[index];
    if (!match) return paragraph;
    const previousLabeled = labels[index - 1];
    const nextLabeled = labels[index + 1];
    if (!previousLabeled && !nextLabeled) return paragraph;
    return (previousLabeled ? "- " : "") + "**" + match[1] + match[2]!.trim() + "** " + match[3];
  });
  return sections.map((section, index) => {
    if (index === 0) return section;
    const separator = section.startsWith("- **") && sections[index - 1]!.startsWith("- **") ? "\n" : "\n\n";
    return separator + section;
  }).join("");
}

export function formatResearchReport(content: string): string {
  const existingCard = /^```(?:card|artifact)(?::[^\r\n]*)?[ \t]*\r?\n((?:(?!^```)[\s\S])*?)\r?\n```[ \t]*(?=\r?\n|$)/gimu;
  return formatResearchReportSections(content.replace(existingCard, (_card, body: string) => body.trim()));
}
