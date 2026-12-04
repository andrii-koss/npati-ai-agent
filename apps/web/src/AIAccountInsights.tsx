import type { AccountUsage, Model, ModelHealthState, ProviderModelHealth } from "./ai-marketplace-types";
import { useTranslation } from "./i18n";

const number = (value: number) => new Intl.NumberFormat("en-US").format(value);
/** 15827118 → "15.8M", so a large count fits the tile; the full value is in the tile's tooltip. */
const compact = (value: number) => new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(value);

function Tile({ value, label, title }: { value: string; label: string; title: string }) {
  return <div title={title}><strong>{value}</strong><span>{label}</span></div>;
}

/**
 * Usage for this account?s own provider key. Cost covers priced requests; requests to models
 * without a price are counted in the cost tile's tooltip instead of being shown as $0.
 */
export function AccountUsageTiles({ usage }: { usage: AccountUsage | null }) {
  const { t } = useTranslation();
  if (!usage?.available) return null;
  const { month } = usage;
  const today = usage.today.requests ?? 0, week = usage.week.requests ?? 0;
  const cost = month.costUsd > 0 ? `$${month.costUsd.toFixed(2)}${month.unpricedRequests > 0 ? "+" : ""}` : month.unpricedRequests > 0 ? "—" : "$0.00";
  const costTitle = month.unpricedRequests > 0
    ? `${month.costUsd > 0 ? `$${month.costUsd.toFixed(4)} · ` : ""}${t("aiMarketplace.usage.unpriced", { count: number(month.unpricedRequests) })}`
    : `$${month.costUsd.toFixed(4)}`;
  return <section className="overview-grid">
    <Tile value={compact(today)} title={number(today)} label={t("aiMarketplace.usage.requestsToday")} />
    <Tile value={compact(week)} title={number(week)} label={t("aiMarketplace.usage.requestsWeek")} />
    <Tile value={compact(month.totalTokens)} title={number(month.totalTokens)} label={t("aiMarketplace.usage.tokensMonth")} />
    <Tile value={cost} title={costTitle} label={t("aiMarketplace.usage.costMonth")} />
  </section>;
}

const HEALTH_KEY: Record<ModelHealthState, "healthy" | "degraded" | "rateLimited" | "modelLocked" | "authFailed" | "providerDown" | "connectionBlocked" | "unknown"> = {
  healthy: "healthy", degraded: "degraded", rate_limited: "rateLimited", model_locked: "modelLocked",
  auth_failed: "authFailed", provider_down: "providerDown", connection_blocked: "connectionBlocked", unknown: "unknown",
};
const HEALTH_TONE: Record<ModelHealthState, string> = {
  healthy: "connected", degraded: "pending", rate_limited: "pending", model_locked: "pending", unknown: "neutral",
  auth_failed: "red", provider_down: "red", connection_blocked: "red",
};

/** The live state of an added model: its own entry, else its provider's connection state. */
export function modelHealthState(health: ProviderModelHealth[], model: Pick<Model, "id" | "upstreamId" | "providerId">): ModelHealthState | undefined {
  const provider = health.find((item) => item.providerId === model.providerId);
  if (!provider) return undefined;
  const name = model.upstreamId || model.id.slice(model.id.indexOf("/") + 1);
  return provider.models.find((item) => item.model === name)?.state ?? provider.state;
}

export function ModelHealthBadge({ state }: { state?: ModelHealthState }) {
  const { t } = useTranslation();
  if (!state) return null;
  const label = t(`aiMarketplace.health.${HEALTH_KEY[state]}`);
  return <span className={`ai-badge ${HEALTH_TONE[state]}`} title={`${t("aiMarketplace.health.label")}: ${label}`}>{label}</span>;
}
