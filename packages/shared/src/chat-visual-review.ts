import type { CompanyChatLanguage } from "./chat-language";

interface VisualReviewCopy {
  passed: string;
  failed: string;
  blocked: string;
  major: string;
  minor: string;
  reason: string;
  business: string;
}

const visualReviewCopy: Record<CompanyChatLanguage, VisualReviewCopy> = {
  en: {
    passed: "Preview is running and the visual reference check passed.", failed: "The visual reference check failed.", blocked: "The visual reference check could not be completed.",
    major: "Significant differences", minor: "Minor differences", reason: "Reason", business: "Business features need separate scenario checks.",
  },
  uk: {
    passed: "Попередній перегляд (Preview) працює. Візуальну перевірку за референсом пройдено.", failed: "Візуальну перевірку за референсом не пройдено.", blocked: "Не вдалося завершити візуальну перевірку за референсом.",
    major: "Суттєві відмінності", minor: "Дрібні відмінності", reason: "Причина", business: "Бізнес-функції потребують окремих сценарних перевірок.",
  },
  ru: {
    passed: "Предпросмотр работает. Визуальная проверка по референсу пройдена.", failed: "Визуальная проверка по референсу не пройдена.", blocked: "Не удалось завершить визуальную проверку по референсу.",
    major: "Существенные отличия", minor: "Незначительные отличия", reason: "Причина", business: "Бизнес-функции требуют отдельных сценарных проверок.",
  },
  de: {
    passed: "Die Vorschau läuft und der visuelle Vergleich mit der Vorlage war erfolgreich.", failed: "Der visuelle Vergleich mit der Vorlage ist fehlgeschlagen.", blocked: "Der visuelle Vergleich mit der Vorlage konnte nicht abgeschlossen werden.",
    major: "Wesentliche Abweichungen", minor: "Kleine Abweichungen", reason: "Grund", business: "Die Geschäftsfunktionen müssen anhand separater Szenarien geprüft werden.",
  },
  fr: {
    passed: "L’aperçu fonctionne et la comparaison visuelle avec la référence a réussi.", failed: "La comparaison visuelle avec la référence a échoué.", blocked: "La comparaison visuelle avec la référence n’a pas pu être menée à terme.",
    major: "Écarts importants", minor: "Écarts mineurs", reason: "Cause", business: "Les fonctionnalités métier doivent être vérifiées à l’aide de scénarios distincts.",
  },
  es: {
    passed: "La vista previa funciona y ha superado la comparación visual con la referencia.", failed: "La comparación visual con la referencia no se ha superado.", blocked: "No se pudo completar la comparación visual con la referencia.",
    major: "Diferencias importantes", minor: "Diferencias menores", reason: "Motivo", business: "Las funciones de negocio requieren pruebas con escenarios específicos.",
  },
  it: {
    passed: "L’anteprima funziona e il confronto visivo con il riferimento è stato superato.", failed: "Il confronto visivo con il riferimento non è stato superato.", blocked: "Non è stato possibile completare il confronto visivo con il riferimento.",
    major: "Differenze rilevanti", minor: "Differenze minori", reason: "Motivo", business: "Le funzionalità aziendali richiedono verifiche con scenari dedicati.",
  },
  pl: {
    passed: "Podgląd działa, a porównanie z wzorcem wizualnym zakończyło się pomyślnie.", failed: "Porównanie z wzorcem wizualnym dało wynik negatywny.", blocked: "Nie udało się ukończyć porównania z wzorcem wizualnym.",
    major: "Istotne różnice", minor: "Drobne różnice", reason: "Przyczyna", business: "Funkcje biznesowe wymagają testów z osobnymi scenariuszami.",
  },
  pt: {
    passed: "A pré-visualização funciona e passou na comparação visual com a referência.", failed: "A comparação visual com a referência falhou.", blocked: "Não foi possível concluir a comparação visual com a referência.",
    major: "Diferenças significativas", minor: "Diferenças menores", reason: "Motivo", business: "As funcionalidades de negócio exigem testes com cenários específicos.",
  },
  nl: {
    passed: "De preview werkt en de visuele vergelijking met het voorbeeld is geslaagd.", failed: "De visuele vergelijking met het voorbeeld is mislukt.", blocked: "De visuele vergelijking met het voorbeeld kon niet worden afgerond.",
    major: "Belangrijke verschillen", minor: "Kleine verschillen", reason: "Reden", business: "De bedrijfsfuncties moeten met aparte scenario’s worden getest.",
  },
  tr: {
    passed: "Önizleme çalışıyor ve referansla yapılan görsel karşılaştırma başarılı.", failed: "Referansla yapılan görsel karşılaştırma başarısız oldu.", blocked: "Referansla yapılan görsel karşılaştırma tamamlanamadı.",
    major: "Önemli farklar", minor: "Küçük farklar", reason: "Neden", business: "İşlevlerin ayrı iş senaryolarıyla test edilmesi gerekiyor.",
  },
  zh: {
    passed: "预览运行正常，且已通过与参考设计的视觉比对。", failed: "未通过与参考设计的视觉比对。", blocked: "未能完成与参考设计的视觉比对。",
    major: "主要差异", minor: "细微差异", reason: "原因", business: "业务功能需要通过独立的场景测试来验证。",
  },
  ja: {
    passed: "プレビューは正常に動作し、参考デザインとの比較チェックに合格しました。", failed: "参考デザインとの比較チェックに合格しませんでした。", blocked: "参考デザインとの比較チェックを完了できませんでした。",
    major: "大きな差異", minor: "軽微な差異", reason: "理由", business: "業務機能は、別途シナリオに沿って検証する必要があります。",
  },
  ko: {
    passed: "미리보기가 작동하며 참고 디자인과의 시각적 비교를 통과했습니다.", failed: "참고 디자인과의 시각적 비교를 통과하지 못했습니다.", blocked: "참고 디자인과의 시각적 비교를 완료하지 못했습니다.",
    major: "주요 차이점", minor: "사소한 차이점", reason: "이유", business: "비즈니스 기능은 별도의 시나리오로 검증해야 합니다.",
  },
  ar: {
    passed: "المعاينة تعمل واجتازت المقارنة البصرية مع التصميم المرجعي.", failed: "لم تجتز المعاينة المقارنة البصرية مع التصميم المرجعي.", blocked: "تعذّر إكمال المقارنة البصرية مع التصميم المرجعي.",
    major: "فروق جوهرية", minor: "فروق طفيفة", reason: "السبب", business: "تحتاج وظائف العمل إلى اختبارات منفصلة تستند إلى سيناريوهات استخدام.",
  },
  hi: {
    passed: "प्रीव्यू काम कर रहा है और संदर्भ डिज़ाइन से उसकी दृश्य तुलना सफल रही।", failed: "संदर्भ डिज़ाइन से दृश्य तुलना सफल नहीं रही।", blocked: "संदर्भ डिज़ाइन से दृश्य तुलना पूरी नहीं हो सकी।",
    major: "महत्वपूर्ण अंतर", minor: "मामूली अंतर", reason: "कारण", business: "व्यावसायिक सुविधाओं की जाँच अलग-अलग उपयोग परिदृश्यों में करनी होगी।",
  },
};

const untranslatedFindings: Record<CompanyChatLanguage, string> = {
  en: "Some findings could not be displayed in the chat language.",
  uk: "Частину висновків не вдалося відобразити мовою чату.",
  ru: "Часть выводов не удалось отобразить на языке чата.",
  de: "Einige Befunde konnten nicht in der Chatsprache angezeigt werden.",
  fr: "Certains constats n’ont pas pu être affichés dans la langue de la conversation.",
  es: "Algunos hallazgos no se pudieron mostrar en el idioma del chat.",
  it: "Non è stato possibile mostrare alcuni risultati nella lingua della chat.",
  pl: "Nie udało się wyświetlić części ustaleń w języku rozmowy.",
  pt: "Não foi possível mostrar algumas observações no idioma da conversa.",
  nl: "Sommige bevindingen konden niet in de taal van het gesprek worden getoond.",
  tr: "Bazı bulgular sohbet dilinde gösterilemedi.",
  zh: "部分发现无法以对话语言显示。",
  ja: "一部の指摘をチャットの言語で表示できませんでした。",
  ko: "일부 결과를 채팅 언어로 표시할 수 없었습니다.",
  ar: "تعذّر عرض بعض الملاحظات بلغة المحادثة.",
  hi: "कुछ निष्कर्ष चैट की भाषा में नहीं दिखाए जा सके।",
};

export function formatVisualReviewNotice(language: CompanyChatLanguage, review: {
  status: "passed" | "failed" | "blocked";
  differences: readonly string[];
  minorDifferences?: readonly string[];
  incompleteTranslation?: boolean;
}): string {
  const copy = visualReviewCopy[language];
  const sections = [`**${copy[review.status]}**`];
  const appendFindings = (label: string, findings: readonly string[]) => {
    const bullets = findings.map(finding => finding.replace(/\s*\r?\n\s*/g, " ").trim()).filter(Boolean);
    if (bullets.length) sections.push(`**${label}**\n${bullets.map(bullet => `- ${bullet}`).join("\n")}`);
  };

  appendFindings(review.status === "blocked" ? copy.reason : copy.major, review.differences);
  appendFindings(copy.minor, review.minorDifferences ?? []);
  if (review.incompleteTranslation) sections.push(`> ${untranslatedFindings[language]}`);
  if (review.status === "passed") sections.push(`> ${copy.business}`);
  return sections.join("\n\n");
}

// Older releases saved the success notice as one line and emitted it only in these two languages.
const savedSuccessNotices = [
  { language: "uk", summary: "Preview працює; візуальна перевірка референсу пройшла. Бізнес-функції потребують окремих сценарних перевірок.", findingsPrefix: " Дрібні відмінності: " },
  { language: "en", summary: "Preview and visual reference acceptance passed. Business behavior requires separate scenario checks.", findingsPrefix: " Minor differences: " },
] as const;

export function formatSavedVisualReviewLine(line: string): string | undefined {
  const saved = savedSuccessNotices.find(({ summary, findingsPrefix }) => line === summary || line.startsWith(summary + findingsPrefix));
  if (!saved) return undefined;
  const findings = line.slice(saved.summary.length + saved.findingsPrefix.length);
  return formatVisualReviewNotice(saved.language, { status: "passed", differences: [], minorDifferences: findings.split("; ") });
}
