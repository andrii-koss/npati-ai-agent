export function chatNotice(title: string, ...sections: string[]): string {
  return [`**${title}**`, ...sections.filter(Boolean)].join("\n\n");
}

export function chatNoticeList(items: readonly string[]): string {
  return items.filter(Boolean).map(item => `- ${item.replace(/\s*\r?\n\s*/g, " ")}`).join("\n");
}

export function chatNoticeCode(value: string): string {
  return "`" + value.replace(/[\r\n`]+/g, " ").trim() + "`";
}

/** The original English message may still be stored in chat history and development traces. */
export function readLegacyCodeRunPlanLimit(text: string) {
  const match = /^You have used all (\d+) Npati Code runs of your plan this month\. Upgrade your plan or wait until (\d{4}-\d{2}-\d{2})\.$/u.exec(text.trim());
  if (!match) return;
  const limit = Number(match[1]);
  const reset = new Date(`${match[2]}T00:00:00Z`);
  return Number.isSafeInteger(limit) && Number.isFinite(reset.getTime()) ? { limit, reset } : undefined;
}
