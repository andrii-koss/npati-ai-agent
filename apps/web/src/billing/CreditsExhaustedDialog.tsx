import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { useTranslation } from "../i18n";
import { onCreditsExhausted, type CreditsExhaustedDetail } from "./billing-api";
import { formatDate } from "./BillingPanel";

/**
 * The "Credits" dialog: opens anywhere in the app when an API answers 402 CREDITS_EXHAUSTED (reportBillingError).
 * Free sees Upgrade and Use my own model only — Free cannot buy credits.
 */
export function CreditsExhaustedDialog() {
  const { t, language } = useTranslation();
  const navigate = useNavigate();
  const [detail, setDetail] = useState<CreditsExhaustedDetail | null>(null);

  useEffect(() => onCreditsExhausted(setDetail), []);
  useEffect(() => {
    if (!detail) return undefined;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setDetail(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [detail]);

  if (!detail) return null;
  const go = (to: string) => { setDetail(null); navigate(to); };
  const free = detail.planCode === "free";

  return <div className="billing-dialog-backdrop" onClick={() => setDetail(null)}>
    <div className="billing-dialog" role="dialog" aria-modal="true" aria-labelledby="credits-dialog-title" onClick={(event) => event.stopPropagation()}>
      <h2 id="credits-dialog-title">{t("billing.exhausted.title")}</h2>
      <p>{free ? t("billing.exhausted.descFree") : t("billing.exhausted.desc")}</p>
      {free && detail.creditCycleEnd && <p className="billing-policy">{t("billing.exhausted.resets", { date: formatDate(detail.creditCycleEnd, language) })}</p>}
      <div className="billing-actions">
        {detail.actions.includes("buy_credits") && <button className="billing-button primary" onClick={() => go("/settings/billing#credits")}>{t("billing.exhausted.buy")}</button>}
        {detail.actions.includes("auto_reload") && <button className="billing-button" onClick={() => go("/settings/billing#auto-reload")}>{t("billing.exhausted.autoReload")}</button>}
        <button className={`billing-button ${free ? "primary" : ""}`} onClick={() => go("/settings/billing")}>{t("billing.exhausted.upgrade")}</button>
        <button className="billing-button" onClick={() => go("/settings/ai")}>{t("billing.exhausted.useOwn")}</button>
        <button className="billing-button" onClick={() => setDetail(null)}>{t("billing.exhausted.close")}</button>
      </div>
    </div>
  </div>;
}
