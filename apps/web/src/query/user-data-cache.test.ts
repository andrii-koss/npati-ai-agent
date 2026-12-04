// @vitest-environment jsdom
// Stage 3 (docs/TANSTACK_QUERY.md): data kept in browser storage belongs to one user and is removed on a change of user.
import { afterEach, expect, it, vi } from "vitest";

vi.mock("../shell/auth-helpers", () => ({ authFetch: vi.fn() }));
const { bindUserDataCaches } = await import("./user-data-cache");
const sidebar = await import("../shell/sidebar-cache");

afterEach(() => { localStorage.clear(); sessionStorage.clear(); sidebar.resetSidebarCaches(); });

function seed() {
  localStorage.setItem("npati_cached_companies_v1", JSON.stringify([{ id: "a-co", name: "A company" }]));
  localStorage.setItem("npati_selected_company_id_v1", "a-co");
  localStorage.setItem("npati_companies_cache_v1", "[]");
  localStorage.setItem("npati_automations_cache_v1_a-co", "[]");
  localStorage.setItem("npati_websites_cache_v1_a-co", "[]");
  sessionStorage.setItem("npati_cached_companies_v1", "[]");
  sessionStorage.setItem("npati_sidebar_conversations_cache_v1", JSON.stringify([{ id: "a-chat", title: "A private chat" }]));
  sessionStorage.setItem("npati_sidebar_businesses_cache_v1", "{}");
  localStorage.setItem("npati_agent_language", "uk");
  sidebar.updateCachedSidebarConversations([{ id: "a-chat", title: "A private chat", updatedAt: "2026-11-25", businessId: null, businessName: "" }]);
}
const userKeys = () => [...Object.keys(localStorage), ...Object.keys(sessionStorage)].filter((key) => key !== "npati_agent_language" && key !== "npati_data_cache_owner_v1");

it("keeps the stored data for the same user and removes it when another account signs in", () => {
  bindUserDataCaches("user-a", false);
  seed();
  bindUserDataCaches("user-a", false);
  expect(userKeys()).toHaveLength(8);
  expect(sidebar.getCachedSidebarConversations()).toHaveLength(1);

  bindUserDataCaches("user-b", false);
  expect(userKeys()).toEqual([]);
  expect(sidebar.getCachedSidebarConversations()).toBeNull();
  expect(sidebar.getIsSidebarConversationsLoaded()).toBe(false);
  expect(localStorage.getItem("npati_data_cache_owner_v1")).toBe("user-b");
  // Unrelated preferences stay.
  expect(localStorage.getItem("npati_agent_language")).toBe("uk");
});

it("removes the stored data on sign-out, but not while sign-in is still being checked", () => {
  bindUserDataCaches("user-a", false);
  seed();
  bindUserDataCaches("anonymous", true);
  expect(userKeys()).toHaveLength(8);
  bindUserDataCaches("anonymous", false);
  expect(userKeys()).toEqual([]);
  expect(localStorage.getItem("npati_data_cache_owner_v1")).toBeNull();
});

it("treats data written before the binding existed as another user's", () => {
  seed();
  bindUserDataCaches("user-a", false);
  expect(userKeys()).toEqual([]);
});
