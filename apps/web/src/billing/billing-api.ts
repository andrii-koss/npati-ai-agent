import { getStoredAuthToken } from "../AuthContext";
import { readSettingsSnapshot, removeSettingsSnapshot, requestSettingsRead } from "../settings-page-cache";
import type { PlanResourceLimits } from "@npati/shared";

/**
 * NPATI Agent billing in the browser. All calls go to the Agent API (/api/billing/*); purchases are proxied by the
 * Agent to the main backend, so no second token is needed. Docs: docs/billing-plans-credits-platform-models.md.
 */

export type Interval = "month" | "year";
export interface OrderMeasurement {
  google: boolean;
  meta: boolean;
  googleRenewals?: boolean;
  visit?: { clientId: string; sessionId: number };
}

export function readAnalyticsVisit(): OrderMeasurement["visit"] {
  try {
    if (Reflect.get(navigator, "globalPrivacyControl") === true) return;
    const visit = JSON.parse(localStorage.getItem("npati_agent_analytics") ?? "null");
    if (visit?.allowed === true && visit.delivered === true && Number.isFinite(visit.lastActivityAt)
      && Date.now() - visit.lastActivityAt < 30 * 60_000
      && typeof visit.clientId === "string" && /^[a-f0-9-]{36}$/.test(visit.clientId)
      && Number.isSafeInteger(visit.sessionId) && visit.sessionId > 0) {
      return { clientId: visit.clientId, sessionId: visit.sessionId };
    }
  } catch { /* Billing still works when browser storage is unavailable. */ }
}

export interface PlanLimits extends PlanResourceLimits {
  monthly_credits: number;
  requests_per_minute: number;
  requests_per_day: number;
  max_concurrent_runs: number;
  max_context_tokens: number;
  allowed_model_tiers: Array<"basic" | "standard" | "premium">;
  can_buy_credits: boolean;
  can_auto_reload: boolean;
}

export interface CatalogPlan {
  code: string;
  name: string;
  limits: PlanLimits;
  prices: Record<Interval, { id: string; price: number; currency: string } | null>;
}

export interface CreditPack {
  code: string;
  credits: number;
  price: number;
  currency: string;
  validDays: number;
  allowedPlanCodes: string[];
}

export interface BillingAccount {
  orderMeasurement?: OrderMeasurement;
  catalog: { plans: CatalogPlan[]; creditPacks: CreditPack[] };
  account: {
    entitlements: { planCode: string; planName?: string; periodEnd?: string | null; status: "active" | "past_due"; creditCycleEnd: string };
    subscription: null | {
      id: string; planCode: string; status: string; billingInterval: Interval; amount: number; currency: string;
      autoRenew: boolean; cancelAtPeriodEnd: boolean; periodEnd: string;
      scheduled: { planCode: string; interval: Interval | null } | null;
    };
    autoReload: null | {
      enabled: boolean; thresholdCredits: number; packCode: string; packCredits: number; packPrice: number;
      currency: string; monthlyCapAmount: number; disabledReason: string | null; lastChargedAt: string | null;
    };
    cards: Array<{ id: string; cardMask: string | null; cardType: string | null; isDefault: boolean | null }>;
  };
  transactions: Array<{ id: string; type: string; status: string; amount: number; currency: string; date: string | null; description: string | null }>;
}

export interface BillingSummary {
  plan: { code: string; name: string; status: string; billingInterval: Interval | null; periodEnd: string | null; cancelAtPeriodEnd: boolean; limits: PlanLimits };
  cycle: { start: string; end: string };
  balance: { plan: number; bonus: number; purchased: number; total: number; held: number; debt: number; available: number };
  usage: {
    credits: number; calls: number; planPercentUsed: number; approxCallsLeft: number | null;
    byFeature: Array<{ feature: string; credits: number; calls: number }>;
  };
  warnings: { at80: boolean; exhausted: boolean };
  /** Npati Code runs on NPATI's servers this credit month (counted with own models too). */
  codeRuns: { planCode: string; limit: number; used: number; resetsAt: string };
  dailyRequests?: { limit: number; used: number; resetsAt: string };
}

export class BillingApiError extends Error {
  constructor(message: string, readonly status: number, readonly code: string) { super(message); }
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const token = getStoredAuthToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const response = await fetch(`/api${path}`, { ...init, headers, credentials: "same-origin" });
  const body = await response.json().catch(() => null) as { data?: T; error?: { code?: string; message?: string } } | T | null;
  const error = (body as { error?: { code?: string; message?: string } } | null)?.error;
  if (!response.ok || error) {
    throw new BillingApiError(error?.message || `HTTP ${response.status}`, response.status, error?.code || "BILLING_ERROR");
  }
  return ((body as { data?: T })?.data ?? body) as T;
}

export const billingApi = {
  summary: (signal?: AbortSignal) => call<BillingSummary>("/billing/summary", { signal }),
  account: () => call<BillingAccount>("/billing/account", { cache: "no-store" }),
  checkout: (input: { kind: "plan"; planCode: string; interval: Interval; orderMeasurement?: OrderMeasurement } | { kind: "credits"; packCode: string }) =>
    call<{ orderReference: string; formAction: string; formData: Record<string, unknown> }>("/billing/checkout", { method: "POST", body: JSON.stringify(input) }),
  buyWithSavedCard: (packCode: string) =>
    call<{ success: boolean; error?: string; cardMask?: string }>("/billing/charge-saved-card", { method: "POST", body: JSON.stringify({ packCode, confirm: true }) }),
  cancel: () => call<unknown>("/billing/cancel", { method: "POST", body: "{}" }),
  resume: () => call<unknown>("/billing/resume", { method: "POST", body: "{}" }),
  downgrade: (planCode: string, interval: Interval) =>
    call<{ effectiveAt: string }>("/billing/downgrade", { method: "POST", body: JSON.stringify({ planCode, interval }) }),
  setAutoReload: (input: { enabled: boolean; thresholdCredits: number; packCode: string; monthlyCapAmount: number }) =>
    call<unknown>("/billing/auto-reload", { method: "PUT", body: JSON.stringify(input) }),
  source: (signal?: AbortSignal) => call<AISourceState>("/billing/ai-source", { signal }),
  setSource: (source: "platform" | "own") => call<AISourceState>("/billing/ai-source", { method: "PUT", body: JSON.stringify({ source }) }),
  platformAccess: () => call<{ canManage: boolean }>("/admin/platform/access"),
};

const BILLING_ACCOUNT_KEY = "billing:account";
const BILLING_ACCOUNT_FRESH_MS = 15_000;
type BillingAccountSnapshot = { account: BillingAccount; fetchedAt: number };

export function readBillingAccount(): BillingAccount | undefined {
  const cached = readSettingsSnapshot<BillingAccountSnapshot>(BILLING_ACCOUNT_KEY);
  if (cached && Date.now() - cached.fetchedAt < BILLING_ACCOUNT_FRESH_MS) return cached.account;
}

export async function loadBillingAccount(refresh = false): Promise<BillingAccount> {
  if (refresh) removeSettingsSnapshot(BILLING_ACCOUNT_KEY);
  const cached = readBillingAccount();
  if (cached) return cached;
  const result = await requestSettingsRead(BILLING_ACCOUNT_KEY, async () => ({
    account: await billingApi.account(),
    fetchedAt: Date.now(),
  }), false);
  return result.account;
}

export interface AISourceState { source: "platform" | "own"; platformAvailable: boolean; hasOwnKey: boolean }

// ---------------------------------------------------------------- Automatic (NPATI Auto) for administrators

/** The same canonical DeepSeek Flash id the server stores (retired V4/V4.1 Flash names → deepseek-flash). */
export function canonicalModelId(model: string): string {
  return /^deepseek\/(?:DeepSeek-V4\.1-Flash|deepseek-v4\.1-flash|deepseek-v4-flash)$/i.test(model) ? "deepseek/deepseek-flash" : model;
}

export interface PlatformStats {
  since: string;
  totals: { users: number; credits: number; calls: number; costUsd: number };
  byUser: Array<{ userId: string; name: string | null; avatarUrl: string | null; registered: boolean | null; plan: string | null; credits: number; calls: number; costUsd: number; lastAt: string }>;
  byModel: Array<{ model: string; credits: number; calls: number; costUsd: number }>;
  byFeature: Array<{ feature: string; credits: number; calls: number }>;
  settings: { globalMonthlyBudgetUsd: number | null; killSwitch: boolean };
  monthCostUsd: number;
  automaticModels: Array<{ model: string; name: string; tier: string }>;
}

export const platformApi = {
  /** Model ids of My Models offered in Automatic. */
  automatic: () => call<{ models: string[] }>("/admin/platform/automatic"),
  addAutomatic: (modelId: string) => call<unknown>("/admin/platform/automatic", { method: "POST", body: JSON.stringify({ modelId }) }),
  removeAutomatic: (modelId: string) => call<unknown>(`/admin/platform/automatic?modelId=${encodeURIComponent(modelId)}`, { method: "DELETE" }),
  stats: (days: number) => call<PlatformStats>(`/admin/platform/stats?days=${days}`),
  saveSettings: (input: { globalMonthlyBudgetUsd: number | null; killSwitch: boolean }) => call<unknown>("/admin/platform/settings", { method: "PUT", body: JSON.stringify(input) }),
};

/** Sends the browser to WayForPay with the signed form from the backend (arrays as productName[] …). */
export function submitPaymentForm(action: string, data: Record<string, unknown>) {
  const form = document.createElement("form");
  form.method = "POST";
  form.action = action;
  form.acceptCharset = "utf-8";
  form.style.display = "none";
  const add = (name: string, value: unknown) => {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = String(value);
    form.appendChild(input);
  };
  for (const [key, value] of Object.entries(data)) {
    if (value === null || value === undefined) continue;
    if (Array.isArray(value)) value.forEach((item) => add(`${key}[]`, item));
    else add(key, value);
  }
  document.body.appendChild(form);
  form.submit();
}

/** Approximate credits for a Code task, from the billing plan document (section 12.3). */
export const CREDITS_PER_CODE_TASK = 110;

export function formatMoney(amount: number, currency: string, locale?: string) {
  try {
    return new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: amount % 1 === 0 ? 0 : 2 }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
}

export function formatNumber(value: number, locale?: string) {
  return new Intl.NumberFormat(locale).format(value);
}

export function billingUsagePercent(used: number, limit: number) {
  return limit > 0 ? Math.floor(Math.min(limit, Math.max(0, used)) * 100 / limit) : 100;
}

// ---------------------------------------------------------------- "credits used up" signal for the whole app

export interface CreditsExhaustedDetail {
  planCode: string;
  canBuyCredits: boolean;
  canAutoReload: boolean;
  creditCycleEnd?: string;
  actions: Array<"buy_credits" | "auto_reload" | "upgrade" | "use_own_model">;
}

const EXHAUSTED_EVENT = "npati:credits-exhausted";

/** Call with an API error body; opens the Credits dialog when it is CREDITS_EXHAUSTED. Returns true if it was. */
export function reportBillingError(body: unknown): boolean {
  type BillingError = Partial<CreditsExhaustedDetail> & { code?: string; available?: number; held?: number };
  const payload = body as (BillingError & { error?: BillingError }) | null;
  const error = payload?.error ?? payload;
  // Older API instances also sent CREDITS_EXHAUSTED for an unaffordable request with credits remaining.
  if (error?.code !== "CREDITS_EXHAUSTED" || (error.available ?? 0) + (error.held ?? 0) > 0) return false;
  window.dispatchEvent(new CustomEvent<CreditsExhaustedDetail>(EXHAUSTED_EVENT, {
    detail: {
      planCode: error.planCode ?? "free",
      canBuyCredits: Boolean(error.canBuyCredits),
      canAutoReload: Boolean(error.canAutoReload),
      creditCycleEnd: error.creditCycleEnd,
      actions: error.actions ?? ["upgrade", "use_own_model"],
    },
  }));
  return true;
}

export function onCreditsExhausted(listener: (detail: CreditsExhaustedDetail) => void) {
  const handler = (event: Event) => listener((event as CustomEvent<CreditsExhaustedDetail>).detail);
  window.addEventListener(EXHAUSTED_EVENT, handler);
  return () => window.removeEventListener(EXHAUSTED_EVENT, handler);
}
