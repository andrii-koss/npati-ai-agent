import type { AccountUsage, AccountUsageWindow, ModelHealthState, ProviderModelHealth } from "./types";

type Json = Record<string, any>;

const number = (value: unknown) => typeof value === "number" && Number.isFinite(value) ? value : 0;
const text = (value: unknown) => typeof value === "string" && value ? value : undefined;

function window(source: Json | undefined, tokens: Json | undefined, extra: { cachedTokens?: unknown; costUsd?: unknown; unpricedRequests?: unknown; resetAt?: unknown } = {}): AccountUsageWindow {
  return {
    ...(typeof source?.requests === "number" ? { requests: source.requests } : {}),
    totalTokens: number(tokens?.total ?? tokens?.totalTokens),
    cachedTokens: number(extra.cachedTokens ?? tokens?.cacheRead ?? tokens?.cacheReadTokens),
    costUsd: number(extra.costUsd ?? source?.costUsd),
    unpricedRequests: number(extra.unpricedRequests ?? source?.unpricedRequests),
    ...(text(extra.resetAt ?? source?.resetAt) ? { resetAt: text(extra.resetAt ?? source?.resetAt) } : {}),
  };
}

/** The `status` body of OmniRoute's GET /api/keys/:id/self-service (the key's /v1/me/status) as NPATI reports it. */
export function normalizeAccountUsage(status: Json | undefined): AccountUsage {
  const usage = (status?.usage ?? {}) as Json;
  const daily = usage.daily as Json | undefined, weekly = usage.weekly as Json | undefined;
  const cost = usage.cost as Json | undefined, monthTokens = usage.tokens as Json | undefined;
  return {
    available: true,
    generatedAt: text(status?.generatedAt) ?? new Date().toISOString(),
    today: window(daily, daily?.tokens),
    week: window(weekly, weekly?.tokens),
    month: window(undefined, monthTokens, {
      cachedTokens: monthTokens?.cacheReadTokens,
      costUsd: cost?.usedUsd,
      unpricedRequests: cost?.unpricedRequests,
      resetAt: cost?.resetAt,
    }),
  };
}

const STATES: Record<string, ModelHealthState> = {
  HEALTHY: "healthy", DEGRADED: "degraded", RATE_LIMITED: "rate_limited", MODEL_LOCKED: "model_locked",
  AUTH_FAILED: "auth_failed", PROVIDER_DOWN: "provider_down", CONNECTION_BLOCKED: "connection_blocked",
};
// Worst first wins when one provider has several connections, or a model is reported twice.
const SEVERITY: ModelHealthState[] = ["healthy", "unknown", "degraded", "rate_limited", "model_locked", "connection_blocked", "provider_down", "auth_failed"];
const state = (value: unknown): ModelHealthState => STATES[String(value ?? "").toUpperCase()] ?? "unknown";
const worse = (a: ModelHealthState, b: ModelHealthState) => SEVERITY.indexOf(a) >= SEVERITY.indexOf(b) ? a : b;

/**
 * OmniRoute's GET /api/monitoring/model-health covers every connection of the installation. Only the connections in
 * `connectionIds` are kept when it is given (a hosted account sees its own), and connection names and ids never leave.
 */
export function normalizeModelHealth(payload: Json | undefined, connectionIds?: string[]): ProviderModelHealth[] {
  const allowed = connectionIds ? new Set(connectionIds) : undefined;
  const result: ProviderModelHealth[] = [];
  for (const provider of Array.isArray(payload?.providers) ? payload.providers as Json[] : []) {
    const connections = (Array.isArray(provider.connections) ? provider.connections as Json[] : [])
      .filter((connection) => !allowed || allowed.has(String(connection.connectionId)));
    if (!connections.length || typeof provider.provider !== "string") continue;
    let providerState: ModelHealthState | undefined;
    const models = new Map<string, ModelHealthState>();
    for (const connection of connections) {
      const connectionState = state(connection.state);
      providerState = providerState ? worse(providerState, connectionState) : connectionState;
      for (const model of Array.isArray(connection.models) ? connection.models as Json[] : []) {
        if (typeof model.model !== "string") continue;
        const modelState = model.state === undefined ? connectionState : state(model.state);
        const known = models.get(model.model);
        models.set(model.model, known ? worse(known, modelState) : modelState);
      }
    }
    result.push({ providerId: provider.provider, state: providerState ?? "unknown", models: [...models].map(([model, value]) => ({ model, state: value })) });
  }
  return result;
}
