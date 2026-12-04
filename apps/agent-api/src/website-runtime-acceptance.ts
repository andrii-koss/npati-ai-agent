import { chatNotice, chatNoticeCode, chatNoticeList, type CompanyChatLanguage } from "@npati/shared";
import { normalizeBrowserDiagnostic } from "../browser-qa-diagnostics.mjs";
import { browserCheckScriptBlockedNotice, browserCheckUnavailableNotice, codingResponseLanguage } from "./company-chat-i18n";
import type { CodeSessionRunInput } from "./code-session-run-executor";
import { NOT_CHECKED_SCRIPT, type BrowserQaReportResult } from "./project-browser-qa-service";
import { browserNoticeCopy } from "./website-browser-notice-i18n";

/**
 * The report's other errors (a refused form, a fixed API host, a control shown to the wrong visitor). They are not console
 * errors, so before this the repair run was told "errors: []" and the user read a heading with nothing under it.
 */
export function browserQaFindings(qa: Pick<BrowserQaReportResult, "issues" | "consoleErrors">): Array<{ message: string; fix?: string }> {
  const consoleMessages = new Set((qa.consoleErrors ?? []).map((entry) => entry.message));
  return (qa.issues ?? [])
    .filter((issue) => issue.severity === "error" && !consoleMessages.has(issue.message) && !/^\d+ browser console errors$/.test(issue.message) && !/^Local link returned/.test(issue.message))
    .slice(0, 10).map((issue) => ({ message: issue.message, ...(issue.recommendation ? { fix: issue.recommendation } : {}) }));
}

/** What the user reads when the app still breaks: the actual errors, in their language, not a report dump. */
function browserFailureMessage(diagnostics: ReturnType<typeof normalizeBrowserDiagnostic>[], brokenLinks: BrowserQaReportResult["brokenLinks"], findings: Array<{ message: string }>, language: CompanyChatLanguage): string {
  const details = [
    ...diagnostics.map(({ cause, source, line }) => [cause, source, line].filter(Boolean).join(" · ")),
    ...findings.map(({ message }) => message),
    ...brokenLinks.map(({ href }) => href),
  ].filter(Boolean);
  return chatNotice(browserNoticeCopy[language].browserFailed, chatNoticeList(details.map(detail => chatNoticeCode(detail.slice(0, 200)))));
}

/** A successful build cannot certify browser hydration or local navigation. Reference runs already have this gate. */
export async function verifyWebsiteRuntime(input: CodeSessionRunInput, result: unknown, inspect: () => Promise<BrowserQaReportResult>): Promise<unknown> {
  const run = result as { status?: string; websitePreview?: { status?: string } };
  if (run?.status !== "completed" || run.websitePreview?.status !== "running" || input.referenceImageRequired || input.readOnlyIntent || input.session.mode === "plan") return result;
  const language = codingResponseLanguage(input);
  try {
    const qa = await inspect();
    const functionalAcceptance = { status: qa.success ? "passed" : "failed", qaStatus: qa.report.status, reportId: qa.report.id,
      diagnostics: qa.consoleErrors.slice(0, 5).map(normalizeBrowserDiagnostic), brokenLinks: qa.brokenLinks.slice(0, 10), findings: browserQaFindings(qa) };
    // Passed, but a script of the page was never loaded: the user is told it was not fully verified.
    const blocked = (qa.issues ?? []).filter((issue) => issue.message.startsWith(NOT_CHECKED_SCRIPT)).map((issue) => issue.message.slice(NOT_CHECKED_SCRIPT.length));
    if (qa.success && blocked.length) {
      const answer = (run as { message?: string }).message;
      return { ...run, functionalAcceptance: { ...functionalAcceptance, status: "not_verified", blockedScripts: blocked },
        message: `${answer ? `${answer}\n\n` : ""}${browserCheckScriptBlockedNotice(language, blocked)}` };
    }
    return qa.success ? { ...run, functionalAcceptance } : { ...run, status: "failed", reason: "website_preview_qa_failed", functionalAcceptance,
      message: browserFailureMessage(functionalAcceptance.diagnostics, functionalAcceptance.brokenLinks, functionalAcceptance.findings, language) };
  } catch (error) {
    console.warn(`[website-qa] browser check unavailable: ${error instanceof Error ? error.message : String(error)}`);
    const answer = (run as { message?: string }).message;
    return { ...run, functionalAcceptance: { status: "blocked" },
      message: `${answer ? `${answer}\n\n` : ""}${browserCheckUnavailableNotice(language)}` };
  }
}
