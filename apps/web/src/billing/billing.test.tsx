// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { I18nProvider } from "../i18n";
import { CreditsExhaustedDialog } from "./CreditsExhaustedDialog";
import { ChatLimitWarning } from "./ChatLimitWarning";
import { QueryTestProvider } from "../query/test-utils";
import { QueryUserContext } from "../query/user-context";
import { billingUsagePercent, loadBillingAccount, readBillingAccount, reportBillingError } from "./billing-api";
import { clearSettingsSnapshots } from "../settings-page-cache";

let session: string | null;
vi.mock("../AuthContext", () => ({ getStoredAuthToken: () => session }));

const limits = (credits: number, smart: boolean, buy: boolean) => ({
  monthly_credits: credits, requests_per_minute: 30, requests_per_day: 3000, max_concurrent_runs: 3, max_context_tokens: 1_000_000,
  allowed_model_tiers: smart ? ["basic", "standard"] : ["basic"], can_buy_credits: buy, can_auto_reload: buy,
});
const catalog = {
  plans: [
    { code: "free", name: "Free", limits: { ...limits(100, false, false), requests_per_day: 100, max_companies: 1, max_agents_per_company: 2, max_projects: 3, max_databases: 4 }, prices: { month: null, year: null } },
    { code: "pro", name: "Pro", limits: limits(2000, true, true), prices: { month: { id: "p1", price: 20, currency: "USD" }, year: { id: "p2", price: 192, currency: "USD" } } },
    { code: "business", name: "Business", limits: limits(5000, true, true), prices: { month: { id: "b1", price: 50, currency: "USD" }, year: { id: "b2", price: 480, currency: "USD" } } },
  ],
  creditPacks: [{ code: "credits_3k", credits: 3000, price: 10, currency: "USD", validDays: 365, allowedPlanCodes: ["pro", "business"] }],
};
const account = (planCode: string) => ({
  catalog,
  account: {
    entitlements: { planCode, status: "active", creditCycleEnd: "2026-12-01T00:00:00Z" },
    subscription: planCode === "free" ? null : { id: "s1", planCode, status: "active", billingInterval: "month", amount: 20, currency: "USD", autoRenew: true, cancelAtPeriodEnd: false, periodEnd: "2026-12-26T00:00:00Z", scheduled: null },
    autoReload: null,
    cards: planCode === "free" ? [] : [{ id: "c1", cardMask: "4444****1111", cardType: "VISA", isDefault: true }],
  },
  transactions: [],
});

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  session = "billing-test-session";
  clearSettingsSnapshots();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  localStorage.setItem("npati_language", "en");
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

const render = async (element: React.ReactElement, planCode: string) => {
  const fetch = vi.fn(async () => new Response(JSON.stringify({ success: true, data: account(planCode) })));
  vi.stubGlobal("fetch", fetch);
  await act(async () => root.render(<MemoryRouter><I18nProvider>{element}</I18nProvider></MemoryRouter>));
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
  return fetch;
};

it("the Credits dialog offers buying only to paid plans", async () => {
  await render(<CreditsExhaustedDialog />, "free");
  await act(async () => { reportBillingError({ error: { code: "CREDITS_EXHAUSTED", planCode: "free", actions: ["upgrade", "use_own_model"] } }); });
  const free = [...host.querySelectorAll(".billing-dialog button")].map((button) => button.textContent);
  expect(free).toEqual(["Upgrade plan", "Use my own model", "Close"]);
  await act(async () => (host.querySelector(".billing-dialog button:last-child") as HTMLButtonElement).click());
  await act(async () => { reportBillingError({ error: { code: "CREDITS_EXHAUSTED", planCode: "pro", canBuyCredits: true, canAutoReload: true, actions: ["buy_credits", "auto_reload", "upgrade", "use_own_model"] } }); });
  const pro = [...host.querySelectorAll(".billing-dialog button")].map((button) => button.textContent);
  expect(pro.slice(0, 2)).toEqual(["Buy credits", "Turn on auto-reload"]);
  expect(reportBillingError({ error: { code: "SOMETHING_ELSE" } })).toBe(false);
});

it("does not show the exhaustion dialog when a request costs more than the remaining credits", async () => {
  await render(<CreditsExhaustedDialog />, "free");
  expect(reportBillingError({ error: { code: "INSUFFICIENT_CREDITS", planCode: "free", available: 1 } })).toBe(false);
  expect(reportBillingError({ error: { code: "CREDITS_EXHAUSTED", planCode: "free", available: 1 } })).toBe(false);
  expect(host.querySelector(".billing-dialog")).toBeNull();
  expect(billingUsagePercent(7_999, 8_000)).toBe(99);
  expect(billingUsagePercent(8_000, 8_000)).toBe(100);
});

it("warns from 75 percent, refreshes after chat work and reappears at exhaustion after dismissal", async () => {
  let used = 74;
  sessionStorage.clear();
  const credits = () => ({ plan: 100 - used, total: 100 - used, available: 100 - used, held: 0, bonus: 0, purchased: 0, debt: 0 });
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({
    balance: credits(), plan: catalog.plans[0], cycle: { end: "2026-12-01T12:00:00Z" },
    codeRuns: { limit: 30, used: 0, resetsAt: "2026-12-01T12:00:00Z" },
    dailyRequests: { limit: 100, used: 1, resetsAt: "2026-11-28T00:00:00Z" },
  }))));
  const wait = async () => act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
  const view = (busy: boolean) => <QueryTestProvider><QueryUserContext.Provider value="quota-fixture"><I18nProvider><MemoryRouter><ChatLimitWarning busy={busy} /></MemoryRouter></I18nProvider></QueryUserContext.Provider></QueryTestProvider>;
  const show = async (busy: boolean) => { await act(async () => root.render(view(busy))); await wait(); };
  await show(false);
  expect(host.querySelector(".chat-limit-notice")).toBeNull();
  await show(true);
  used = 75;
  await show(false);
  expect(host.querySelector(".chat-limit-notice-label")?.textContent).toBe("FreeUsed 75% of credits");
  expect(host.querySelector(".chat-limit-notice-upgrade")?.getAttribute("href")).toBe("/settings/billing");
  await act(async () => host.querySelector<HTMLButtonElement>(".chat-limit-notice-close")?.click());
  expect(host.querySelector(".chat-limit-notice")).toBeNull();
  await show(true);
  used = 100;
  await show(false);
  expect(host.querySelector(".chat-limit-notice-label")?.textContent).toBe("FreeUsed 100% of credits");
  const renewal = host.querySelector(".chat-limit-notice time");
  expect(renewal?.textContent).toBe("Renews December 1, 2026");
  expect(renewal?.getAttribute("datetime")).toBe("2026-12-01T12:00:00Z");
});
