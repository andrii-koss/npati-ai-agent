import Fastify from "fastify";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { OmniRouteEngine, withOmniRouteCredential, type InferenceMeter } from "../packages/omniroute-adapter/src";
import { runMigration102 } from "../packages/workspace/src/migration-102";
import { runMigration103 } from "../packages/workspace/src/migration-103";
import { runMigration106 } from "../packages/workspace/src/migration-106";
import { canManagePlatformModels, PLATFORM_MODELS_PERMISSION } from "../apps/agent-api/src/auth";
import { maskKey, orderCandidates, PlatformPool, type PlatformModel } from "../apps/agent-api/src/billing/platform-pool";
import { PlatformAccess } from "../apps/agent-api/src/billing/platform-access";
import { registerPlatformRoutes } from "../apps/agent-api/src/billing/platform-routes";
import { InMemoryWorkspaceStore } from "@npati/workspace";
import { AgentBillingService, BillingPolicyError, CreditsExhaustedError, findBillingError } from "../apps/agent-api/src/billing/billing-service";
import { HttpBillingBackendClient, type BackendEntitlements, type BillingBackendClient } from "../apps/agent-api/src/billing/billing-backend-client";
import { createProductionResilientAIEngine } from "../apps/agent-api/src/production-resilient-ai-engine";
import { chatWithTransientRetry } from "../apps/agent-api/src/coding-agent-provider-retry";
import { codingProviderFailureMessage, publicChatError } from "../apps/agent-api/src/chat-public-errors";

const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
const completion = (model: string, usage: Record<string, unknown>) => ok({ model, choices: [{ message: { content: "Hello" }, finish_reason: "stop" }], usage });

function recordingMeter() {
  const calls: Array<{ op: string; model?: string; usage?: unknown; handle: string }> = [];
  let next = 0;
  const meter: InferenceMeter = {
    begin: async ({ model }) => { const handle = `h${++next}`; calls.push({ op: "begin", model, handle }); return handle; },
    finish: async (handle, { model, usage }) => { calls.push({ op: "finish", model, usage, handle }); },
    abort: async (handle) => { calls.push({ op: "abort", handle }); },
  };
  return { meter, calls };
}

afterEach(() => { vi.unstubAllGlobals(); });

describe("metering in the OmniRoute engine (NPATI Auto)", () => {
  const engine = () => new OmniRouteEngine({ baseUrl: "http://omniroute.test", requireScopedCredential: true });

  it("reserves before the call and settles with the provider's usage, cache hits included", async () => {
    const fetch = vi.fn(async () => completion("deepseek/deepseek-flash", { prompt_tokens: 1000, completion_tokens: 200, total_tokens: 1200, prompt_cache_hit_tokens: 800 }));
    vi.stubGlobal("fetch", fetch);
    const { meter, calls } = recordingMeter();
    const result = await withOmniRouteCredential({ apiKey: "platform-key", meter, resolveAutoCandidates: async () => ["deepseek/deepseek-flash", "deepseek/deepseek-v4-pro"] },
      () => engine().chat({ messages: [{ role: "user", content: "Hi" }] }));
    expect(result.content).toBe("Hello");
    expect(calls).toEqual([
      { op: "begin", model: "deepseek/deepseek-flash", handle: "h1" },
      { op: "finish", model: "deepseek/deepseek-flash", usage: { promptTokens: 1000, completionTokens: 200, cachedTokens: 800 }, handle: "h1" },
    ]);
    const sent = JSON.parse((fetch.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(sent.model).toBe("deepseek/deepseek-flash");
    expect(((fetch.mock.calls[0] as unknown as [string, RequestInit])[1].headers as Record<string, string>).authorization).toBe("Bearer platform-key");
  });

  it("moves to the next pool model on 429 and gives back the first hold", async () => {
    const fetch = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: { message: "rate limit" } }), { status: 429 }))
      .mockResolvedValueOnce(completion("deepseek/deepseek-v4-pro", { prompt_tokens: 50, completion_tokens: 10, total_tokens: 60 }));
    vi.stubGlobal("fetch", fetch);
    const { meter, calls } = recordingMeter();
    await withOmniRouteCredential({ apiKey: "platform-key", meter, resolveAutoCandidates: async () => ["deepseek/deepseek-flash", "deepseek/deepseek-v4-pro"] },
      () => engine().chat({ messages: [{ role: "user", content: "Hi" }], model: "my-own/model" }));
    expect(calls.map((call) => `${call.op}:${call.model ?? call.handle}`)).toEqual([
      "begin:deepseek/deepseek-flash", "abort:h1", "begin:deepseek/deepseek-v4-pro", "finish:deepseek/deepseek-v4-pro",
    ]);
  });

  it("sends photos only to eligible Automatic vision routes and preserves the image on fallback", async () => {
    const fetch = vi.fn()
      .mockResolvedValueOnce(new Response("unavailable", { status: 503 }))
      .mockResolvedValueOnce(completion("test/other-vision", { prompt_tokens: 10, completion_tokens: 2, total_tokens: 12 }));
    vi.stubGlobal("fetch", fetch);
    const { meter } = recordingMeter();
    const begin = vi.spyOn(meter, "begin");
    const candidates = vi.fn(async ({ vision } = {} as { vision?: boolean }) => vision
      ? ["deepseek/deepseek-flash", "test/other-vision"] : ["deepseek/deepseek-v4-pro"]);
    const image = { type: "image_url" as const, image_url: { url: "data:image/png;base64," + "A".repeat(600_000) } };
    await withOmniRouteCredential({ apiKey: "platform-key", meter, resolveAutoCandidates: candidates },
      () => engine().chat({ model: "deepseek/deepseek-v4-pro", messages: [{ role: "user", content: [{ type: "text", text: "Describe the photo" }, image] }] }));
    expect(candidates).toHaveBeenCalledWith({ vision: true });
    expect(begin.mock.calls[0]?.[0].promptTokens).toBeLessThan(1100);
    expect(fetch.mock.calls.map(([, request]) => JSON.parse(request.body))).toEqual([
      expect.objectContaining({ model: "deepseek/deepseek-flash", messages: [{ role: "user", content: [{ type: "text", text: "Describe the photo" }, image] }] }),
      expect.objectContaining({ model: "test/other-vision", messages: [{ role: "user", content: [{ type: "text", text: "Describe the photo" }, image] }] }),
    ]);
    expect(fetch.mock.calls.every(([, request]) => request.headers["x-omniroute-compression"] === "off")).toBe(true);
  });

  it("keeps a refused credit hold visible in Ukrainian Auto chat even when the balance is above zero", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    const refusal = new CreditsExhaustedError({ planCode: "free", required: 10, available: 1, canBuyCredits: false, canAutoReload: false, creditCycleEnd: "", actions: ["upgrade", "use_own_model"] });
    const meter: InferenceMeter = { begin: async () => { throw refusal; }, finish: async () => undefined, abort: async () => undefined };
    await withOmniRouteCredential({ apiKey: "k", meter, resolveAutoCandidates: async () => ["deepseek/deepseek-flash"] }, async () => {
      const routedEngine = createProductionResilientAIEngine(engine());
      const message = "Створи базу даних для проєкту";
      const error = await routedEngine.chat({ messages: [{ role: "user", content: message }] }).catch((failure: unknown) => failure);
      expect(findBillingError(error)).toBe(refusal);
      expect(refusal.code).toBe("INSUFFICIENT_CREDITS");
      const notice = "**Для цього запиту бракує кредитів Npati.**\n\n- **Доступний залишок** - **1**.\n- **Мінімум для запуску** - **10**.\n\nСпробуйте скоротити запит або почніть новий чат.\n\n[**Перейдіть на вищий тариф**](/settings/billing) або підключіть власну AI-модель.";
      expect(publicChatError(error, undefined, message)).toBe(notice);
      expect(codingProviderFailureMessage(error, "auto", "uk")).toBe(notice);
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("does not retry a plan limit as a temporary provider failure", async () => {
    const refusal = new BillingPolicyError("Plan quota reached", 429, "PLAN_DAILY_LIMIT", 3600);
    const begin = vi.fn(async () => { throw refusal; });
    const meter: InferenceMeter = { begin, finish: async () => undefined, abort: async () => undefined };
    await withOmniRouteCredential({ apiKey: "k", meter, resolveAutoCandidates: async () => ["deepseek/deepseek-flash"] }, async () => {
      const routedEngine = createProductionResilientAIEngine(engine());
      const request = { messages: [], model: "auto", fallbackModel: "auto/fallback", signal: new AbortController().signal };
      const error = await chatWithTransientRetry((input: typeof request) => routedEngine.chat(input), request, { delaysMs: [0] }).catch((failure: unknown) => failure);
      expect(findBillingError(error)).toBe(refusal);
      expect(codingProviderFailureMessage(error, "auto", "uk")).toContain("Денний ліміт AI-запитів вичерпано");
    });
    expect(begin).toHaveBeenCalledTimes(1);
  });

  it("an own-key scope is never metered", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => completion("my/model", { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 })));
    const result = await withOmniRouteCredential({ apiKey: "own-key", resolveAutoModel: async () => "my/model" },
      () => engine().chat({ messages: [{ role: "user", content: "Hi" }] }));
    expect(result.model).toBe("my/model");
  });
});

it("persists Manual before a provider is connected and leaves platform inference inactive", async () => {
  const store = new InMemoryWorkspaceStore();
  const pool = { scopedKey: async () => "fixture-key", settings: async () => ({ killSwitch: false }), listModels: async () => [{ enabled: true }] };
  const access = new PlatformAccess(pool as never, {} as AgentBillingService, store);
  const ctx = { workspaceId: "manual-fixture", userId: "manual-fixture", permissions: [] };
  const app = Fastify();
  registerPlatformRoutes(app, { auth: { authenticate: async () => ctx } as never, access, hasOwnKey: async () => false });
  try {
    const before = await app.inject({ method: "GET", url: "/billing/ai-source" });
    expect(before.json()).toMatchObject({ source: "platform", hasOwnKey: false });
    const reply = await app.inject({ method: "PUT", url: "/billing/ai-source", payload: { source: "own" } });
    expect(reply.statusCode).toBe(200);
    expect(reply.json()).toMatchObject({ source: "own", hasOwnKey: false });
    expect((await app.inject({ method: "GET", url: "/billing/ai-source" })).json()).toMatchObject({ source: "own", hasOwnKey: false });
    expect(await access.scopeFor(ctx, false)).toBeNull();
    expect(await access.source(ctx, true)).toBe("own");
  } finally { await app.close(); }
});

describe("platform pool rules", () => {
  const model = (id: string, priority: number, weight = 1): PlatformModel => ({
    id, providerId: "p", model: id, displayName: id, tier: "basic", priceInputPerM: 1, priceCachedPerM: 1, priceOutputPerM: 1,
    multiplier: 1, priority, weight, capabilities: [], monthlyBudgetUsd: null, enabled: true, updatedBy: null, updatedAt: "",
  });

  it("orders by priority and shares equal priority by weight", () => {
    const order = orderCandidates([model("b", 20), model("a1", 10, 3), model("a2", 10, 1)], () => 0.9).map((m) => m.id);
    expect(order[2]).toBe("b");
    expect(order.slice(0, 2).sort()).toEqual(["a1", "a2"]);
    expect(orderCandidates([model("a1", 10, 3), model("a2", 10, 1)], () => 0.1)[0]!.id).toBe("a1");
  });

  it("only listed admins may manage platform models; moderators never", () => {
    const env = { PLATFORM_ADMIN_USER_IDS: "u-1, u-2" } as NodeJS.ProcessEnv;
    expect(canManagePlatformModels("admin", "u-1", env)).toBe(true);
    expect(canManagePlatformModels("admin", "u-3", env)).toBe(false);
    expect(canManagePlatformModels("moderator", "u-1", env)).toBe(false);
    expect(canManagePlatformModels("admin", "u-1", {} as NodeJS.ProcessEnv)).toBe(false);
    expect(PLATFORM_MODELS_PERMISSION).toBe("platform.models.manage");
  });

  it("shows backend profiles in the admin-only usage report and distinguishes absence from a failed lookup", async () => {
    const registeredId = randomUUID();
    const absentId = randomUUID();
    const usage = { name: "Dev User", credits: 50, calls: 9, plan: "free", costUsd: 0.08, lastAt: new Date().toISOString() };
    const backend = vi.fn().mockResolvedValueOnce(ok({ success: true, data: [{
      id: registeredId, firstName: "Olena", lastName: "Koval", displayName: null, username: "olena", avatar: "/assets/portrait",
    }] })).mockResolvedValueOnce(new Response(null, { status: 503 }));
    vi.stubGlobal("fetch", backend);
    const app = Fastify();
    registerPlatformRoutes(app, {
      auth: { authenticate: async request => ({
        userId: "operator", workspaceId: "operator", permissions: request.headers["x-fixture-admin"] ? [PLATFORM_MODELS_PERMISSION] : [],
      }) },
      pool: {
        stats: async () => ({ byUser: [registeredId, absentId, "dev-user"].map(userId => ({ ...usage, userId })) }),
        settings: async () => ({}), monthSpend: async () => ({ total: 0 }), listModels: async () => [],
      } as unknown as PlatformPool,
      billingBackend: new HttpBillingBackendClient("https://backend.example", "internal-test-key"),
      hasOwnKey: async () => false,
    });
    try {
      expect((await app.inject("/admin/platform/stats")).statusCode).toBe(403);
      expect(backend).not.toHaveBeenCalled();
      const request = () => app.inject({ url: "/admin/platform/stats", headers: { "x-fixture-admin": "1" } });
      const result = await request();
      expect(result.headers["cache-control"]).toBe("private, no-store");
      expect(result.json().byUser).toMatchObject([
        { userId: registeredId, name: "Olena Koval", avatarUrl: "https://backend.example/assets/portrait", registered: true, credits: 50 },
        { userId: absentId, name: null, avatarUrl: null, registered: false },
        { userId: "dev-user", name: null, avatarUrl: null, registered: false },
      ]);
      expect(backend).toHaveBeenCalledWith("https://backend.example/api/v1/internal/agent/profiles", expect.objectContaining({
        method: "POST", body: JSON.stringify({ userIds: [registeredId, absentId] }),
      }));
      expect((await request()).json().byUser[0]).toMatchObject({ name: null, registered: null, credits: 50 });
    } finally {
      await app.close();
    }
  });

  it("keys are shown only as masks", () => {
    expect(maskKey("sk-abcdef1234567890")).toBe("sk-…7890");
    expect(maskKey("short")).toBe("••••");
  });
});

const databaseUrl = process.env.NPATI_BILLING_TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("platform pool and metering on Postgres", () => {
  let pool: Pool;
  beforeAll(async () => {
    pool = new Pool({ connectionString: databaseUrl, max: 10 });
    const client = await pool.connect();
    await client.query("SELECT pg_advisory_lock(918273)"); // test files share one database: migrate one at a time
    try { await runMigration102(client); await runMigration103(client); await runMigration106(client); } finally { await client.query("SELECT pg_advisory_unlock(918273)").catch(() => undefined); client.release(); }
  });
  afterAll(async () => { await pool?.end(); });

  const proEntitlements = (userId: string): BackendEntitlements => ({
    userId, planCode: "pro", planName: "Pro", status: "active", billingInterval: "month", periodStart: null, periodEnd: null,
    limits: { monthly_credits: 8000, requests_per_minute: 30, requests_per_day: 3000, max_concurrent_runs: 3, max_context_tokens: 1_000_000, allowed_model_tiers: ["basic", "standard"], can_buy_credits: true, can_auto_reload: true },
    creditCycleStart: new Date(Date.UTC(2026, 10, 1)).toISOString(), creditCycleEnd: new Date(Date.UTC(2099, 0, 1)).toISOString(), cancelAtPeriodEnd: false,
  });

  it("seeds the two DeepSeek models switched off; enabled ones are offered by tier, budget and kill switch", async () => {
    // Re-runnable on the same database: put the seed back the way migration 103 leaves it.
    await pool.query("DELETE FROM platform_models WHERE model NOT IN ('deepseek/deepseek-flash', 'deepseek/deepseek-v4-pro')");
    await pool.query("UPDATE platform_models SET enabled = false, monthly_budget_usd = NULL");
    await pool.query("UPDATE platform_settings SET kill_switch = false, global_monthly_budget_usd = NULL WHERE id = 1");
    const platform = new PlatformPool(pool);
    const seeded = await platform.listModels();
    expect(seeded.map((m) => [m.model, m.tier, m.enabled])).toEqual(expect.arrayContaining([
      ["deepseek/deepseek-flash", "basic", false], ["deepseek/deepseek-v4-pro", "standard", false],
    ]));
    for (const entry of seeded) await platform.saveModel({ ...entry, enabled: true }, "admin-1");
    expect((await platform.candidates(["basic"])).map((m) => m.model)).toEqual(["deepseek/deepseek-flash"]);
    expect((await platform.candidates(["basic", "standard"])).map((m) => m.model)).toEqual(["deepseek/deepseek-flash", "deepseek/deepseek-v4-pro"]);
    await platform.updateSettings({ globalMonthlyBudgetUsd: null, killSwitch: true }, "admin-1");
    expect(await platform.candidates(["basic", "standard"])).toEqual([]);
    await platform.updateSettings({ globalMonthlyBudgetUsd: null, killSwitch: false }, "admin-1");
    const audit = await platform.auditLog();
    expect(audit.map((entry) => entry.action)).toEqual(expect.arrayContaining(["model.updated", "kill_switch.on", "kill_switch.off"]));
  });

  it("scales a long project reply to the available credits and charges only the completed model usage", async () => {
    const userId = randomUUID();
    const entitlements = proEntitlements(userId);
    const billing = new AgentBillingService(pool, {
      getEntitlements: async () => ({ ...entitlements, planCode: "free", planName: "Free", limits: { ...entitlements.limits, monthly_credits: 28, allowed_model_tiers: ["basic"] } }),
      listEvents: async () => [], triggerAutoReload: async () => ({ charged: false }),
    });
    const platform = new PlatformPool(pool);
    const access = new PlatformAccess(platform, billing, { getUserSetting: async () => null } as never);
    const name = "deepseek/deepseek-flash";
    const fetch = vi.fn(async (_url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body));
      expect(body.max_tokens).toBeGreaterThan(20_000);
      expect(body.max_tokens).toBeLessThan(32_768);
      expect((await billing.ledger.balance(userId)).held).toBe(28);
      return completion(name, { prompt_tokens: 4891, completion_tokens: 201, total_tokens: 5092 });
    });
    vi.stubGlobal("fetch", fetch);
    const engine = new OmniRouteEngine({ baseUrl: "http://omniroute.test", requireScopedCredential: true });
    const model = { apiKey: "fixture-key", resolveAutoCandidates: async () => [name], meter: access.meter(userId, "chat") };
    const result = await withOmniRouteCredential(model, () => engine.chat({ model: name, maxOutputTokens: 32_768, messages: [{ role: "user", content: "example ".repeat(2450) }] }));
    expect(result.content).toBe("Hello");
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(await billing.ledger.balance(userId)).toMatchObject({ available: 26, held: 0 });
    const denied = access.meter(userId, "chat");
    await expect(denied.begin({ model: name, maxOutputTokens: 32_768, promptTokens: 100_000 })).rejects.toMatchObject({
      code: "INSUFFICIENT_CREDITS", details: { available: 26 }, message: expect.stringContaining("not enough"),
    });
  });

  it("a platform call is reserved, charged at the pool price and recorded per pool model", async () => {
    const userId = randomUUID();
    const backend: BillingBackendClient = {
      getEntitlements: async () => proEntitlements(userId),
      listEvents: async () => [],
      triggerAutoReload: async () => ({ charged: false }),
    };
    const billing = new AgentBillingService(pool, backend);
    const platform = new PlatformPool(pool);
    const access = new PlatformAccess(platform, billing, { getUserSetting: async () => null, setUserSetting: async () => true } as never);
    await billing.entitlements(userId);
    const meter = access.meter(userId, "chat");
    const reservation = await meter.begin({ model: "deepseek/deepseek-flash", promptTokens: 6000, maxOutputTokens: 2000 });
    expect(typeof reservation).toBe("string");
    const handle = typeof reservation === "string" ? reservation : reservation.handle;
    await meter.finish(handle, { model: "deepseek/deepseek-flash", usage: { promptTokens: 6000, completionTokens: 1500, cachedTokens: 3000 }, estimate: { promptTokens: 6000, completionTokens: 100 } });
    const balance = await billing.ledger.balance(userId);
    expect(balance.plan).toBe(8000 - 3); // ≈ 3 credits for a chat message (docs 12.3)
    expect(balance.held).toBe(0);
    const flash = await platform.findModel("deepseek/deepseek-flash");
    const row = await pool.query("SELECT model_pool_id, feature, cached_input_tokens FROM usage_ledger WHERE request_id = $1", [handle]);
    expect(row.rows[0]).toMatchObject({ model_pool_id: flash!.id, feature: "chat", cached_input_tokens: 3000 });
    await expect(meter.begin({ model: "someone/else", promptTokens: 1, maxOutputTokens: 1 })).rejects.toMatchObject({ code: "MODEL_NOT_IN_PLAN" });
  });
});

describe.skipIf(!databaseUrl)("Automatic from the administrator's My Models", () => {
  let pool: Pool;
  beforeAll(async () => {
    pool = new Pool({ connectionString: databaseUrl, max: 5 });
    const client = await pool.connect();
    await client.query("SELECT pg_advisory_lock(918273)"); // test files share one database: migrate one at a time
    try {
      const { runMigration104 } = await import("../packages/workspace/src/migration-104");
      await runMigration102(client); await runMigration103(client); await runMigration104(client);
    } finally { await client.query("SELECT pg_advisory_unlock(918273)").catch(() => undefined); client.release(); }
  });
  afterAll(async () => { await pool?.end(); });

  it("uses the admin's own connection, prices known models from the plan and never deletes the admin's connection", async () => {
    const calls: string[] = [];
    const marketplace = {
      createScopedApiKey: async (_name: string, ids: string[]) => { calls.push(`create:${ids.join(",")}`); return { id: "key-1", key: "sk-platform" }; },
      setApiKeyConnections: async (_id: string, ids: string[]) => { calls.push(`set:${ids.join(",")}`); },
      deleteConnection: async (id: string) => { calls.push(`delete:${id}`); },
    };
    await pool.query("DELETE FROM platform_connections");
    await pool.query("UPDATE platform_settings SET scoped_key_id = NULL, scoped_key_encrypted = NULL, kill_switch = false WHERE id = 1");
    await pool.query("UPDATE platform_models SET enabled = false");
    const platform = new PlatformPool(pool, marketplace as never);
    const saved = await platform.addFromLibrary({ providerId: "deepseek", connectionId: "admin-conn", model: "deepseek/DeepSeek-V4.1-Flash", displayName: "DeepSeek V4.1 Flash", capabilities: ["chat", "tools", "vision"] }, "admin-1");
    expect(saved).toMatchObject({ model: "deepseek/deepseek-flash", tier: "basic", priceOutputPerM: 1200, enabled: true });
    expect(await platform.scopedKey()).toBe("sk-platform");
    expect((await platform.candidates(["basic"])).map((m) => m.model)).toEqual(["deepseek/deepseek-flash"]);

    const unknown = await platform.addFromLibrary({ providerId: "deepseek", connectionId: "admin-conn", model: "deepseek/some-new-model", displayName: "New", capabilities: ["chat"] }, "admin-1");
    expect(unknown).toMatchObject({ tier: "standard", priceOutputPerM: 3960 });

    await platform.removeFromAutomatic("deepseek/some-new-model", "admin-1");
    await platform.removeFromAutomatic("deepseek/DeepSeek-V4.1-Flash", "admin-1");
    expect(await platform.candidates(["basic", "standard"])).toEqual([]);
    expect(calls.some((call) => call.startsWith("delete:"))).toBe(false);
    expect((await pool.query("SELECT count(*)::int AS n FROM platform_connections")).rows[0].n).toBe(0);
  });

  it("reports usage by user with names and plans", async () => {
    const platform = new PlatformPool(pool);
    const flash = (await platform.listModels()).find((m) => m.model === "deepseek/deepseek-flash")!;
    const userId = randomUUID();
    await pool.query("CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, external_subject TEXT, display_name TEXT)");
    await pool.query("INSERT INTO users (id, display_name) VALUES ($1, 'Olena') ON CONFLICT DO NOTHING", [userId]);
    await pool.query(`INSERT INTO usage_ledger (user_id, request_id, provider, model, model_pool_id, input_tokens, output_tokens, credits, cost_usd_micros, feature)
      VALUES ($1, $2, 'deepseek', 'deepseek/deepseek-flash', $3, 100, 50, 7, 7000, 'chat')`, [userId, randomUUID(), flash.id]);
    const stats = await platform.stats(30);
    const row = stats.byUser.find((entry) => entry.userId === userId);
    expect(row).toMatchObject({ name: "Olena", credits: 7, calls: 1, costUsd: 0.007 });
    expect(stats.totals.credits).toBeGreaterThanOrEqual(7);
  });
});
