import { type QueryClient, useQuery } from "@tanstack/react-query";
import type { AccountUsage, MarketplaceOpeningData, ProviderModelHealth } from "../ai-marketplace-types";
import { api } from "../workspace-api";
import { billingApi, type AISourceState } from "../billing/billing-api";
import { queryKeys } from "./keys";
import { useQueryUser } from "./user-context";

/**
 * Settings → AI opens with one request (`/api/ai/marketplace?includeLibrary=true`) that also carries the account's
 * usage and model status. They are written into the query cache from that answer; the hooks below read them alone
 * (`enabled`) only for a part the opening answer could not include.
 */
export function seedOpeningInsights(client: QueryClient, user: string, insights: MarketplaceOpeningData["insights"]) {
  const usage = insights?.usage && typeof insights.usage.available === "boolean" ? insights.usage : null;
  const health = Array.isArray(insights?.modelHealth) ? insights.modelHealth.filter((item) => typeof item?.providerId === "string") : null;
  if (usage) client.setQueryData(queryKeys.aiUsage(user), usage);
  if (health) client.setQueryData(queryKeys.aiModelHealth(user), health);
  storeInsights(user, { ...readStoredInsights(user), ...(usage ? { usage } : {}), ...(health ? { health } : {}) });
  return { usageMissing: !usage, healthMissing: !health };
}

/**
 * The last insights of this user, kept in localStorage like the overview above them, so after a reload or in a new
 * tab the tiles and badges show at once and the opening request only refreshes them. The entry names its user and is
 * removed when the user changes (query/user-data-cache.ts).
 */
export const AI_INSIGHTS_STORAGE_KEY = "npati_ai_insights_v2";
type StoredInsights = { usage?: AccountUsage; health?: ProviderModelHealth[] };

function readStoredInsights(user: string): StoredInsights {
  try {
    const stored = JSON.parse(localStorage.getItem(AI_INSIGHTS_STORAGE_KEY) ?? "null") as (StoredInsights & { user?: string }) | null;
    if (!stored || stored.user !== user) return {};
    return {
      ...(stored.usage && typeof stored.usage.available === "boolean" ? { usage: stored.usage } : {}),
      ...(Array.isArray(stored.health) ? { health: stored.health.filter((item) => typeof item?.providerId === "string") } : {}),
    };
  } catch { return {}; }
}

function storeInsights(user: string, insights: StoredInsights) {
  try { localStorage.setItem(AI_INSIGHTS_STORAGE_KEY, JSON.stringify({ user, ...insights })); } catch { /* storage unavailable */ }
}

const AI_SOURCE_STORAGE_KEY = "npati_ai_source_v1";

function readStoredAISource(user: string): AISourceState | undefined {
  if (user === "anonymous") return undefined;
  try {
    const stored = JSON.parse(localStorage.getItem(AI_SOURCE_STORAGE_KEY) ?? "null") as { user: string; value: AISourceState } | null;
    if (stored?.user === user && (stored.value?.source === "platform" || stored.value?.source === "own")) return stored.value;
  } catch { /* Storage unavailable. */ }
}

export function storeAISource(user: string, value: AISourceState) {
  if (user === "anonymous") return;
  try { localStorage.setItem(AI_SOURCE_STORAGE_KEY, JSON.stringify({ user, value })); } catch { /* Storage unavailable. */ }
}

export function useAISource() {
  const user = useQueryUser();
  return useQuery({
    queryKey: queryKeys.aiSource(user),
    queryFn: async ({ signal }) => {
      const next = await billingApi.source(signal);
      return next?.source === "platform" || next?.source === "own" ? next : null;
    },
    initialData: () => readStoredAISource(user),
    initialDataUpdatedAt: 0,
    retry: false,
    refetchOnWindowFocus: false,
  });
}

/** Settings → AI: what the account's own AI key has used (null when the server reports nothing usable). */
export function useAccountUsage(enabled = true) {
  const user = useQueryUser();
  return useQuery({
    queryKey: queryKeys.aiUsage(user),
    queryFn: async ({ signal }) => {
      const value = await api<AccountUsage>("/ai/usage", { signal });
      return typeof value?.available === "boolean" ? value : null;
    },
    // Shown at once from the last visit; the opening request replaces it.
    initialData: () => readStoredInsights(user).usage,
    initialDataUpdatedAt: 0,
    enabled,
    staleTime: 60_000,
  });
}

/** Settings → AI: live state of the account's connected providers and models. */
export function useModelHealth(enabled = true) {
  const user = useQueryUser();
  return useQuery({
    queryKey: queryKeys.aiModelHealth(user),
    queryFn: async ({ signal }) => {
      const value = await api<{ providers?: ProviderModelHealth[] }>("/ai/model-health", { signal });
      return Array.isArray(value?.providers) ? value.providers.filter((item) => typeof item?.providerId === "string") : [];
    },
    initialData: () => readStoredInsights(user).health,
    initialDataUpdatedAt: 0,
    enabled,
  });
}

/**
 * The account's added models and AI mode, kept like the overview so the "My Models" list and the mode text are right
 * from the first paint instead of changing when the opening request answers. Names its user; removed on a change of
 * user (query/user-data-cache.ts).
 */
export const AI_LIBRARY_STORAGE_KEY = "npati_ai_library_v1";

export function readStoredLibrary(user: string): MarketplaceOpeningData["library"] | null {
  try {
    const stored = JSON.parse(localStorage.getItem(AI_LIBRARY_STORAGE_KEY) ?? "null") as (MarketplaceOpeningData["library"] & { user?: string }) | null;
    if (!stored || stored.user !== user || !Array.isArray(stored.addedModels) || !stored.routing || typeof stored.routing !== "object") return null;
    return { addedModels: stored.addedModels, routing: stored.routing };
  } catch { return null; }
}

export function storeLibrary(user: string, library: MarketplaceOpeningData["library"]) {
  try { localStorage.setItem(AI_LIBRARY_STORAGE_KEY, JSON.stringify({ user, addedModels: library.addedModels, routing: library.routing })); } catch { /* storage unavailable */ }
}
