import { describe, expect, it } from "vitest";
import type { CodeSession } from "@npati/workspace";
import { buildSystemPrompt, SYSTEM_PROMPT_DATA_BOUNDARY } from "../apps/agent-api/src/coding-agent-runner-prompt";
import { CODING_RESPONSE_STYLE, CODING_RESPONSE_PUNCTUATION } from "../apps/agent-api/src/coding-response-style";
import { REVIEW_RULES } from "../apps/agent-api/src/code-self-review-parser";
import { selfReviewUnresolvedNotice, type SelfReviewFinding, type SelfReviewVerdict } from "../apps/agent-api/src/code-self-review";
import { selfReviewFindingsNotice, type CompanyChatLanguage } from "../apps/agent-api/src/company-chat-i18n";
import { formatCodingSummary } from "../apps/agent-api/src/coding-summary-format";
import { CodeSessionRunExecutor, type CodeSessionRunInput } from "../apps/agent-api/src/code-session-run-executor";
import { CodeRunCancellationRegistry } from "../apps/agent-api/src/code-run-cancellation";

function verdict(findings: SelfReviewFinding[]): SelfReviewVerdict {
  return {
    schemaVersion: 1, status: "unresolved", ran: true,
    findings, unresolved: findings, blocking: findings.filter(f => f.blocking).length,
    iterationsUsed: 1, maxIterations: 1, fixApplied: true,
    reviewHash: "sha256:test", rejectedFindings: 0, reviewRuns: 1,
    inputs: { originalGoal: true, approvedPlan: false, finalDiff: true, changedFiles: 1, verification: true, testIntegrity: true },
  };
}

const finding: SelfReviewFinding = {
  id: "R-1", category: "correctness", severity: "high", file: "script.js",
  reason: "Після виходу кнопка залишається з підписом «Акаунт». Повторний вхід недоступний без перезавантаження.",
  suggested_fix: "Call renderAccount after clearing the session.", blocking: true,
};

describe("coding response presentation", () => {
  it("formats the real Astro reply at the run boundary, preserving the source paths and pending checks", async () => {
    const reply = "Готово: мінімалістичний блог на Astro з головною сторінкою списку статей, окремими сторінками постів та розділом «Про блог». Дизайн стриманий — один шрифт, тонкі лінії, вузька колонка тексту й адаптивна верстка. Статті зберігаються у `src/data/posts.ts`, сторінки постів генеруються динамічно через `[slug].astro`; база даних не потрібна. Фінальну збірку й перевірку виконує система.";
    const runner = { run: async () => ({ status: "completed", message: reply, summary: { filesChanged: ["src/data/posts.ts"] } }) };
    const executor = new CodeSessionRunExecutor({ runner, control: new CodeRunCancellationRegistry() });
    const input = { ctx: {}, session: { id: "astro", mode: "auto" }, responseLanguage: "uk", prompt: "Створи блог на Astro", requireImplementation: true, cancelRequested: () => false } as CodeSessionRunInput;
    const outcome = await executor.execute(input);
    expect(outcome.terminalStatus).toBe("completed");
    expect(outcome.result).toMatchObject({ message: [
      "**Готово: мінімалістичний блог на Astro з головною сторінкою списку статей, окремими сторінками постів та розділом «Про блог».**",
      "",
      "- **Дизайн стриманий** — один шрифт, тонкі лінії, вузька колонка тексту й адаптивна верстка.",
      "- Статті зберігаються у `src/data/posts.ts`, сторінки постів генеруються динамічно через `[slug].astro`; база даних не потрібна.",
      "- Фінальну збірку й перевірку виконує система.",
    ].join("\n") });
    expect((await executor.execute({ ...input, prompt: "Створи блог на Astro та підсумуй одним абзацом" })).result).toMatchObject({ message: reply });
    expect((await executor.execute({ ...input, readOnlyIntent: true })).result).toMatchObject({ message: reply });
  });

  it("segments localized summaries and leaves existing Markdown, code and unrelated sections intact", () => {
    const japanese = "ブログを作成しました。記事は `src/posts.ts` にあります。ビルドは実行待ちです。";
    expect(formatCodingSummary(japanese, "ja")).toBe("**ブログを作成しました。**\n\n- 記事は `src/posts.ts` にあります。\n- ビルドは実行待ちです。");
    const english = "Updated `src/page.tsx`. See https://example.test/design. The checks are pending.";
    expect(formatCodingSummary(english + "\n\n> System note.", "en")).toBe("**Updated** `src/page.tsx`.\n\n- See https://example.test/design.\n- The checks are pending.\n\n> System note.");
    expect(formatCodingSummary("```txt\n" + english + "\n```", "en")).toBe("```txt\n" + english + "\n```");
    expect(formatCodingSummary("**Updated.**\n\n- Result one. Result two. Result three.", "en")).toBe("**Updated.**\n\n- Result one. Result two. Result three.");
  });

  it("keeps inline emphasis and links together when laying out a finished implementation report", () => {
    const report = "**Готово: особистий блог з шістьма статтями, пошуком, фільтрами та формою зв'язку.** Зроблено на чистому HTML/CSS/JS. **Синтаксис перевірено.** Деталі в [документації](https://example.test/guide.v2) та `app.js`.";
    const formatted = [
      "**Готово: особистий блог з шістьма статтями, пошуком, фільтрами та формою зв'язку.**",
      "",
      "- Зроблено на чистому HTML/CSS/JS.",
      "- **Синтаксис перевірено.**",
      "- Деталі в [документації](https://example.test/guide.v2) та `app.js`.",
    ].join("\n");
    expect(formatCodingSummary(report, "uk")).toBe(formatted);
    expect(formatCodingSummary(formatted, "uk")).toBe(formatted);
    expect(formatCodingSummary(report, "uk", "Створи блог і підсумуй одним абзацом")).toBe(report);
  });

  const summaries = {
    en: ["The blog is ready.", "Search is enabled.", "The build passed."],
    uk: ["Блог готовий.", "Пошук увімкнено.", "Збірку перевірено."],
    ru: ["Блог готов.", "Поиск включён.", "Сборка проверена."],
    de: ["Der Blog ist fertig.", "Die Suche ist aktiv.", "Der Build wurde geprüft."],
    fr: ["Le blog est prêt.", "La recherche est active.", "La compilation a réussi."],
    es: ["El blog está listo.", "La búsqueda está activa.", "La compilación terminó."],
    it: ["Il blog è pronto.", "La ricerca è attiva.", "La compilazione è riuscita."],
    pl: ["Blog jest gotowy.", "Wyszukiwanie jest aktywne.", "Kompilacja się powiodła."],
    pt: ["O blog está pronto.", "A pesquisa está ativa.", "A compilação foi concluída."],
    nl: ["De blog is klaar.", "Zoeken is ingeschakeld.", "De build is geslaagd."],
    tr: ["Blog hazır.", "Arama etkin.", "Derleme tamamlandı."],
    zh: ["博客已完成。", "搜索已启用。", "构建已通过。"],
    ja: ["ブログが完成しました。", "検索機能を追加しました。", "ビルドが成功しました。"],
    ko: ["블로그가 완성되었습니다.", "검색이 활성화되었습니다.", "빌드가 완료되었습니다."],
    ar: ["المدونة جاهزة.", "البحث مفعّل.", "اكتمل البناء."],
    hi: ["ब्लॉग तैयार है।", "खोज चालू है।", "बिल्ड पूरा हुआ।"],
  } satisfies Record<CompanyChatLanguage, [string, string, string]>;

  it.each(Object.keys(summaries) as CompanyChatLanguage[])("formats a bold-led one-paragraph summary in %s", (language) => {
    const [title, ...bullets] = summaries[language];
    const separator = language === "zh" || language === "ja" ? "" : " ";
    expect(formatCodingSummary([`**${title}**`, ...bullets].join(separator), language)).toBe(`**${title}**\n\n- ${bullets.join("\n- ")}`);
  });

  it("forbids long dash punctuation in both coding answers and review findings", () => {
    expect(CODING_RESPONSE_STYLE).toContain(CODING_RESPONSE_PUNCTUATION);
    expect(REVIEW_RULES).toContain(CODING_RESPONSE_PUNCTUATION);
    expect(CODING_RESPONSE_PUNCTUATION).toContain("never an em dash or en dash");
  });

  it("places localized, concise Markdown guidance in the instruction prefix", () => {
    const prompt = buildSystemPrompt({
      session: { mode: "auto" } as CodeSession, tools: [],
      environment: { os: "linux", cwd: "/project", date: "2026-11-11" },
      limits: { maxStepsPerRun: 10, maxRunMinutes: 5 },
    });
    expect(prompt.indexOf(CODING_RESPONSE_STYLE)).toBeLessThan(prompt.indexOf(SYSTEM_PROMPT_DATA_BOUNDARY));
    expect(CODING_RESPONSE_STYLE).toContain("checks actually completed");
    expect(CODING_RESPONSE_STYLE).toContain("Keep unresolved problems visible");
    expect(CODING_RESPONSE_STYLE).toContain("explicit user formatting requirements");
  });

  it("separates the warning from readable findings without losing evidence", () => {
    const notice = selfReviewUnresolvedNotice(verdict([finding, { ...finding, id: "R-2", file: "account.js", reason: "Second concrete issue." }]), "Виправ сайт");
    // V6 step 15 (D15-05): the heading carries no warning emoji.
    expect(notice).toMatch(/^\*\*[^\n⚠]+\*\*\n\n- \*\*script\.js\*\*:/);
    expect(notice).toContain(finding.reason);
    expect(notice).toContain("\n\n- **account.js**: Second concrete issue.");
    expect(notice).not.toContain("correctness (");
    expect(notice).not.toContain(finding.suggested_fix);
  });

  it("escapes filename markup while retaining the unresolved warning", () => {
    const notice = selfReviewUnresolvedNotice(verdict([{ ...finding, file: "my_[file]*.js" }]), "Fix the site");
    expect(notice).toContain("**my\\_\\[file\\]\\*.js**");
    expect(notice).toContain(finding.reason);
  });

  it("keeps localized warnings and list separation for every interface language", () => {
    const languages: CompanyChatLanguage[] = ["en", "uk", "ru", "de", "fr", "es", "it", "pl", "pt", "nl", "tr", "zh", "ja", "ko", "ar", "hi"];
    for (const language of languages) {
      const notice = selfReviewFindingsNotice(language, "- **script.js**: Evidence preserved.");
      expect(notice).toMatch(/^\*\*[^\n⚠]+\*\*\n\n- \*\*script\.js\*\*: Evidence preserved\.$/);
      expect(notice).not.toContain("undefined");
    }
  });
});
