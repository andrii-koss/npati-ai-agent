import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useId } from "react";
import { useLocation } from "react-router";
import { useTranslation } from "../i18n";
import { queryKeys } from "../query/keys";
import { useQueryUser } from "../query/user-context";
import { readSettingsSnapshot, writeSettingsSnapshot } from "../settings-page-cache";
import { BillingApiError, billingApi, billingUsagePercent, formatNumber, type BillingSummary } from "./billing-api";

/** Error text for a billing error code, falling back to the generic one. */
export function useBillingErrorText() {
  const { t } = useTranslation();
  return useCallback((error: unknown) => {
    const code = error instanceof BillingApiError ? error.code : "default";
    const text = t(`billing.errors.${code}`);
    return text === `billing.errors.${code}` ? (error instanceof Error && error.message ? error.message : t("billing.errors.default")) : text;
  }, [t]);
}

export function formatDate(value: string | null | undefined, locale: string) {
  if (!value) return "";
  return new Date(value).toLocaleDateString(locale, { year: "numeric", month: "long", day: "numeric" });
}

/** The ?billing=success|failed banner after WayForPay sends the user back. */
export function PaymentReturnNotice() {
  const { t } = useTranslation();
  const location = useLocation();
  const status = new URLSearchParams(location.search).get("billing");
  if (status !== "success" && status !== "failed") return null;
  return <div className={`billing-notice ${status === "success" ? "success" : "error"}`} role="status">
    {t(status === "success" ? "billing.payment.success" : "billing.payment.failed")}
  </div>;
}

const BILLING_SUMMARY_SNAPSHOT = "billing:summary";

export function useBillingSummary() {
  const user = useQueryUser();
  const query = useQuery({
    queryKey: queryKeys.billingSummary(user),
    queryFn: async ({ signal }) => {
      const next = await billingApi.summary(signal);
      return next?.balance && next.plan?.limits && next.cycle && next.codeRuns ? next : null;
    },
    initialData: () => readSettingsSnapshot<BillingSummary>(BILLING_SUMMARY_SNAPSHOT),
    initialDataUpdatedAt: 0,
    staleTime: 0,
    retry: false,
  });

  useEffect(() => {
    if (query.data) writeSettingsSnapshot(BILLING_SUMMARY_SNAPSHOT, query.data);
  }, [query.data]);

  return query;
}

/**
 * The two plan limits, shown in the AI mode panel (Settings → AI) where the routing options used to be. One row
 * each: name, progress line and share used on top, with the renewal date below.
 * 1. the plan's credits (NPATI Auto); 2. Npati Code runs on NPATI's servers (own models count too).
 */
export function PlanLimitCards() {
  const codeTooltipId = useId();
  const { t, language } = useTranslation();
  const location = useLocation();
  const { data: summary, isPending, refetch } = useBillingSummary();

  useEffect(() => {
    if (new URLSearchParams(location.search).get("billing") !== "success") return;
    // After a payment the backend event usually lands within seconds: refresh a few times.
    void refetch({ cancelRefetch: false });
    const timers = [3000, 8000, 15000].map((delay) => window.setTimeout(() => void refetch({ cancelRefetch: false }), delay));
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [refetch, location.search]);

  if (!summary) return <div className="plan-limits" aria-busy={isPending}>
    <PaymentReturnNotice />
    {isPending && ["credits", "code"].map((key) => <div key={key} className="plan-limit-row plan-limit-placeholder" aria-hidden="true">
      <span className="plan-limit-name" />
      <span className="plan-limit-line" />
      <span className="plan-limit-used" />
      <span className="plan-limit-renewal" />
    </div>)}
  </div>;
  const { balance, plan, cycle, codeRuns, dailyRequests } = summary;
  const total = Math.max(plan.limits.monthly_credits + balance.bonus + balance.purchased, 1);
  const creditsUsed = billingUsagePercent(total - Math.max(balance.total - balance.debt, 0), total);
  const runsUsed = billingUsagePercent(codeRuns.used, codeRuns.limit);
  const rows = [
    { key: "credits", title: plan.name, date: cycle.end, used: creditsUsed },
    { key: "code", title: "Npati Code", date: codeRuns.resetsAt, used: runsUsed },
    ...(dailyRequests ? [{
      key: "daily", title: t("billing.plan.requestsPerDay", { count: formatNumber(dailyRequests.limit, language) }),
      date: dailyRequests.resetsAt,
      used: billingUsagePercent(dailyRequests.used, dailyRequests.limit),
    }] : []),
  ];

  return <div className="plan-limits">
    <PaymentReturnNotice />
    {rows.map((row) => <div key={row.key} className={`plan-limit-row ${row.used >= 100 ? "empty" : row.used >= 80 ? "warn" : ""}`}>
      <strong className="plan-limit-name">
        {row.key === "code" ? (
          <span className="plan-limit-code-label" tabIndex={0} aria-describedby={codeTooltipId}>
            {row.title}
            <span className="plan-limit-tooltip" id={codeTooltipId} role="tooltip">{t("billing.limits.codeTooltip")}</span>
          </span>
        ) : row.title}
      </strong>
      <span className="plan-limit-line" role="progressbar" aria-label={row.title} aria-valuenow={row.used} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${row.used}%` }} /></span>
      <span className="plan-limit-used">{t("billing.limits.usedPercent", { percent: row.used })}</span>
      <small className="plan-limit-renewal">{t("billing.limits.renews", { date: row.key === "daily" ? new Intl.DateTimeFormat(language, { dateStyle: "medium", timeStyle: "short" }).format(new Date(row.date)) : formatDate(row.date, language) })}</small>
    </div>)}
  </div>;
}
