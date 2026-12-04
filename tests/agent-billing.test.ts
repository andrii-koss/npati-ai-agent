import { randomUUID } from "node:crypto";
import Fastify from "fastify";
import { Pool } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { runMigration102 } from "../packages/workspace/src/migration-102";
import { runMigration105 } from "../packages/workspace/src/migration-105";
import { runMigration106 } from "../packages/workspace/src/migration-106";
import { allocateDebit, CreditLedger, InsufficientCreditsError } from "../apps/agent-api/src/billing/credit-ledger";
import { creditsForUsage, DEFAULT_PLATFORM_PRICES, estimateCredits, peakCostUsdMicros, tierAllowed } from "../apps/agent-api/src/billing/credit-pricing";
import { signBillingBody, verifyBillingSignature, BILLING_SIGNATURE_HEADER } from "../apps/agent-api/src/billing/billing-signing";
import { AgentBillingService, BillingPolicyError, CreditsExhaustedError, isExpiredCreatorPlan, planGrantKey } from "../apps/agent-api/src/billing/billing-service";
import type { BackendBillingEvent, BackendEntitlements, BillingBackendClient } from "../apps/agent-api/src/billing/billing-backend-client";
import { registerBillingRoutes } from "../apps/agent-api/src/billing/billing-routes";
import { PLAN_RESOURCE_FIELDS, planResourceCopy, planResourceLimit } from "@npati/shared";
import { PlanResourceLimitError } from "@npati/workspace";
import { chatBillingMessage } from "../apps/agent-api/src/chat-billing-notice";
import type { CompanyChatLanguage } from "../apps/agent-api/src/company-chat-i18n";

const flash = DEFAULT_PLATFORM_PRICES["deepseek/deepseek-flash"]!;
const pro = DEFAULT_PLATFORM_PRICES["deepseek/deepseek-v4-pro"]!;

describe("plan resource limits", () => {
  it("uses configured values and defaults only absent fields to zero", () => {
    for (const resource of Object.keys(PLAN_RESOURCE_FIELDS) as Array<keyof typeof PLAN_RESOURCE_FIELDS>) {
      expect(planResourceLimit({}, resource)).toBe(0);
    }
    expect(planResourceLimit({ max_companies: 0 }, "companies")).toBe(0);
    expect(planResourceLimit({ max_databases: null }, "databases")).toBeNull();
    expect(planResourceLimit({ max_projects: 12 }, "projects")).toBe(12);
  });

  it("uses backend updates at the next resource creation check", async () => {
    const getEntitlements = vi.fn()
      .mockResolvedValueOnce({ limits: {} })
      .mockResolvedValueOnce({ limits: { max_companies: 7 } })
      .mockRejectedValueOnce(new Error("Backend unreachable"));
    const pool = new Pool();
    const service = new AgentBillingService(pool, {
      getEntitlements, listEvents: async () => [], triggerAutoReload: async () => ({ charged: false }),
    });
    try {
      await expect(service.resourceLimit("fixture-user", "companies")).resolves.toBe(0);
      await expect(service.resourceLimit("fixture-user", "companies")).resolves.toBe(7);
      await expect(service.resourceLimit("fixture-user", "companies")).rejects.toMatchObject({ code: "BILLING_UNAVAILABLE" });
    } finally {
      await pool.end();
    }
  });

  it("treats only a creator plan past its period end as expired", () => {
    const now = new Date("2026-11-21T00:00:00Z");
    expect(isExpiredCreatorPlan({ planCode: "creator", periodEnd: "2026-11-20T00:00:00Z" }, now)).toBe(true);
    expect(isExpiredCreatorPlan({ planCode: "creator", periodEnd: "2026-11-21T00:00:00Z" }, now)).toBe(true);
    expect(isExpiredCreatorPlan({ planCode: "creator", periodEnd: "2026-11-22T00:00:00Z" }, now)).toBe(false);
    expect(isExpiredCreatorPlan({ planCode: "pro", periodEnd: "2026-11-20T00:00:00Z" }, now)).toBe(false);
    expect(isExpiredCreatorPlan({ planCode: "creator", periodEnd: null }, now)).toBe(false);
  });

  it("names every restricted resource and links to billing in each chat language", () => {
    const languages: CompanyChatLanguage[] = ["en", "uk", "ru", "de", "fr", "es", "it", "pl", "pt", "nl", "tr", "zh", "ja", "ko", "ar", "hi"];
    for (const language of languages) {
      const labels = planResourceCopy(language);
      for (const resource of Object.keys(PLAN_RESOURCE_FIELDS) as Array<keyof typeof PLAN_RESOURCE_FIELDS>) {
        const message = chatBillingMessage(new PlanResourceLimitError(resource, 3, 4), language);
        expect(message).toContain(`**${labels[resource]}**`);
        expect(message).toContain(new Intl.NumberFormat(language).format(4));
        expect(message.match(/\/settings\/billing/g)).toHaveLength(1);
      }
    }
  });
});

describe("credit pricing (docs section 12)", () => {
  it("prices a chat message and an Npati Code task as the plan document estimates", () => {
    // Chat: 6k input (50% cached), 1.5k output → ≈ 3 credits on Flash, ≈ 10 on V4-Pro.
    const chat = { inputTokens: 3000, cachedInputTokens: 3000, outputTokens: 1500 };
    expect(creditsForUsage(flash, chat)).toBe(3);
    expect(creditsForUsage(pro, chat)).toBe(10);
    // One Npati Code call: 6k miss + 34k hit + 2k output ≈ 4.4 credits; a 25-call task ≈ 110.
    const call = { inputTokens: 6000, cachedInputTokens: 34000, outputTokens: 2000 };
    expect(creditsForUsage(flash, call) * 25).toBeGreaterThanOrEqual(100);
    expect(creditsForUsage(flash, call) * 25).toBeLessThanOrEqual(125);
    expect(peakCostUsdMicros(flash, call)).toBe(4404);
  });

  it("charges at least one credit for any usage and nothing for none", () => {
    expect(creditsForUsage(flash, { inputTokens: 1, cachedInputTokens: 0, outputTokens: 0 })).toBe(1);
    expect(creditsForUsage(flash, { inputTokens: 0, cachedInputTokens: 0, outputTokens: 0 })).toBe(0);
    expect(creditsForUsage(flash, { inputTokens: -5, cachedInputTokens: Number.NaN, outputTokens: 0 })).toBe(0);
  });

  it("reserves an upper bound: the whole prompt as cache misses plus the maximum output", () => {
    expect(estimateCredits(flash, 10_000, 4_000)).toBe(creditsForUsage(flash, { inputTokens: 10_000, cachedInputTokens: 0, outputTokens: 4_000 }));
  });

  it("checks model tiers against the plan", () => {
    expect(tierAllowed(["basic"], "standard")).toBe(false);
    expect(tierAllowed(["basic", "standard"], "standard")).toBe(true);
    expect(tierAllowed(undefined, "basic")).toBe(false);
  });
});

describe("spending order", () => {
  const at = (iso: string) => new Date(iso);
  it("spends plan, then bonus, then purchased; the soonest-expiring portion first", () => {
    const { takes, shortfall } = allocateDebit([
      { id: "purchased", wallet: "purchased", remaining: 1000, expiresAt: at("2027-11-01"), createdAt: at("2026-11-01") },
      { id: "bonus", wallet: "bonus", remaining: 50, expiresAt: at("2027-02-01"), createdAt: at("2026-11-02") },
      { id: "plan", wallet: "plan", remaining: 100, expiresAt: at("2026-12-01"), createdAt: at("2026-11-01") },
    ], 200);
    expect(takes).toEqual([{ id: "plan", take: 100 }, { id: "bonus", take: 50 }, { id: "purchased", take: 50 }]);
    expect(shortfall).toBe(0);
  });

  it("reports what no grant could cover", () => {
    expect(allocateDebit([{ id: "p", wallet: "plan", remaining: 10, expiresAt: null, createdAt: new Date() }], 25).shortfall).toBe(15);
  });
});

describe("billing event signature", () => {
  const secret = "s".repeat(40);
  it("accepts a fresh signature and refuses replays, altered bodies and wrong secrets", () => {
    const body = JSON.stringify({ id: "e1" });
    const header = signBillingBody(body, secret, 2_000_000);
    expect(verifyBillingSignature(body, header, secret, 2_000_200)).toBe(true);
    expect(verifyBillingSignature(body, header, secret, 2_000_301)).toBe(false);
    expect(verifyBillingSignature(body + " ", header, secret, 2_000_200)).toBe(false);
    expect(verifyBillingSignature(body, header, "t".repeat(40), 2_000_200)).toBe(false);
    expect(verifyBillingSignature(body, header, undefined, 2_000_200)).toBe(false);
  });

  it("the events route refuses unsigned events and passes signed ones to the service", async () => {
    const processed: BackendBillingEvent[] = [];
    const billing = { processEvent: async (event: BackendBillingEvent) => { processed.push(event); return true; } } as unknown as AgentBillingService;
    const app = Fastify();
    registerBillingRoutes(app, { auth: { authenticate: async () => { throw new Error("no user routes here"); } } as never, billing, eventsSecret: secret });
    const event = { id: randomUUID(), seq: 1, userId: "u1", type: "credits_granted", payload: { wallet: "purchased", credits: 10 }, createdAt: new Date().toISOString() };
    const body = JSON.stringify(event);
    const unsigned = await app.inject({ method: "POST", url: "/internal/billing/events", payload: body, headers: { "content-type": "application/json" } });
    expect(unsigned.statusCode).toBe(401);
    const signed = await app.inject({ method: "POST", url: "/internal/billing/events", payload: body, headers: { "content-type": "application/json", [BILLING_SIGNATURE_HEADER]: signBillingBody(body, secret) } });
    expect(signed.statusCode).toBe(200);
    expect(processed).toHaveLength(1);
    expect(processed[0]!.id).toBe(event.id);
    await app.close();
  });
});

// ---------------------------------------------------------------- Postgres integration

const databaseUrl = process.env.NPATI_BILLING_TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("credit ledger on Postgres", () => {
  let pool: Pool;
  let ledger: CreditLedger;
  const user = () => `user-${randomUUID()}`;

  beforeAll(async () => {
    pool = new Pool({ connectionString: databaseUrl, max: 30 });
    const client = await pool.connect();
    await client.query("SELECT pg_advisory_lock(918273)"); // test files share one database: migrate one at a time
    try { await runMigration102(client); await runMigration105(client); await runMigration106(client); } finally { await client.query("SELECT pg_advisory_unlock(918273)").catch(() => undefined); client.release(); }
    ledger = new CreditLedger(pool);
  });
  afterAll(async () => { await pool?.end(); });

  it("grants are idempotent and spending follows plan → bonus → purchased", async () => {
    const id = user();
    expect(await ledger.grant({ userId: id, wallet: "purchased", amount: 500, expiresAt: null, sourceKey: `t:${id}:p` })).toBe(true);
    expect(await ledger.grant({ userId: id, wallet: "purchased", amount: 500, expiresAt: null, sourceKey: `t:${id}:p` })).toBe(false);
    await ledger.grant({ userId: id, wallet: "plan", amount: 100, expiresAt: new Date(Date.now() + 86_400_000), sourceKey: `t:${id}:plan` });
    await ledger.reserve({ userId: id, requestId: `${id}:r1`, amount: 150, ttlMs: 60_000 });
    const settled = await ledger.settle({ requestId: `${id}:r1`, userId: id, credits: 150, provider: "deepseek", model: "deepseek-flash", inputTokens: 1, cachedInputTokens: 0, outputTokens: 1, costUsdMicros: 1, feature: "chat" });
    expect(settled).toMatchObject({ charged: 150, shortfall: 0, alreadySettled: false });
    const again = await ledger.settle({ requestId: `${id}:r1`, userId: id, credits: 150, provider: "deepseek", model: "deepseek-flash", inputTokens: 1, cachedInputTokens: 0, outputTokens: 1, costUsdMicros: 1, feature: "chat" });
    expect(again.alreadySettled).toBe(true);
    const balance = await ledger.balance(id);
    expect(balance).toMatchObject({ plan: 0, purchased: 450, held: 0, available: 450 });
  });

  it("parallel calls of one user cannot reserve past the balance", async () => {
    const id = user();
    await ledger.grant({ userId: id, wallet: "plan", amount: 1000, expiresAt: null, sourceKey: `t:${id}:plan` });
    const results = await Promise.allSettled(Array.from({ length: 25 }, (_, index) =>
      ledger.reserve({ userId: id, requestId: `${id}:r${index}`, amount: 100, ttlMs: 60_000 })));
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(10);
    const refused = results.filter((result): result is PromiseRejectedResult => result.status === "rejected");
    expect(refused).toHaveLength(15);
    expect(refused.every((result) => result.reason instanceof InsufficientCreditsError)).toBe(true);
    expect((await ledger.balance(id)).available).toBe(0);
  });

  it("an overdraft becomes a debt that the next grant pays first", async () => {
    const id = user();
    await ledger.grant({ userId: id, wallet: "plan", amount: 10, expiresAt: null, sourceKey: `t:${id}:plan` });
    await expect(ledger.reserve({ userId: id, requestId: `${id}:no`, amount: 30, ttlMs: 60_000 })).rejects.toBeInstanceOf(InsufficientCreditsError);
    await ledger.reserve({ userId: id, requestId: `${id}:yes`, amount: 30, ttlMs: 60_000, overdraft: 25 });
    const settled = await ledger.settle({ requestId: `${id}:yes`, userId: id, credits: 30, provider: "deepseek", model: "deepseek-flash", inputTokens: 1, cachedInputTokens: 0, outputTokens: 1, costUsdMicros: 1, feature: "code" });
    expect(settled).toMatchObject({ charged: 10, shortfall: 20 });
    expect((await ledger.balance(id))).toMatchObject({ debt: 20, available: -20 });
    await ledger.grant({ userId: id, wallet: "purchased", amount: 100, expiresAt: null, sourceKey: `t:${id}:buy` });
    expect((await ledger.balance(id))).toMatchObject({ debt: 0, purchased: 80, available: 80 });
  });

  it("released and expired holds give the credits back", async () => {
    const id = user();
    await ledger.grant({ userId: id, wallet: "plan", amount: 100, expiresAt: null, sourceKey: `t:${id}:plan` });
    await ledger.reserve({ userId: id, requestId: `${id}:a`, amount: 60, ttlMs: 60_000 });
    await ledger.release(`${id}:a`);
    await ledger.reserve({ userId: id, requestId: `${id}:b`, amount: 60, ttlMs: 1 });
    await new Promise((resolve) => setTimeout(resolve, 20));
    await ledger.releaseExpired();
    expect((await ledger.balance(id)).available).toBe(100);
  });
});

describe.skipIf(!databaseUrl)("billing service and backend events on Postgres", () => {
  let pool: Pool;
  const cycleStart = new Date(Date.UTC(2026, 10, 1));
  const cycleEnd = new Date(Date.UTC(2026, 11, 1));
  const now = () => new Date(Date.UTC(2026, 10, 15));
  const limits = (plan: "free" | "pro") => plan === "free"
    ? { monthly_credits: 600, requests_per_minute: 10, requests_per_day: 40, max_concurrent_runs: 1, max_context_tokens: 128_000, allowed_model_tiers: ["basic"], can_buy_credits: false, can_auto_reload: false }
    : { monthly_credits: 8000, requests_per_minute: 30, requests_per_day: 3000, max_concurrent_runs: 3, max_context_tokens: 1_000_000, allowed_model_tiers: ["basic", "standard"], can_buy_credits: true, can_auto_reload: true };
  const entitlements = (userId: string, plan: "free" | "pro", extra: Partial<BackendEntitlements> = {}): BackendEntitlements => ({
    userId, planCode: plan, planName: plan === "free" ? "Free" : "Pro", limits: limits(plan), status: "active",
    billingInterval: plan === "free" ? null : "month", periodStart: null, periodEnd: null,
    creditCycleStart: cycleStart.toISOString(), creditCycleEnd: cycleEnd.toISOString(), cancelAtPeriodEnd: false,
    autoReloadThreshold: null, ...extra,
  });
  class FakeBackend implements BillingBackendClient {
    plans = new Map<string, BackendEntitlements>();
    events: BackendBillingEvent[] = [];
    reloads: Array<{ userId: string; available: number }> = [];
    async getEntitlements(userId: string) { return this.plans.get(userId) ?? entitlements(userId, "free"); }
    async listEvents(after: number) { return this.events.filter((event) => event.seq > after); }
    async triggerAutoReload(userId: string, available: number) { this.reloads.push({ userId, available }); return { charged: false }; }
  }

  beforeAll(async () => {
    pool = new Pool({ connectionString: databaseUrl, max: 10 });
    const client = await pool.connect();
    await client.query("SELECT pg_advisory_lock(918273)"); // test files share one database: migrate one at a time
    try { await runMigration102(client); await runMigration105(client); await runMigration106(client); } finally { await client.query("SELECT pg_advisory_unlock(918273)").catch(() => undefined); client.release(); }
  });
  beforeEach(async () => { await pool.query("UPDATE billing_event_cursor SET last_seq = 0"); });
  afterAll(async () => { await pool?.end(); });

  it("a Creator Trial past its end is never served from the cache, while a paid plan still is when the backend is down", async () => {
    let currentTime = new Date(Date.UTC(2026, 10, 15));
    const trialEnd = new Date(Date.UTC(2026, 10, 20));
    let backendDown = false;
    const backend = new FakeBackend();
    const original = backend.getEntitlements.bind(backend);
    backend.getEntitlements = async (userId: string) => { if (backendDown) throw new Error("backend unreachable"); return original(userId); };
    const billing = new AgentBillingService(pool, backend, () => currentTime);

    const creator = randomUUID();
    backend.plans.set(creator, entitlements(creator, "pro", {
      planCode: "creator", planName: "Creator Trial", billingInterval: null,
      periodStart: cycleStart.toISOString(), periodEnd: trialEnd.toISOString(), creditCycleEnd: trialEnd.toISOString(),
      cancelAtPeriodEnd: true, limits: { ...limits("pro"), monthly_credits: 500, can_buy_credits: false, can_auto_reload: false },
    }));
    expect((await billing.entitlements(creator)).planCode).toBe("creator");
    expect((await billing.ledger.balance(creator, currentTime)).plan).toBe(500);

    const paid = randomUUID();
    backend.plans.set(paid, entitlements(paid, "pro"));
    expect((await billing.entitlements(paid)).planCode).toBe("pro");

    // The trial ends while the backend cannot be reached: the creator plan is refused, the paid plan keeps working.
    currentTime = new Date(Date.UTC(2026, 10, 21));
    backendDown = true;
    await expect(billing.entitlements(creator)).rejects.toMatchObject({ code: "BILLING_UNAVAILABLE" });
    expect((await billing.entitlements(paid)).planCode).toBe("pro");

    // Once the backend answers again the account gets the plan that applies now (here Free); nothing is deleted.
    backendDown = false;
    backend.plans.delete(creator);
    expect((await billing.entitlements(creator)).planCode).toBe("free");
  });

  it("a Free user gets the monthly 600 credits once, cannot use Smart, and is told to upgrade (not to buy)", async () => {
    const backend = new FakeBackend();
    const billing = new AgentBillingService(pool, backend, now);
    const id = randomUUID();
    await billing.entitlements(id);
    await billing.entitlements(id);
    expect((await billing.ledger.balance(id, now())).plan).toBe(600);
    await expect(billing.reserveCall({ userId: id, requestId: `${id}:smart`, price: pro, promptTokens: 1000, maxOutputTokens: 1000 }))
      .rejects.toMatchObject({ code: "MODEL_NOT_IN_PLAN" });
    const error = await billing.reserveCall({ userId: id, requestId: `${id}:big`, price: flash, promptTokens: 100_000, maxOutputTokens: 600_000 }).catch((e) => e); // ≈ 750 credits > 600
    expect(error).toBeInstanceOf(CreditsExhaustedError);
    expect((error as CreditsExhaustedError).details.actions).toEqual(["upgrade", "use_own_model"]);
    expect((error as CreditsExhaustedError).details.canBuyCredits).toBe(false);
    expect(error).not.toBeInstanceOf(BillingPolicyError);
  });

  it("counts one daily request for multiple provider calls, including retries, and admits only one concurrent turn at the last slot", async () => {
    const backend = new FakeBackend();
    const userId = randomUUID();
    let currentTime = new Date(Date.UTC(2026, 10, 15, 23, 59));
    const billing = new AgentBillingService(pool, backend, () => currentTime);
    backend.plans.set(userId, entitlements(userId, "free", { limits: { ...limits("free"), monthly_credits: 100, requests_per_day: 2 } }));
    const reserve = (planRequestId: string) => billing.reserveCall({
      userId, requestId: randomUUID(), planRequestId, price: flash, promptTokens: 100, maxOutputTokens: 100,
    });
    const firstTurn = randomUUID();
    await Promise.all([reserve(firstTurn), reserve(firstTurn), reserve(firstTurn)]);
    expect((await billing.summary(userId)).dailyRequests).toEqual({ limit: 2, used: 1, resetsAt: "2026-11-16T00:00:00.000Z" });
    const concurrent = await Promise.allSettled([reserve(randomUUID()), reserve(randomUUID())]);
    expect(concurrent.filter((item) => item.status === "fulfilled")).toHaveLength(1);
    expect(concurrent.find((item) => item.status === "rejected")).toMatchObject({ reason: { code: "PLAN_DAILY_LIMIT", retryAfterSeconds: 60 } });
    await expect(reserve(firstTurn)).resolves.toHaveProperty("reservationId");
    const exhausted = await billing.summary(userId);
    expect(exhausted.dailyRequests.used).toBe(2);
    expect(exhausted.balance.available).toBeGreaterThan(0);
    currentTime = new Date("2026-11-16T00:00:00.000Z");
    await expect(reserve(randomUUID())).resolves.toHaveProperty("reservationId");
    expect((await billing.summary(userId)).dailyRequests.used).toBe(1);
  });

  it("admits a request within the last credit and reports exhaustion only after it is spent", async () => {
    const backend = new FakeBackend();
    const userId = randomUUID();
    backend.plans.set(userId, entitlements(userId, "free", { limits: { ...limits("free"), monthly_credits: 100 } }));
    const billing = new AgentBillingService(pool, backend, now);
    const reserve = (promptTokens: number) => billing.reserveCall({
      userId, requestId: randomUUID(), price: flash, promptTokens, maxOutputTokens: 32_768, allowSmallerResponse: true,
    });
    const charge = (requestId: string, inputTokens: number, outputTokens = 256) => billing.settleCall({
      userId, requestId, price: flash, usage: { inputTokens, cachedInputTokens: 0, outputTokens },
      provider: "deepseek", model: "deepseek/deepseek-flash", feature: "chat",
    });
    const previousRequest = `${userId}:previous`;
    await billing.reserveCall({ userId, requestId: previousRequest, price: flash, promptTokens: 100_000, maxOutputTokens: 57_500 });
    await charge(previousRequest, 100_000, 57_500);

    await expect(reserve(16_000)).rejects.toMatchObject({ code: "INSUFFICIENT_CREDITS", details: { available: 1, required: 5 } });
    expect(await billing.summary(userId)).toMatchObject({ usage: { planPercentUsed: 99 }, warnings: { exhausted: false } });
    const lastRequest = `${userId}:last`;
    await expect(billing.reserveCall({ userId, requestId: lastRequest, price: flash, promptTokens: 100, maxOutputTokens: 32_768, allowSmallerResponse: true }))
      .resolves.toMatchObject({ amount: 1 });
    await expect(reserve(100)).rejects.toMatchObject({ code: "INSUFFICIENT_CREDITS", details: { available: 0, held: 1 } });
    expect(await billing.summary(userId)).toMatchObject({ usage: { planPercentUsed: 99 }, warnings: { exhausted: false } });

    await charge(lastRequest, 100);
    await expect(reserve(100)).rejects.toMatchObject({ code: "CREDITS_EXHAUSTED", details: { available: 0 } });
    expect(await billing.summary(userId)).toMatchObject({ usage: { planPercentUsed: 100 }, warnings: { exhausted: true } });
  });

  it("keeps the rolling minute cap across UTC midnight", async () => {
    const backend = new FakeBackend();
    const userId = randomUUID();
    let currentTime = new Date("2026-11-15T23:59:40Z");
    const billing = new AgentBillingService(pool, backend, () => currentTime);
    backend.plans.set(userId, entitlements(userId, "free", { limits: { ...limits("free"), requests_per_minute: 1 } }));
    const reserve = () => billing.reserveCall({ userId, requestId: randomUUID(), price: flash, promptTokens: 100, maxOutputTokens: 100 });
    await reserve();
    currentTime = new Date("2026-11-16T00:00:00Z");
    await expect(reserve()).rejects.toMatchObject({ code: "PLAN_RATE_LIMITED", retryAfterSeconds: 40 });
    currentTime = new Date("2026-11-16T00:00:40Z");
    await expect(reserve()).resolves.toHaveProperty("reservationId");
  });

  it("a purchase event upgrades the plan, keeps a plan grant the Agent already made, and is applied once", async () => {
    const backend = new FakeBackend();
    const billing = new AgentBillingService(pool, backend, now);
    const id = randomUUID();
    await billing.entitlements(id); // free: 600 plan credits
    const proCycleStart = new Date(Date.UTC(2026, 10, 15)).toISOString();
    const proEnt = entitlements(id, "pro", { creditCycleStart: proCycleStart, creditCycleEnd: new Date(Date.UTC(2026, 11, 15)).toISOString(), periodStart: proCycleStart, periodEnd: new Date(Date.UTC(2026, 11, 15)).toISOString() });
    // The Agent fetched Pro before the event arrived (race): the Pro grant exists already.
    await billing.ledger.grant({ userId: id, wallet: "plan", amount: 8000, expiresAt: new Date(proEnt.creditCycleEnd), sourceKey: planGrantKey(proEnt) });
    const event: BackendBillingEvent = { id: randomUUID(), seq: 1000 + Math.floor(Math.random() * 1e6), userId: id, type: "subscription_changed", payload: { ...proEnt, resetPlanCredits: true }, createdAt: now().toISOString() };
    expect(await billing.processEvent(event)).toBe(true);
    expect(await billing.processEvent(event)).toBe(false);
    const balance = await billing.ledger.balance(id, now());
    expect(balance.plan).toBe(8000); // Free credits burned, Pro grant kept, not doubled
    const ent = await billing.entitlements(id);
    expect(ent.planCode).toBe("pro");
  });

  it("an older event cannot overwrite a newer plan", async () => {
    const billing = new AgentBillingService(pool, new FakeBackend(), now);
    const id = randomUUID();
    const base = 5_000_000 + Math.floor(Math.random() * 1e6);
    await billing.processEvent({ id: randomUUID(), seq: base + 2, userId: id, type: "subscription_changed", payload: { ...entitlements(id, "pro"), resetPlanCredits: true }, createdAt: now().toISOString() });
    await billing.processEvent({ id: randomUUID(), seq: base + 1, userId: id, type: "subscription_changed", payload: { ...entitlements(id, "free"), resetPlanCredits: true }, createdAt: now().toISOString() });
    expect((await billing.entitlements(id)).planCode).toBe("pro");
  });

  it("purchased credits arrive once, catch-up fills a missed delivery, and low balance asks the backend to auto-reload", async () => {
    const backend = new FakeBackend();
    const billing = new AgentBillingService(pool, backend, now);
    const id = randomUUID();
    backend.plans.set(id, entitlements(id, "pro", { autoReloadThreshold: 11_000 }));
    await billing.entitlements(id);
    const txn = randomUUID();
    const purchase: BackendBillingEvent = { id: randomUUID(), seq: 1, userId: id, type: "credits_granted", payload: { wallet: "purchased", credits: 3000, expiresAt: null, sourceTransactionId: txn }, createdAt: now().toISOString() };
    backend.events = [purchase];
    expect(await billing.catchUpEvents()).toBe(1);
    expect(await billing.catchUpEvents()).toBe(0);
    expect((await billing.ledger.balance(id, now())).purchased).toBe(3000);

    const requestId = `${id}:call`;
    await billing.reserveCall({ userId: id, requestId, price: flash, promptTokens: 6000, maxOutputTokens: 2000 });
    const settled = await billing.settleCall({ userId: id, requestId, price: flash, usage: { inputTokens: 40_000, cachedInputTokens: 0, outputTokens: 2000 }, provider: "deepseek", model: "deepseek-flash", feature: "chat" });
    expect(settled.credits).toBe(14);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(backend.reloads.some((reload) => reload.userId === id)).toBe(true);
    const summary = await billing.summary(id);
    expect(summary.usage.calls).toBe(1);
    expect(summary.balance.plan).toBe(8000 - 14);
  });
});

describe("billing account routes (refund check and purchase proxy)", () => {
  const key = "k".repeat(40);
  const build = async (calls: Array<{ userId: string; action: string; body: unknown }>) => {
    const { registerBillingAccountRoutes } = await import("../apps/agent-api/src/billing/billing-routes");
    const forgotten: string[] = [];
    const billing = {
      ledger: { refundCheck: async () => ({ creditsUsed: 120, grantAmount: 3000, grantRemaining: 3000 }) },
      backendClient: {
        userAction: async (userId: string, action: string, body: unknown) => {
          calls.push({ userId, action, body });
          return action === "checkout"
            ? { status: 409, body: { success: false, error: { code: "ALREADY_SUBSCRIBED", message: "You already have this plan." } } }
            : { status: 200, body: { success: true, data: { ok: true } } };
        },
      },
      forget: async (userId: string) => { forgotten.push(userId); },
    } as unknown as AgentBillingService;
    const app = Fastify();
    registerBillingAccountRoutes(app, { auth: { authenticate: async () => ({ userId: "user-1", workspaceId: "w", permissions: [] }) } as never, billing });
    return { app, forgotten };
  };

  it("refund-check needs the internal key", async () => {
    process.env.AGENT_BILLING_INTERNAL_KEY = key;
    const { app } = await build([]);
    const url = `/internal/billing/users/u1/refund-check?from=2026-11-01T00:00:00Z&to=2026-11-10T00:00:00Z&sourceTransactionId=${randomUUID()}&wallet=purchased`;
    expect((await app.inject({ method: "GET", url })).statusCode).toBe(403);
    expect((await app.inject({ method: "GET", url, headers: { "x-npati-agent-key": "wrong".padEnd(40, "x") } })).statusCode).toBe(403);
    const ok = await app.inject({ method: "GET", url, headers: { "x-npati-agent-key": key } });
    expect(ok.statusCode).toBe(200);
    expect(ok.json()).toEqual({ creditsUsed: 120, grantAmount: 3000, grantRemaining: 3000 });
    await app.close();
  });

  it("purchases act as the signed-in user, pass the backend's answer through and refresh entitlements", async () => {
    const calls: Array<{ userId: string; action: string; body: unknown }> = [];
    const { app, forgotten } = await build(calls);
    const refused = await app.inject({ method: "POST", url: "/billing/checkout", payload: { kind: "plan", planCode: "pro", interval: "year", userId: "someone-else" } });
    expect(refused.statusCode).toBe(409);
    expect(refused.json().error.code).toBe("ALREADY_SUBSCRIBED");
    expect(calls[0]).toMatchObject({ userId: "user-1", action: "checkout" });
    expect((await app.inject({ method: "POST", url: "/billing/cancel", payload: {} })).statusCode).toBe(200);
    expect(forgotten).toEqual(["user-1", "user-1"]);
    await app.close();
  });

  it("forwards renewal measurement only with the Google checkout choice", async () => {
    const calls: Array<{ userId: string; action: string; body: unknown }> = [];
    const { app } = await build(calls);
    try {
      for (const google of [false, true]) {
        await app.inject({ method: "POST", url: "/billing/checkout", payload: {
          kind: "plan", planCode: "pro", interval: "year", orderMeasurement: { google, googleRenewals: true },
        } });
      }
      expect(calls.map(({ body }) => body)).toMatchObject([
        { orderMeasurement: { google: false, googleRenewals: false } },
        { orderMeasurement: { google: true, googleRenewals: true } },
      ]);
    } finally {
      await app.close();
    }
  });
});

describe("Npati Code runs on NPATI's servers (plan limit)", () => {
  it("admission refuses before the queue and records only granted runs", async () => {
    const { createCodeRunAdmission } = await import("../apps/agent-api/src/code-run-admission");
    const events: string[] = [];
    const queue = { acquire: async () => { events.push("acquire"); return { release: () => { events.push("release"); } } as never; }, canAdmit: () => true } as never;
    const rate = { check: () => ({ allowed: true }), assertWithinLimit: () => events.push("rate"), record: () => events.push("rate-record") } as never;
    let allowed = true;
    let claimAvailable = true;
    const plan = {
      assert: async () => { events.push("plan"); if (!allowed) throw new BillingPolicyError("limit", 429, "CODE_RUN_PLAN_LIMIT"); },
      claim: async () => { events.push("claim"); if (!claimAvailable) throw new BillingPolicyError("limit", 429, "CODE_RUN_PLAN_LIMIT"); },
    };
    const admission = createCodeRunAdmission(queue, rate, () => plan);
    const ticket = { workspaceId: "w", userId: "u", companyId: "c", sessionId: "s" };
    await admission.admit(ticket);
    expect(events).toEqual(["plan", "rate", "acquire", "claim", "rate-record"]);
    events.length = 0; allowed = false;
    await expect(admission.admit(ticket)).rejects.toMatchObject({ code: "CODE_RUN_PLAN_LIMIT", status: 429 });
    expect(events).toEqual(["plan"]);
    events.length = 0; allowed = true; claimAvailable = false;
    await expect(admission.admit(ticket)).rejects.toMatchObject({ code: "CODE_RUN_PLAN_LIMIT", status: 429 });
    expect(events).toEqual(["plan", "rate", "acquire", "claim", "release"]);
  });

  it("uses the plan's code_runs_per_month, or the per-plan default for older plans", async () => {
    const { codeRunsLimit } = await import("../apps/agent-api/src/billing/billing-service");
    expect(codeRunsLimit({ code_runs_per_month: 5 }, "free")).toBe(5);
    expect(codeRunsLimit({}, "free")).toBe(30);
    expect(codeRunsLimit(undefined, "pro")).toBe(600);
    expect(codeRunsLimit({}, "business")).toBe(3000);
    expect(codeRunsLimit({}, "unknown")).toBe(30);
  });
});

describe.skipIf(!databaseUrl)("Npati Code run allowance on Postgres", () => {
  let pool: Pool;
  beforeAll(async () => {
    pool = new Pool({ connectionString: databaseUrl, max: 5 });
    const client = await pool.connect();
    await client.query("SELECT pg_advisory_lock(918273)");
    try {
      const { runMigration105 } = await import("../packages/workspace/src/migration-105");
      await runMigration102(client); await runMigration105(client); await runMigration106(client);
    } finally { await client.query("SELECT pg_advisory_unlock(918273)").catch(() => undefined); client.release(); }
  });
  afterAll(async () => { await pool?.end(); });

  it("admits only one concurrent claim for the last run of the credit month", async () => {
    const userId = randomUUID();
    const backend: BillingBackendClient = {
      getEntitlements: async () => ({
        userId, planCode: "free", planName: "Free", status: "active", billingInterval: null, periodStart: null, periodEnd: null,
        limits: { monthly_credits: 600, requests_per_minute: 10, requests_per_day: 40, max_concurrent_runs: 1, max_context_tokens: 128_000, allowed_model_tiers: ["basic"], can_buy_credits: false, can_auto_reload: false, code_runs_per_month: 2 },
        creditCycleStart: new Date(Date.UTC(2000, 0, 1)).toISOString(), creditCycleEnd: new Date(Date.UTC(2099, 0, 1)).toISOString(), cancelAtPeriodEnd: false,
      }),
      listEvents: async () => [],
      triggerAutoReload: async () => ({ charged: false }),
    };
    const billing = new AgentBillingService(pool, backend);
    await billing.assertCodeRunAllowed(userId);
    await billing.claimCodeRun({ userId });
    const secondAgent = new AgentBillingService(pool, backend);
    await Promise.all([billing.assertCodeRunAllowed(userId), secondAgent.assertCodeRunAllowed(userId)]);
    const results = await Promise.allSettled([
      billing.claimCodeRun({ userId, sessionId: "first" }),
      secondAgent.claimCodeRun({ userId, sessionId: "second" }),
    ]);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(results.find((result) => result.status === "rejected")).toMatchObject({
      reason: { code: "CODE_RUN_PLAN_LIMIT", status: 429 },
    });
    await expect(billing.assertCodeRunAllowed(userId)).rejects.toMatchObject({ code: "CODE_RUN_PLAN_LIMIT", status: 429 });
    expect(await billing.codeRunAllowance(userId)).toMatchObject({ planCode: "free", limit: 2, used: 2 });
  });
});
