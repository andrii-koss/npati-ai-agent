// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { GoalsPage } from "./GoalsPage";
import { MemoryPage } from "./MemoryPage";
import { AutomationsPage } from "./AutomationsPage";
import { ActivityPage } from "./ActivityPage";
import { EmailSettingsPage } from "./EmailSettingsPage";
import { EmailInboxPage } from "./EmailInboxPage";
import { CodeSettingsPage } from "./CodeSettingsPage";
import { BusinessPage } from "./business-workspace-page-views";
import { clearSettingsSnapshots } from "./settings-page-cache";

const fixture = vi.hoisted(() => {
  const businesses = [{ id: "alpha", name: "Alpha Company", businessStage: "active" }, { id: "beta", name: "Beta Company", businessStage: "active" }];
  const companies: Array<{ id: string; name: string; businessId?: string }> = businesses.map(business => ({ ...business, businessId: business.id }));
  return { companies, workspace: { overview: { businesses, currentBusiness: businesses[0], onboardings: [], companies: [], currentGoals: [], memory: [] }, loading: false, error: null, refresh: async () => {}, switchBusiness: vi.fn(async () => {}) } };
});
vi.mock("./i18n", async () => ({ I18nContextRef: (await import("react")).createContext(null), useTranslation: () => ({ language: "en", t: (key: string) => key }) }));
vi.mock("./AuthContext", () => ({ getStoredAuthToken: () => "test-all-scope", getStoredAuthUser: () => ({ id: "user" }), useAuth: () => ({ token: "test-all-scope", user: { id: "user" } }) }));
vi.mock("./BusinessWorkspace", () => ({ useWorkspace: () => fixture.workspace }));
vi.mock("./business-workspace-shared", async importOriginal => ({ ...await importOriginal<object>(), useWorkspace: () => fixture.workspace }));
vi.mock("./website-builder-cache", () => ({ listProjectCompanies: async () => fixture.companies }));
vi.mock("./CodeRunMonitor", () => ({ CodeRunMonitor: ({ companyId }: { companyId: string }) => <output data-owner>{companyId}</output> }));
let host: HTMLDivElement, root: Root;
const requests: string[] = [];
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  clearSettingsSnapshots(); requests.length = 0; localStorage.clear(); sessionStorage.clear();
  localStorage.setItem("npati_selected_company_id_v1", "beta");
  host = document.createElement("div"); document.body.append(host); root = createRoot(host);
  vi.stubGlobal("fetch", vi.fn(async (input: string | URL | Request) => {
    const url = String(input); requests.push(url);
    const id = url.match(/\/(?:companies|businesses)\/(alpha|beta)/)?.[1] ?? "alpha";
    const item = { id: `${id}-item`, companyId: id, businessId: id, title: `Record ${id}`, name: `Record ${id}`, description: "Details", content: "Content", source: "user", type: "business_fact", confidence: 1, status: "active", priority: 2, prompt: "Task", cronExpression: "0 9 * * *", createdAt: "2026-11-16", updatedAt: "2026-11-16" };
    let data: unknown = {};
    if (url.startsWith("/api/goals/page") || url.startsWith("/api/memory/page")) {
      const params = new URL(url, "http://localhost").searchParams;
      const businessId = params.get("businessId");
      const companyId = params.get("companyId");
      const linked = fixture.companies.find(company => company.id === companyId)?.businessId;
      const ids = companyId ? (linked ? [linked] : []) : businessId ? [businessId] : ["alpha", "beta"];
      const records = ids.map(id => ({ ...item, id: `${id}-item`, businessId: id, title: `Record ${id}` }));
      data = url.startsWith("/api/memory/") ? {
        items: records.map(record => record.businessId === "alpha" ? { ...record, source: "chat:" + "a".repeat(64) } : record),
        counts: { all: ids.length, facts: ids.length, audience: 0, brand: 0, decisions: 0, product: 0, other: 0 },
        nextCursor: null,
      } : {
        goals: records,
        counts: { total: ids.length, active: ids.length, paused: 0, completed: 0, highPriority: 0 },
        nextCursor: null,
      };
    }
    else if (/\/businesses\/.*\/(goals|memory)$/.test(url)) data = [item];
    else if (url.startsWith("/api/automations/page")) {
      const companyId = new URL(url, "http://localhost").searchParams.get("companyId");
      const ids = companyId ? [companyId] : ["alpha", "beta"];
      data = {
        items: ids.map(id => ({ ...item, id: `${id}-item`, companyId: id, name: `Record ${id}` })),
        counts: { total: ids.length, active: ids.length, paused: 0, agentsCount: 1 },
        nextCursor: null,
        companies: fixture.companies,
      };
    }
    else if (url.endsWith("/automations")) data = { automations: [item] };
    else if (url.endsWith("/agents")) data = { agents: [] };
    else if (url.endsWith("/browser-targets")) data = { targets: [], emailAccounts: [] };
    else if (url.includes("/code/projects?")) data = { projects: [{ ...item, revision: 1 }] };
    else if (url.endsWith("/code/sessions")) data = { sessions: [] };
    else if (url.endsWith("/code/limits")) data = { limits: {} };
    else if (url.includes("/code/monitor/runs")) data = { runs: [], nextCursor: null };
    else if (url.startsWith("/api/activity/page")) {
      const params = new URL(url, "http://localhost").searchParams;
      const scope = params.get("company");
      const owners = scope ? [scope] : ["alpha", "beta"];
      const items = owners.map(owner => ({ ...item, id: `${owner}-run`, companyId: owner, task: `Record ${owner}`, requestedMode: "single", status: "completed" }));
      const selected = items[0];
      data = params.has("select") ? { records: items.map(run => ({ id: run.id, ownerId: run.companyId })) } : {
        items, selected, companies: fixture.companies, matchingTotal: items.length, nextCursor: null,
        counts: { total: items.length, completed: items.length, running: 0, failed: 0 },
        detail: selected && {
          runId: selected.id,
          agent: { run: selected, steps: [], toolAudit: [], backgroundEvents: [] },
          code: null, snapshot: { snapshot: null, replay: null, trust: null },
        },
      };
    }
    else if (url.includes("/runs?")) data = { runs: [{ ...item, task: `Record ${id}`, requestedMode: "coding", effectiveMode: "coding", status: "completed" }] };
    else if (url.startsWith("/api/email/settings/open") || url.endsWith("/email-accounts")) {
      const companyId = new URL(url, "http://localhost").searchParams.get("company");
      const ids = url.endsWith("/email-accounts") ? [id] : companyId ? [companyId] : ["alpha", "beta"];
      const accounts = ids.map(owner => ({ ...item, id: `${owner}-account`, companyId: owner, emailAddress: `${owner}@example.com`, provider: "imap_smtp", mode: "manual", testMode: true, status: "connected", imapConfig: {}, smtpConfig: {}, rateLimits: {}, followupConfig: {}, signatureConfig: {} }));
      data = { accounts, companies: fixture.companies, agents: [], analytics: [] };
    }
    else if (url.endsWith("/email-inbox/analytics")) data = { analytics: null };
    else if (url.startsWith("/api/email/inbox/open") || url.includes("/email-inbox/threads/")) {
      const params = new URL(url, "http://localhost").searchParams;
      const company = params.get("company");
      const owners = url.includes("/email-inbox/threads/") ? [id] : company && company !== "all" ? [company] : ["alpha", "beta"];
      const threads = owners.map(owner => ({
        ...item, id: `${owner}-item`, companyId: owner,
        subject: params.get("search") === "new" ? "Newest result" : params.get("search") === "old" ? "Obsolete result" : `Record ${owner}`,
        customerEmail: `${owner}@example.com`, folder: "inbox", unreadCount: 0, lastMessageAt: "2026-11-16", priority: "normal", status: "new",
      }));
      const detail = { thread: threads[0], messages: [], contact: null, customerContext: { previousThreads: [], tasks: [] }, logs: [] };
      data = url.startsWith("/api/email/inbox/open") ? {
        companies: fixture.companies, accounts: [], threads, detail,
        counts: { inbox: owners.length, sent: 4, drafts: 1, archived: 3, spam: 0 }, notifications: [],
      } : detail;
    }
    return new Response(JSON.stringify(data), { headers: { "content-type": "application/json" } });
  }));
});

it("loads Email Settings in one request and keeps all account actions accessible", async () => {
  const original = vi.mocked(fetch).getMockImplementation()!;
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  vi.mocked(fetch).mockImplementation(async (input, init) => {
    if (String(input).endsWith("/email/settings/open")) await pending;
    return original(input, init);
  });
  await act(async () => root.render(<MemoryRouter><EmailSettingsPage /></MemoryRouter>));
  expect(host.querySelector(".inspector-stats-grid strong")?.textContent).toBe("");
  await act(async () => release());
  expect(requests).toEqual(["/api/email/settings/open"]);
  expect(host.textContent).toContain("alpha@example.com");
  expect(host.textContent).toContain("beta@example.com");
  const actions = host.querySelectorAll(".email-accounts-table tbody tr:first-child .automation-actions-cell [aria-label]");
  expect(actions).toHaveLength(5);
  expect([...actions].every(action => action.querySelector("svg") && !action.textContent?.trim())).toBe(true);
});

it("keeps code records visible immediately on remount while the refresh is pending", async () => {
  await act(async () => root.render(<MemoryRouter><CodeSettingsPage /></MemoryRouter>));
  expect(host.textContent).toContain("Record alpha");
  await act(async () => root.unmount()); root = createRoot(host);
  const original = vi.mocked(fetch).getMockImplementation()!;
  let release!: () => void;
  const refresh = new Promise<void>(resolve => { release = resolve; });
  vi.mocked(fetch).mockImplementation(async (input, init) => { await refresh; return original(input, init); });
  await act(async () => root.render(<MemoryRouter><CodeSettingsPage /></MemoryRouter>));
  expect(host.textContent).toContain("Record alpha");
  expect(host.textContent).toContain("Record beta");
  await act(async () => release());
});

it("mounts the first business cards immediately and loads more on demand without losing totals", async () => {
  const previous = fixture.workspace.overview.businesses;
  fixture.workspace.overview.businesses = Array.from({ length: 40 }, (_, index) => ({ id: `business-${index}`, name: `Business ${index}`, businessStage: "active" }));
  try {
    await act(async () => root.render(<MemoryRouter><BusinessPage /></MemoryRouter>));
    expect(host.querySelectorAll(".biz-card")).toHaveLength(12);
    expect(host.querySelector(".business-stats-grid")?.textContent).toContain("40");
    await act(async () => [...host.querySelectorAll<HTMLButtonElement>("button")].find(button => button.textContent === "Load more")!.click());
    expect(host.querySelectorAll(".biz-card")).toHaveLength(24);
  } finally { fixture.workspace.overview.businesses = previous; }
});
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.unstubAllGlobals(); });

it("loads Inbox conversations, detail and folder totals in one request", async () => {
  const original = vi.mocked(fetch).getMockImplementation()!;
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  vi.mocked(fetch).mockImplementation(async (input, init) => {
    if (String(input).startsWith("/api/email/inbox/open")) await pending;
    return original(input, init);
  });
  await act(async () => root.render(<MemoryRouter><EmailInboxPage /></MemoryRouter>));
  expect(host.querySelector(".email-folder-count")).toBeNull();
  await act(async () => release());
  expect(requests).toEqual(["/api/email/inbox/open?company=all&folder=inbox"]);
  expect([...host.querySelectorAll(".email-folder-count")].map(item => item.textContent)).toEqual(["(2)", "(4)", "(1)", "(3)", "(0)"]);
  expect(host.querySelector(".email-inbox-threads-scroll")?.textContent).toContain("Record beta");
  expect(host.querySelector(".email-inbox-detail-header")?.textContent).toContain("Record alpha");

  await act(async () => host.querySelectorAll<HTMLElement>(".email-inbox-thread-card").item(1).click());
  expect(requests.slice(1)).toEqual(["/api/companies/beta/email-inbox/threads/beta-item?includeAudit=true"]);
  expect(host.querySelector(".email-inbox-detail-header")?.textContent).toContain("Record beta");
});

it("loads Activity counts and the selected trace together, then selects the whole scope on demand", async () => {
  const original = vi.mocked(fetch).getMockImplementation()!;
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  vi.mocked(fetch).mockImplementation(async (input, init) => {
    if (String(input) === "/api/activity/page") await pending;
    return original(input, init);
  });
  await act(async () => root.render(<MemoryRouter><ActivityPage /></MemoryRouter>));
  expect([...host.querySelectorAll(".activity-stats-grid strong")].map(item => item.textContent)).toEqual(["", "", "", ""]);
  await act(async () => release());
  expect(requests).toEqual(["/api/activity/page"]);
  expect([...host.querySelectorAll(".activity-stats-grid strong")].map(item => item.textContent)).toEqual(["2", "2", "0", "0"]);
  expect(host.querySelector(".activity-trace-detail")?.textContent).toContain("Record alpha");

  await act(async () => host.querySelector<HTMLInputElement>(".biz-checkbox")!.click());
  expect(requests).toEqual(["/api/activity/page", "/api/activity/page?select=1"]);
  const selected = [...host.querySelectorAll<HTMLInputElement>(".activity-run-selection-row .biz-checkbox")];
  expect(selected).toHaveLength(2);
  expect(selected.every(input => input.checked)).toBe(true);
});

it("restores Inbox conversations and the selected body immediately while the refresh is pending", async () => {
  await act(async () => root.render(<MemoryRouter><EmailInboxPage /></MemoryRouter>));
  expect(host.querySelector(".email-inbox-detail-header")).not.toBeNull();
  await act(async () => root.unmount()); root = createRoot(host);
  const original = vi.mocked(fetch).getMockImplementation()!;
  let release!: () => void;
  const refresh = new Promise<void>(resolve => { release = resolve; });
  vi.mocked(fetch).mockImplementation(async (input, init) => { await refresh; return original(input, init); });
  await act(async () => root.render(<MemoryRouter><EmailInboxPage /></MemoryRouter>));
  expect(host.querySelectorAll(".email-inbox-thread-card")).toHaveLength(2);
  expect(host.querySelector(".email-inbox-detail-header")?.textContent).toContain("Record alpha");
  await act(async () => release());
});

it("reuses a prefetched Inbox folder and switches without a loading message", async () => {
  const original = vi.mocked(fetch).getMockImplementation()!;
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  let sentReads = 0;
  vi.mocked(fetch).mockImplementation(async (input, init) => {
    if (String(input).includes("folder=sent")) {
      sentReads++;
      await pending;
    }
    return original(input, init);
  });
  await act(async () => root.render(<MemoryRouter><EmailInboxPage /></MemoryRouter>));

  const sent = host.querySelector<HTMLButtonElement>(".email-inbox-folder-btn:nth-of-type(2)")!;
  const hover = Object.assign(new MouseEvent("pointerover", { bubbles: true }), { pointerType: "mouse" });
  await act(async () => { sent.dispatchEvent(hover); });
  await vi.waitFor(() => expect(sentReads).toBe(1));
  await act(async () => sent.click());
  const list = host.querySelector(".email-inbox-threads-scroll")!;
  expect(list.getAttribute("aria-busy")).toBe("true");
  expect(list.textContent?.trim()).toBe("");

  await act(async () => release());
  expect(list.getAttribute("aria-busy")).toBe("false");
  expect(list.querySelectorAll(".email-inbox-thread-card")).toHaveLength(2);
  expect(sentReads).toBe(1);
});

it("ignores delayed Inbox search results after the query changes", async () => {
  const original = vi.mocked(fetch).getMockImplementation()!;
  let release!: () => void;
  const oldQuery = new Promise<void>(resolve => { release = resolve; });
  vi.mocked(fetch).mockImplementation(async (input, init) => {
    const url = String(input);
    if (url.startsWith("/api/email/inbox/open") && url.includes("search=old")) await oldQuery;
    return original(input, init);
  });
  await act(async () => root.render(<MemoryRouter><EmailInboxPage /></MemoryRouter>));
  const input = host.querySelector<HTMLInputElement>('input[aria-label="emailInbox.threadsList.searchAria"]')!;
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  await act(async () => { set.call(input, "old"); input.dispatchEvent(new Event("input", { bubbles: true })); });
  await act(async () => { set.call(input, "new"); input.dispatchEvent(new Event("input", { bubbles: true })); });
  expect(host.querySelector(".email-inbox-threads-scroll")?.textContent).toContain("Newest result");
  await act(async () => release());
  expect(host.querySelector(".email-inbox-threads-scroll")?.textContent).not.toContain("Obsolete result");
});

it.each([["goals", GoalsPage], ["memory", MemoryPage]] as const)("lists companies with no business profile in the %s filter", async (resource, Page) => {
  fixture.companies.push({ id: "gamma-company", name: "Gamma Company" });
  try {
    await act(async () => root.render(<MemoryRouter><Page /></MemoryRouter>));
    const scope = host.querySelector<HTMLButtonElement>(".company-scope-trigger")!;
    expect(scope.textContent).toBe("All companies");
    await act(async () => scope.click());
    const options = [...document.querySelectorAll<HTMLElement>('[role="option"]')];
    expect(options.map(option => option.textContent)).toEqual(["All companies", "Alpha Company", "Beta Company", "Gamma Company"]);
    await act(async () => options.find(option => option.textContent === "Gamma Company")!.click());
    expect(scope.textContent).toBe("Gamma Company");
    expect(requests).toContain(`/api/${resource}/page?companyId=gamma-company`);
    expect(host.textContent).not.toContain("Record alpha");
    expect(host.textContent).not.toContain("Record beta");
    await act(async () => scope.click());
    await act(async () => [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(option => option.textContent === "All companies")!.click());
    expect(host.textContent).toContain("Record alpha");
    expect(host.textContent).toContain("Record beta");
  } finally { fixture.companies.pop(); }
});

it.each([
  ["goals", GoalsPage, "Record alpha", "Record beta"],
  ["memory", MemoryPage, "Record alpha", "Record beta"],
  ["automations", AutomationsPage, "Record alpha", "Record beta"],
  ["activity", ActivityPage, "Record alpha", "Record beta"],
  ["email", EmailSettingsPage, "alpha@example.com", "beta@example.com"],
  ["email/inbox", EmailInboxPage, "Record alpha", "Record beta"],
  ["code", CodeSettingsPage, "Record alpha", "Record beta"],
  ["business", BusinessPage, "Alpha Company", "Beta Company"],
] as const)("%s defaults to all companies, aggregates records and filters to one company", async (page, Component, first, second) => {
  await act(async () => root.render(<MemoryRouter initialEntries={[`/settings/${page}`]}><Component /></MemoryRouter>));
  const selector = host.querySelector<HTMLButtonElement>(".company-scope-trigger")!;
  const create = page === "goals" || page === "memory" || page === "automations"
    ? host.querySelector<HTMLButtonElement>(".automations-header-actions .button-primary")
    : null;
  expect(selector?.textContent).toBe("All companies");
  expect(host.textContent).toContain(first);
  expect(host.textContent).toContain(second);
  expect(requests.some(url => url.includes("/companies/all/") || url.includes("/businesses/all/"))).toBe(false);
  if (page === "goals") {
    expect(requests).toEqual(["/api/goals/page?workspace=1"]);
    expect([...host.querySelectorAll(".tab-count")].map(count => count.textContent)).toEqual(["2", "2", "0", "0"]);
  }
  if (page === "automations") {
    expect(requests).toEqual(["/api/automations/page?workspace=1"]);
    expect([...host.querySelectorAll(".tab-count")].map(count => count.textContent)).toEqual(["2", "2", "0"]);
  }
  if (page === "memory") {
    expect(requests).toEqual(["/api/memory/page?workspace=1"]);
    expect([...host.querySelectorAll(".tab-count")].map(count => count.textContent)).toEqual(["2", "2", "0", "0", "0", "0", "0"]);
    const source = host.querySelector(".memory-source-tag");
    expect(source?.textContent).toBe("memoryPage.sources.chatConfirmed");
    expect(source?.getAttribute("title")).toBe("memoryPage.sources.sourcePrefix: memoryPage.sources.chatConfirmed");
  }
  await act(async () => selector.click());
  expect(document.querySelector('[role="option"][aria-selected="true"]')?.textContent).toBe("All companies");
  await act(async () => [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(option => option.textContent === "Beta Company")!.click());
  expect(selector.textContent).toBe("Beta Company");
  expect(host.textContent).toContain(second);
  expect(page === "business" ? host.querySelector(".biz-cards-grid, .biz-cards-list")?.textContent : host.textContent).not.toContain(first);
  if (create) {
    expect(create.disabled).toBe(false);
    await act(async () => create.click());
    expect(host.querySelector(`.${page}-drawer form select`)?.textContent).toContain("Beta Company");
  }
});

it.each([
  ["goals", GoalsPage, "goals-drawer"],
  ["memory", MemoryPage, "memory-drawer"],
  ["automations", AutomationsPage, "automations-drawer"],
] as const)("creates %s in the chat company from the all-companies view", async (resource, Page, drawer) => {
  const send = vi.mocked(fetch);
  const originalFetch = send.getMockImplementation()!;
  send.mockImplementation(async (input, init) => String(input).includes("/agents?limit=100")
    ? Response.json({ agents: [], pagination: { nextCursor: null } }) : originalFetch(input, init));
  await act(async () => root.render(<MemoryRouter><Page /></MemoryRouter>));

  const scope = host.querySelector<HTMLButtonElement>(".company-scope-trigger")!;
  const create = host.querySelector<HTMLButtonElement>(".automations-header-actions .button-primary")!;
  expect(create.disabled).toBe(false);
  await act(async () => create.click());
  const form = host.querySelector<HTMLFormElement>(`.${drawer} form`)!;
  const company = form.querySelector<HTMLSelectElement>("select")!;
  expect(company.selectedOptions[0]?.textContent).toBe("Beta Company");
  expect(scope.textContent).toBe("All companies");
  expect(host.textContent).toContain("Record alpha");
  await act(async () => {
    const input = form.querySelector<HTMLInputElement>("input[required]")!;
    const setInput = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    setInput.call(input, "New record");
    input.dispatchEvent(new Event("input", { bubbles: true }));
    const textarea = form.querySelector<HTMLTextAreaElement>("textarea");
    if (textarea) {
      const setTextarea = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!;
      setTextarea.call(textarea, "Record details");
      textarea.dispatchEvent(new Event("input", { bubbles: true }));
    }
  });
  await act(async () => form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
  const writes = send.mock.calls.filter(([, init]) => init?.method === "POST");
  expect(writes.map(([path]) => path)).toEqual([`/api/companies/beta/${resource}`]);
  expect(scope.textContent).toBe("All companies");
});
