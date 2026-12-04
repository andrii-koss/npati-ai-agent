// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { I18nProvider } from "./i18n";
import { AIProviderMarketplace } from "./AIProviderMarketplace";
import { CodeAgentsPage } from "./CodeAgentsPage";
import type { MarketplaceData, MarketplaceOpeningData, Provider } from "./ai-marketplace-types";
import { QueryTestProvider } from "./query/test-utils";

vi.mock("./AuthContext", () => ({ getStoredAuthToken: () => null }));

const providers: Provider[] = Array.from({ length: 25 }, (_, index) => ({
  id: `provider-${index}`, name: index === 0 ? "Fixture — Provider" : `Provider ${index}`, category: "cloud", authType: "api_key",
  connectionStatus: "disconnected", freeStatus: "paid", local: false, modelCount: 1,
  capabilities: ["text"], connected: false, recommended: false, experimental: false,
  credentialOptional: false, connectable: true, connectionMode: "api_key", availability: "ready", connections: [],
}));
const page = (offset: number): MarketplaceData => ({
  source: { version: "test", commit: "test", registryProviders: 25, routableProviders: 25 },
  overview: { providers: 25, models: 25, connectedProviders: 0, addedModels: 0 },
  counts: { all: 25, free: 0, connected: 0, recommended: 0, local: 0 },
  availableFilters: { auth: [], cost: [], capabilities: [] },
  providers: providers.slice(offset, offset + 24),
  pagination: { offset, limit: 24, returned: Math.min(24, 25 - offset), total: 25, hasMore: offset === 0 },
});
const modelHealth = [{ providerId: "provider-0", state: "healthy", models: [{ model: "added-model", state: "rate_limited" }] }];
// What the opening request carries; a test sets a part to null to see the page read it alone.
let openingInsights: { usage: unknown; modelHealth: unknown } | undefined;
const usage = { available: true, generatedAt: "2026-11-25T00:00:00.000Z",
  today: { requests: 3, totalTokens: 900, cachedTokens: 0, costUsd: 0, unpricedRequests: 3 },
  week: { requests: 396, totalTokens: 15827118, cachedTokens: 7173888, costUsd: 0, unpricedRequests: 395 },
  month: { totalTokens: 15827118, cachedTokens: 7173888, costUsd: 0, unpricedRequests: 395 } };
const library: MarketplaceOpeningData["library"] = {
  addedModels: [{ id: "added-model", upstreamId: "added-model", providerId: "provider-0", providerName: "Provider 0", name: "Saved model", capabilities: ["text"], added: true, local: false, freeStatus: "paid" }],
  routing: { mode: "manual", defaultModelId: "added-model", automaticModel: "auto", preferFree: true, fallbackOnFailure: false, balanceQualityCost: true, compression: "stacked", monthlyBudgetUsd: 0, warningPercent: 80, stopPaidWhenLimitReached: false },
};
type Observer = { callback: (entries: { isIntersecting: boolean }[]) => void; active: boolean };
let observers: Observer[];
let root: Root;
let host: HTMLDivElement;
let releaseNext: (response: Response) => void;
let nextRequests: number;
const intersect = () => [...observers].reverse().find(observer => observer.active)!.callback([{ isIntersecting: true }]);

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  localStorage.clear(); observers = []; nextRequests = 0;
  openingInsights = { usage, modelHealth };
  vi.stubGlobal("IntersectionObserver", class {
    record: Observer;
    constructor(callback: Observer["callback"]) { this.record = { callback, active: false }; observers.push(this.record); }
    observe() { this.record.active = true; }
    disconnect() { this.record.active = false; }
  });
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
    const url = new URL(String(input), "http://localhost");
    if (url.pathname === "/api/code/agents") return new Response(JSON.stringify({
      providers, preferences: { activeAgentId: "npati", activeAgentName: "Npati Code", enabledAgentIds: ["npati"] },
    }));
    if (url.pathname === "/api/ai/usage") return new Response(JSON.stringify(usage));
    if (url.pathname === "/api/ai/model-health") return new Response(JSON.stringify({ providers: modelHealth }));
    const offset = Number(url.searchParams.get("offset") ?? 0);
    if (url.searchParams.get("tab") === "all" && offset > 0) {
      nextRequests++;
      return new Promise<Response>(resolve => { releaseNext = resolve; });
    }
    return new Response(JSON.stringify(url.searchParams.has("includeLibrary") ? { library, catalog: page(offset), insights: openingInsights } : page(offset)));
  }));
  host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host);
});
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
async function render(Page = AIProviderMarketplace) { await act(async () => root.render(<QueryTestProvider><I18nProvider><MemoryRouter><Page /></MemoryRouter></I18nProvider></QueryTestProvider>)); }

it("opens the library and the first provider page in one request", async () => {
  await act(async () => root.render(<React.StrictMode><QueryTestProvider><I18nProvider><MemoryRouter><AIProviderMarketplace /></MemoryRouter></I18nProvider></QueryTestProvider></React.StrictMode>));
  const aiReads = vi.mocked(fetch).mock.calls.map(([request]) => new URL(String(request), "http://localhost")).filter(url => url.pathname.startsWith("/api/ai/"));
  const reads = aiReads.filter(url => url.pathname === "/api/ai/marketplace");
  expect(reads).toHaveLength(1);
  expect(host.querySelector(".provider-title strong")?.textContent).toBe("Fixture - Provider");
  // Account usage and model status come with that one request; nothing else is read.
  expect(aiReads).toHaveLength(1);
  expect(reads[0]?.pathname).toBe("/api/ai/marketplace");
  expect(reads[0]?.searchParams.get("includeLibrary")).toBe("true");
  expect(host.querySelectorAll(".provider-card")).toHaveLength(24);
  expect(host.querySelector(".my-model-row")?.textContent).toContain("Saved model");
  expect(host.querySelector(".my-model-row .ai-badge.red")).not.toBeNull();
  expect(host.querySelector(".my-model-row .ai-badge.pending")?.textContent).toBe("Rate limited");
  const actions = [...host.querySelectorAll<HTMLButtonElement>(".my-model-row .my-model-actions > button")];
  expect(actions.map(button => [button.textContent, button.disabled])).toEqual([["Set as default", true], ["Remove", false]]);
  // Usage tiles look like the overview above: a short value and a label, the full value in the tooltip.
  const tiles = [...host.querySelectorAll(".overview-grid")].at(-1)!;
  const tokens = [...tiles.children].find(tile => tile.textContent?.includes("tokens this month"))!;
  expect(tokens.querySelector("strong")?.textContent).toBe("15.8M");
  expect(tokens.getAttribute("title")).toBe("15,827,118");
  const cost = [...tiles.children].find(tile => tile.textContent?.includes("cost this month"))!;
  expect(cost.children).toHaveLength(2);
  expect(cost.querySelector("strong")?.textContent).toBe("—");
  expect(cost.getAttribute("title")).toBe("395 requests to models without a price");
});

it("shows the last usage at once, like the overview, before the opening request answers", async () => {
  localStorage.setItem("npati_ai_overview_cache_v2", JSON.stringify({ providers: 270, models: 1245, connectedProviders: 1, addedModels: 1 }));
  localStorage.setItem("npati_ai_insights_v2", JSON.stringify({ user: "anonymous", usage, health: modelHealth }));
  localStorage.setItem("npati_ai_library_v1", JSON.stringify({ user: "anonymous", ...library }));
  vi.mocked(fetch).mockImplementation(() => new Promise<Response>(() => undefined));
  await render();
  // The mode text and My Models are right from the first paint, not after the request.
  expect(host.querySelector(".routing-panel-head p:not(.section-kicker)")?.textContent).toBe("Npati uses only the model selected in My Models.");
  expect(host.querySelector(".my-model-row")?.textContent).toContain("Saved model");
  const grids = [...host.querySelectorAll(".overview-grid")];
  expect(grids).toHaveLength(2);
  expect(grids[0]!.textContent).toContain("270");
  expect(grids[1]!.textContent).toContain("15.8M");
  // Another user's stored usage is never shown.
  await act(async () => root.unmount());
  root = createRoot(host);
  localStorage.setItem("npati_ai_insights_v2", JSON.stringify({ user: "someone-else", usage, health: modelHealth }));
  await render();
  expect(host.querySelectorAll(".overview-grid")).toHaveLength(1);
});

it("shows new-account usage tiles and allows Manual before a model is connected", async () => {
  const mock = vi.mocked(fetch);
  const fallback = mock.getMockImplementation()!;
  const window = { requests: 0, totalTokens: 0, cachedTokens: 0, costUsd: 0, unpricedRequests: 0 };
  let source = "platform";
  mock.mockImplementation(async (input, init) => {
    const path = new URL(String(input), "http://localhost").pathname;
    if (path === "/api/billing/ai-source") {
      if (init?.method === "PUT") source = JSON.parse(String(init.body)).source;
      return new Response(JSON.stringify({ source, platformAvailable: true, hasOwnKey: false }));
    }
    if (path === "/api/ai/marketplace") return new Response(JSON.stringify({
      catalog: page(0), library: { ...library, addedModels: [] },
      insights: { usage: { available: true, today: window, week: window, month: window }, modelHealth: [] },
    }));
    return fallback(input, init);
  });
  await render();
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
  const manual = [...host.querySelectorAll<HTMLButtonElement>(".ai-mode-switch button")].find(button => button.textContent?.startsWith("Manual"))!;
  expect(manual.disabled).toBe(false);
  expect([...host.querySelectorAll(".overview-grid")].at(-1)?.textContent).toContain("0requests today");
  await act(async () => { manual.click(); await new Promise(resolve => setTimeout(resolve, 0)); });
  expect(manual.getAttribute("aria-pressed")).toBe("true");
  expect(host.querySelector(".routing-panel-head p:not(.section-kicker)")?.textContent).toBe("Npati uses only the model selected in My Models.");
  expect(source).toBe("own");
});

it("reads usage and model status alone only when the opening request could not carry them", async () => {
  openingInsights = { usage: null, modelHealth };
  await render();
  const aiReads = vi.mocked(fetch).mock.calls.map(([request]) => new URL(String(request), "http://localhost").pathname).filter(path => path.startsWith("/api/ai/"));
  expect(aiReads.sort()).toEqual(["/api/ai/marketplace", "/api/ai/usage"]);
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
  expect([...host.querySelectorAll(".overview-grid")].at(-1)!.textContent).toContain("15.8M");
});

it("starts reading models when the provider opens and reuses them across tabs", async () => {
  await render();
  let releaseModels!: (response: Response) => void;
  vi.mocked(fetch).mockImplementationOnce(() => new Promise(resolve => { releaseModels = resolve; }));
  const modelReads = () => vi.mocked(fetch).mock.calls.filter(([request]) => String(request).includes("/providers/provider-0/models?"));
  const clickTab = async (name: string) => act(async () => [...host.querySelectorAll<HTMLButtonElement>(".drawer-tabs button")].find(button => button.textContent === name)!.click());
  await act(async () => host.querySelector<HTMLButtonElement>(".provider-card-main")!.click());
  expect(modelReads()).toHaveLength(1);
  expect(host.querySelector(".models-body")).toBeNull();
  await clickTab("Available Models");
  expect(modelReads()).toHaveLength(1);
  await act(async () => releaseModels(new Response(JSON.stringify({ models: library.addedModels, pagination: { total: 1 } }))));
  expect(host.querySelector(".models-body .model-row")?.textContent).toContain("Saved model");
  await clickTab("Overview");
  await clickTab("Available Models");
  expect(modelReads()).toHaveLength(1);
  expect(host.querySelector(".models-body .model-row")?.textContent).toContain("Saved model");
});

it("appends providers near the end, prevents duplicate requests, and stops on the last page", async () => {
  await render();
  expect(host.querySelectorAll(".provider-card")).toHaveLength(24);
  expect(host.querySelector(".explore-section button.load-more")).toBeNull();
  expect(nextRequests).toBe(0);
  const observed = [...observers].reverse().find(observer => observer.active)!;
  await act(async () => { intersect(); intersect(); });
  expect(nextRequests).toBe(1);
  const next = vi.mocked(fetch).mock.calls.map(([request]) => new URL(String(request), "http://localhost")).find(url => url.searchParams.get("offset") === "24");
  expect(next?.searchParams.has("includeLibrary")).toBe(false);
  expect(host.querySelector('[role="status"]')).not.toBeNull();
  await act(async () => releaseNext(new Response(JSON.stringify(page(24)))));
  expect(host.querySelectorAll(".provider-card")).toHaveLength(25);
  expect(host.querySelector(".provider-scroll-sentinel")).toBeNull();
  // A queued callback from a disconnected observer cannot request another page.
  await act(async () => observed.callback([{ isIntersecting: true }]));
  expect(nextRequests).toBe(1);
});

it("stops automatic pagination on failure and retains the existing retry action", async () => {
  await render();
  await act(async () => intersect());
  await act(async () => releaseNext(new Response(JSON.stringify({ error: { message: "Unavailable" } }), { status: 503 })));
  expect(host.querySelector(".provider-scroll-sentinel")).toBeNull();
  expect(host.querySelector(".engine-error .button-primary")).not.toBeNull();
  expect(observers.some(observer => observer.active)).toBe(false);
  expect(nextRequests).toBe(1);
});

it.each([["AI", AIProviderMarketplace], ["Code", CodeAgentsPage]] as const)("shows the %s arrow at the third row and updates it after a responsive layout change", async (_name, Page) => {
  let columns = 3;
  vi.stubGlobal("scrollY", 0);
  vi.stubGlobal("innerHeight", 800);
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const index = Array.from(this.parentElement?.children ?? []).indexOf(this);
    const rowHeight = columns === 3 ? 300 : 400;
    return new DOMRect(0, 1000 + Math.floor(index / columns) * rowHeight - window.scrollY, 250, rowHeight - 20);
  });
  await render(Page);
  const arrow = () => host.querySelector<HTMLButtonElement>(".marketplace-scroll-top");
  const scroll = async (position: number) => act(async () => { vi.stubGlobal("scrollY", position); window.dispatchEvent(new Event("scroll")); });
  expect(arrow()).toBeNull();
  await scroll(400);
  expect(arrow()).toBeNull();
  await scroll(850); // Third row has only just entered the viewport.
  expect(arrow()).toBeNull();
  await scroll(1000);
  expect(arrow()).not.toBeNull();
  columns = 1;
  await act(async () => window.dispatchEvent(new Event("resize")));
  expect(arrow()).toBeNull();
  await scroll(1400);
  expect(arrow()).not.toBeNull();
  const scrollTo = vi.fn();
  vi.stubGlobal("scrollTo", scrollTo);
  await act(async () => arrow()!.click());
  expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: "smooth" });
  await scroll(0);
  expect(arrow()).toBeNull();
});
