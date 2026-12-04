export type AuthType = "api_key" | "oauth" | "none" | "local" | "web_session" | "other";
export type FreeStatus = "free" | "free_tier" | "paid" | "unknown";
export type ConnectionMode = "api_key" | "oauth" | "no_auth" | "web_session" | "local" | "local_cli" | "embedded_service" | "cloud_agent" | "internal";
export type ProviderAvailability = "connected" | "ready" | "requires_credentials" | "requires_login" | "requires_local_runtime" | "requires_service" | "unavailable" | "internal";

export interface ProviderConnection { id: string; status: string; healthy: boolean | null; lastError?: string }
export interface Provider {
  id: string; name: string; description?: string; category: string; authType: AuthType;
  connectionStatus: string; freeStatus: FreeStatus; local: boolean; localStatus?: string;
  modelCount: number; capabilities: string[]; connected: boolean; recommended: boolean;
  experimental: boolean; website?: string; authHint?: string; baseUrlDefault?: string;
  credentialOptional: boolean; connectable: boolean; connectionMode: ConnectionMode;
  availability: ProviderAvailability; availabilityReason?: string; connections: ProviderConnection[];
}
export interface Model {
  id: string; upstreamId: string; providerId: string; providerName: string; name: string;
  capabilities: string[]; added: boolean; local: boolean; installed?: boolean;
  freeStatus: FreeStatus; contextWindow?: number; maxOutputTokens?: number;
}
export interface MarketplaceData {
  source: { version: string; commit: string; registryProviders: number; routableProviders: number };
  overview: { providers: number; models: number; connectedProviders: number; addedModels: number };
  counts: { connected: number; recommended: number; free: number; local: number; all: number };
  availableFilters: { auth: AuthType[]; cost: FreeStatus[]; capabilities: string[] };
  providers: Provider[];
  pagination: { offset: number; limit: number; returned: number; total: number; hasMore: boolean };
}
export interface Routing {
  mode: "automatic" | "manual";
  defaultModelId: string | null;
  automaticModel: string;
  preferFree: boolean;
  fallbackOnFailure: boolean;
  balanceQualityCost: boolean;
  compression: "stacked" | "off";
  monthlyBudgetUsd: number;
  warningPercent: number;
  stopPaidWhenLimitReached: boolean;
}

export interface MarketplaceOpeningData {
  library: { addedModels: Model[]; routing: Routing };
  catalog: MarketplaceData | null;
  catalogError?: string;
  /** Account usage and model status, read with the library; a part is null when the server could not read it in time. */
  insights?: { usage: AccountUsage | null; modelHealth: ProviderModelHealth[] | null };
}

/** GET /api/ai/usage: what the account's own AI key has used. Cost covers priced requests only. */
export interface AccountUsageWindow { requests?: number; totalTokens: number; cachedTokens: number; costUsd: number; unpricedRequests: number; resetAt?: string }
export type AccountUsage =
  | { available: true; generatedAt: string; today: AccountUsageWindow; week: AccountUsageWindow; month: AccountUsageWindow }
  | { available: false; reason: "no_key" | "shared_installation" };

/** GET /api/ai/model-health: live state of the account's connected providers and their models. */
export type ModelHealthState = "healthy" | "degraded" | "rate_limited" | "model_locked" | "auth_failed" | "provider_down" | "connection_blocked" | "unknown";
export interface ProviderModelHealth { providerId: string; state: ModelHealthState; models: Array<{ model: string; state: ModelHealthState }> }
