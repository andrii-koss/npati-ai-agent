import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { useTranslation } from "../i18n";
import { useQueryUser } from "../query/user-context";
import { formatDate, useBillingSummary } from "./BillingPanel";
import { billingUsagePercent, formatNumber, type BillingSummary } from "./billing-api";

function limitsForChat(summary: BillingSummary) {
  const { balance, plan, codeRuns, cycle, dailyRequests } = summary;
  const credits = plan.limits.monthly_credits;
  return [
    { key: "credits", limit: credits, used: credits - Math.max(0, balance.plan), resetsAt: cycle.end },
    { key: "code", ...codeRuns },
    ...(dailyRequests ? [{ key: "daily", ...dailyRequests }] : []),
  ].filter(row => row.limit > 0 && row.used / row.limit >= 0.75);
}

function ChatLimitNotice({ user, busy }: { user: string; busy: boolean }) {
  const { t, language } = useTranslation();
  const { data, refetch } = useBillingSummary();
  const wasBusy = useRef(busy);
  const storageKey = "npati_chat_limit_notice:" + user;
  const [dismissed, setDismissed] = useState<Record<string, string>>(() => {
    try { return JSON.parse(sessionStorage.getItem(storageKey) ?? "null") ?? {}; } catch { return {}; }
  });

  useEffect(() => {
    if (wasBusy.current && !busy) void refetch({ cancelRefetch: false });
    wasBusy.current = busy;
  }, [busy, refetch]);

  if (!data) return null;
  const rows = limitsForChat(data).map(row => ({
    ...row,
    percent: billingUsagePercent(row.used, row.limit),
    signature: [data.plan.code, row.resetsAt, row.limit, row.used >= row.limit ? 100 : 75].join("|"),
  })).filter(row => dismissed[row.key] !== row.signature);
  const current = rows.sort((a, b) => b.percent - a.percent)[0];
  if (!current) return null;

  const close = () => {
    const next = { ...dismissed, ...Object.fromEntries(rows.map(row => [row.key, row.signature])) };
    setDismissed(next);
    try { sessionStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* storage unavailable */ }
  };

  const limitName = current.key === "code" ? "Npati Code" : current.key === "daily"
    ? t("billing.plan.requestsPerDay", { count: formatNumber(current.limit, language) }) : null;
  const usage = t(current.key === "credits" ? "billing.limits.chatCreditsUsed" : "billing.limits.usedPercent", { percent: current.percent });
  const status = limitName ? `${limitName} / ${usage}` : usage;
  const resetDate = current.key === "daily"
    ? new Date(current.resetsAt).toLocaleString(language, { dateStyle: "medium", timeStyle: "short" })
    : formatDate(current.resetsAt, language);
  return <aside className="chat-limit-notice-wrap">
    <div className="chat-limit-notice">
      <div className="chat-limit-notice-status" role="status">
        <div className="chat-limit-notice-label">
          <strong>{data.plan.name}</strong>
          <span title={status}>{status}</span>
        </div>
        <time dateTime={current.resetsAt}>{t("billing.limits.renews", { date: resetDate })}</time>
      </div>
      <Link className="chat-limit-notice-upgrade" to="/settings/billing">{t("billing.exhausted.upgrade")}</Link>
    </div>
    <button type="button" className="chat-limit-notice-close" aria-label={t("common.close")} title={t("common.close")} onClick={close}>
      <X size={14} aria-hidden="true" />
    </button>
  </aside>;
}

export function ChatLimitWarning({ busy }: { busy: boolean }) {
  const user = useQueryUser();
  return user === "anonymous" ? null : <ChatLimitNotice key={user} user={user} busy={busy} />;
}
