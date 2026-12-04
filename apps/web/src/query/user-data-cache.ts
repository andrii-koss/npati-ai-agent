/**
 * Data the web app keeps in localStorage/sessionStorage to show a page at once after a reload: company lists, the
 * active company and (in older versions) automation and website lists. These keys are not per user, so they belong to
 * one owner: when another account signs in, or the user signs out, they are removed before the next screen reads them
 * (docs/TANSTACK_QUERY.md, stage 3). Settings snapshots are already per session token (settings-page-cache.ts).
 */
import { resetSidebarCaches } from "../shell/sidebar-cache";

const OWNER_KEY = "npati_data_cache_owner_v1";

const EXACT_KEYS = [
  "npati_companies_cache_v1",      // company/cache.ts
  "npati_selected_company_id_v1",  // company/cache.ts, active-company.ts (active company)
  "npati_cached_companies_v1",     // active-company.ts
  "npati_automations_cache_latest_v1",
  "npati_websites_cache_latest_v1",
  "npati_sidebar_conversations_cache_v1", // shell/sidebar-cache.ts (sessionStorage)
  "npati_sidebar_businesses_cache_v1",    // shell/sidebar-cache.ts (sessionStorage)
  "npati_ai_overview_cache_v1",           // previous unfiltered catalog overview
  "npati_ai_overview_cache_v2",           // AIProviderMarketplace.tsx (overview: connected providers, added models)
  "npati_ai_insights_v1",                 // previous usage cache
  "npati_ai_insights_v2",                 // query/ai-queries.ts (own-provider usage, model status)
  "npati_ai_source_v1",                   // query/ai-queries.ts (Automatic / Manual selection)
  "npati_ai_library_v1",                  // query/ai-queries.ts (added models, AI mode)
];
const KEY_PREFIXES = [
  "npati_automations_cache_v1_",
  "npati_automations_agents_cache_v1_",
  "npati_websites_cache_v1_",
];

function clearStorage(storage: Storage) {
  for (let index = storage.length - 1; index >= 0; index -= 1) {
    const key = storage.key(index);
    if (key && (EXACT_KEYS.includes(key) || KEY_PREFIXES.some((prefix) => key.startsWith(prefix)))) storage.removeItem(key);
  }
}

/** Removes every per-user data cache from both storages, and the sidebar kept in memory. */
export function clearUserDataCaches() {
  try { clearStorage(localStorage); } catch { /* storage unavailable */ }
  try { clearStorage(sessionStorage); } catch { /* storage unavailable */ }
  resetSidebarCaches();
}

/**
 * Binds the stored data caches to `userId`. A different owner (another account, or data written before this binding
 * existed) clears them; signing out clears them and the owner. Nothing happens while sign-in is still being checked.
 */
export function bindUserDataCaches(userId: string, isLoading: boolean) {
  if (userId === "anonymous" && isLoading) return;
  try {
    const owner = localStorage.getItem(OWNER_KEY);
    if (userId === "anonymous") {
      if (owner !== null) { clearUserDataCaches(); localStorage.removeItem(OWNER_KEY); }
      return;
    }
    if (owner !== userId) {
      clearUserDataCaches();
      localStorage.setItem(OWNER_KEY, userId);
    }
  } catch { /* storage unavailable: nothing is cached there either */ }
}
