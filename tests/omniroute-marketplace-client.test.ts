import { OmniRouteError, OmniRouteMarketplace } from "@npati/omniroute-adapter";
import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => vi.unstubAllGlobals());

function mockOmni(options: { valid?: boolean; healthValid?: boolean; connected?: boolean; models?: Array<Record<string, unknown>> } = {}) {
  const calls: Array<{ path: string; body?: string }> = [];
  const models = options.models ?? [{ id: "gpt-test", name: "GPT Test" }];
  vi.stubGlobal("fetch", vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    calls.push({ path: url.pathname + url.search, body: typeof init?.body === "string" ? init.body : undefined });
    const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
    if (url.pathname === "/api/v1/provider-plugin-manifest") return json({ providers: [{ id: "openai", auth: { type: "apikey" }, models }] });
    if (url.pathname === "/api/monitoring/health") return json({ version: "3.8.49", providerSummary: { catalogCount: 299 }, localProviders: {} });
    if (url.pathname === "/api/providers" && (!init?.method || init.method === "GET")) return json({ connections: options.connected ? [{ id: "c1", provider: "openai", isActive: true, testStatus: "active" }] : [] });
    if (url.pathname === "/api/providers/validate") return json({ valid: options.valid !== false, error: options.valid === false ? "Invalid API key" : null });
    if (url.pathname === "/api/providers" && init?.method === "POST") return json({ connection: { id: "c1", provider: "openai" } }, 201);
    if (url.pathname === "/api/providers/c1/test") return json({ valid: options.healthValid !== false, error: options.healthValid === false ? "Provider health check failed" : null });
    if (url.pathname === "/api/providers/c1" && init?.method === "DELETE") return json({ ok: true });
    if (url.pathname === "/api/providers/c1/models") return json({ provider: "openai", connectionId: "c1", source: "api", models });
    if (url.pathname === "/api/providers/c1/sync-models") return json({ ok: true, syncedModels: models.length, modelChanges: { added: 1, removed: 0, updated: 0 } });
    return json({ error: "Not found" }, 404);
  }));
  return calls;
}

describe("OmniRoute marketplace client", () => {
  it("proxies an actual provider icon asset without exposing OmniRoute to the browser", async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0h1v1H0z"/></svg>';
    vi.stubGlobal("fetch", vi.fn(async (input: string | URL | Request) => {
      const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
      if (url.pathname === "/providers/openai.svg") return new Response(svg, { headers: { "content-type": "image/svg+xml" } });
      return new Response("Not found", { status: 404 });
    }));

    const icon = await new OmniRouteMarketplace({ baseUrl: "http://omniroute" }).providerIcon("openai");
    expect(icon.contentType).toBe("image/svg+xml");
    expect(new TextDecoder().decode(icon.body)).toBe(svg);
  });

  it("returns a safe metadata badge when OmniRoute has no static provider logo", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("Not found", { status: 404 })));
    const icon = await new OmniRouteMarketplace({ baseUrl: "http://omniroute" }).providerIcon("9router");
    const svg = new TextDecoder().decode(icon.body);
    expect(icon.contentType).toBe("image/svg+xml");
    expect(svg).toContain('data-fallback-icon="router"');
    expect(svg).toContain("<circle");
    expect(svg).not.toContain("<text");
    expect(svg).not.toContain("<script");
  });

  it("uses the bundled Antigravity brand asset when the runtime has no remote logo", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("Not found", { status: 404 })));
    const icon = await new OmniRouteMarketplace({ baseUrl: "http://omniroute" }).providerIcon("agy");
    const svg = new TextDecoder().decode(icon.body);
    expect(icon.contentType).toBe("image/svg+xml");
    expect(svg).toContain('id="ag-mask"');
    expect(svg).not.toContain('data-fallback-icon="terminal"');
  });

  it("makes a white-only OmniRoute SVG visible on the light NPATI icon surface", async () => {
    vi.stubGlobal("fetch", vi.fn(async (input: string | URL | Request) => {
      const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
      if (url.pathname === "/providers/anthropic.svg") {
        return new Response('<svg xmlns="http://www.w3.org/2000/svg" fill="#ffff"><path d="M0 0h1v1z"/></svg>', { headers: { "content-type": "image/svg+xml" } });
      }
      return new Response("Not found", { status: 404 });
    }));
    const icon = await new OmniRouteMarketplace({ baseUrl: "http://omniroute" }).providerIcon("anthropic");
    const svg = new TextDecoder().decode(icon.body);
    expect(svg).toContain('fill="#171717"');
    expect(svg).not.toContain('fill="#ffff"');
  });

  it("9. validates credentials before creating a connection", async () => {
    const calls = mockOmni({ valid: true });
    await expect(new OmniRouteMarketplace({ baseUrl: "http://omniroute" }).connect("openai", { apiKey: "secret" })).resolves.toMatchObject({ connected: true });
    expect(calls.findIndex((call) => call.path === "/api/providers/validate")).toBeLessThan(calls.findIndex((call) => call.path === "/api/providers" && call.body !== undefined));
  });

  it("10. rejects invalid credentials without saving them", async () => {
    const calls = mockOmni({ valid: false });
    await expect(new OmniRouteMarketplace({ baseUrl: "http://omniroute" }).connect("openai", { apiKey: "bad" })).rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });
    expect(calls.filter((call) => call.path === "/api/providers" && call.body !== undefined)).toHaveLength(0);
  });

  it("10a. rejects embedded services before calling the generic connection API", async () => {
    const calls = mockOmni();
    await expect(new OmniRouteMarketplace({ baseUrl: "http://omniroute" }).connect("9router", {})).rejects.toMatchObject({
      code: "PROVIDER_SETUP_REQUIRED",
      status: 400,
    });
    expect(calls.filter((call) => call.path === "/api/providers" && call.body !== undefined)).toHaveLength(0);
  });

  it("10b. rolls back a newly created connection when its health check fails", async () => {
    const calls = mockOmni({ healthValid: false });
    await expect(new OmniRouteMarketplace({ baseUrl: "http://omniroute" }).connect("openai", { apiKey: "secret" })).rejects.toMatchObject({
      code: "PROVIDER_TEST_FAILED",
      status: 502,
    });
    expect(calls.map((call) => call.path)).toContain("/api/providers/c1");
  });

  it("11. loads the provider-specific model catalog", async () => {
    mockOmni({ connected: true, models: [{ id: "live-model", name: "Live Model" }] });
    await expect(new OmniRouteMarketplace({ baseUrl: "http://omniroute" }).models("openai")).resolves.toMatchObject([{ id: "openai/live-model" }]);
  });

  it("12. invokes actual model synchronization", async () => {
    const calls = mockOmni({ connected: true });
    await expect(new OmniRouteMarketplace({ baseUrl: "http://omniroute" }).refreshModels("openai")).resolves.toMatchObject({ ok: true, syncedModels: 1 });
    expect(calls.some((call) => call.path === "/api/providers/c1/sync-models")).toBe(true);
  });

  it("18. maps an unavailable OmniRoute to a friendly service error", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("ECONNREFUSED")));
    await expect(new OmniRouteMarketplace({ baseUrl: "http://omniroute" }).marketplace()).rejects.toMatchObject({ code: "UNAVAILABLE", status: 503 });
  });

  it("19. handles an empty model catalog", async () => {
    mockOmni({ models: [] });
    await expect(new OmniRouteMarketplace({ baseUrl: "http://omniroute" }).marketplace()).resolves.toMatchObject({ overview: { models: 0 } });
  });

  it("20. searches a large 5,000-model response without returning the full payload", async () => {
    const models = Array.from({ length: 5_000 }, (_, index) => ({ id: `model-${index}`, name: `Model ${index}` }));
    mockOmni({ models });
    const result = await new OmniRouteMarketplace({ baseUrl: "http://omniroute" }).marketplace({ search: "Model 4999", limit: 24 });
    expect(result.providers.map((provider) => provider.id)).toEqual(["openai"]);
    expect(result.overview.models).toBe(5_000);
  });

  it("21. keeps All count equal to the filtered pagination total", async () => {
    mockOmni();
    const result = await new OmniRouteMarketplace({ baseUrl: "http://omniroute" }).marketplace({ tab: "all", connectableOnly: true });
    expect(result.counts.all).toBe(result.pagination.total);
    expect(result.providers[0]?.id).toBe("openai");
  });
});

it("keeps manifest capability metadata when a connection refresh lists only id and name (A040)", async () => {
  vi.stubGlobal("fetch", vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });
    if (url.pathname === "/api/v1/provider-plugin-manifest") return json({ providers: [{ id: "ollama-cloud", auth: { type: "apikey" },
      models: [{ id: "minimax-m3", name: "MiniMax M3", supportsVision: true }, { id: "gemma4:31b", name: "Gemma 4 31B" }] }] });
    if (url.pathname === "/api/monitoring/health") return json({ version: "3.8.49", providerSummary: { catalogCount: 1 }, localProviders: {} });
    if (url.pathname === "/api/providers" && (!init?.method || init.method === "GET")) return json({ connections: [{ id: "c1", provider: "ollama-cloud", isActive: true, testStatus: "active" }] });
    if (url.pathname === "/api/providers/c1/models") return json({ models: [{ id: "minimax-m3", name: "MiniMax M3" }, { id: "gemma4:31b", name: "Gemma 4 31B" }, { id: "new-model", name: "New" }] });
    return json({ error: "Not found" });
  }));
  const models = await new OmniRouteMarketplace({ baseUrl: "http://omniroute" }).models("ollama-cloud", [], true);
  expect(models.find((model) => model.id === "ollama-cloud/minimax-m3")?.capabilities).toContain("vision");
  expect(models.find((model) => model.id === "ollama-cloud/gemma4:31b")?.capabilities).not.toContain("vision");
  expect(models.map((model) => model.id)).toContain("ollama-cloud/new-model");
});
it("shows tool calling, reasoning and the context window from OmniRoute's model catalog", async () => {
  vi.stubGlobal("fetch", vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });
    if (url.pathname === "/api/v1/provider-plugin-manifest") return json({ providers: [{ id: "deepseek", auth: { type: "apikey" }, models: [] }] });
    if (url.pathname === "/api/monitoring/health") return json({ version: "3.8.52", localProviders: {} });
    if (url.pathname === "/api/providers" && (!init?.method || init.method === "GET")) return json({ connections: [{ id: "c1", provider: "deepseek", isActive: true, testStatus: "active" }] });
    // The shapes OmniRoute 3.8.52 returns: the connection list has ids only, /v1/models has the capability record.
    if (url.pathname === "/api/providers/c1/models") return json({ models: [{ id: "deepseek-flash", supportsVision: true }, { id: "deepseek-v4-pro" }] });
    if (url.pathname === "/api/v1/models") return json({ data: [
      { id: "deepseek/deepseek-flash", capabilities: { vision: true, tool_calling: true, reasoning: true, thinking: true }, context_length: 1_000_000, max_output_tokens: 384_000 },
      { id: "openai/gpt-5", capabilities: { tool_calling: true } },
    ] });
    return json({ error: "Not found" });
  }));
  const models = await new OmniRouteMarketplace({ baseUrl: "http://omniroute" }).models("deepseek", [], true);
  const flash = models.find((model) => model.id === "deepseek/deepseek-flash");
  expect(flash?.capabilities).toEqual(expect.arrayContaining(["tools", "reasoning", "vision"]));
  expect(flash).toMatchObject({ contextWindow: 1_000_000, maxOutputTokens: 384_000 });
  expect(models.find((model) => model.id === "deepseek/deepseek-v4-pro")?.capabilities).not.toContain("tools");
});
it("never installs a monthly allowance from legacy stop-paid preferences", async () => {
 const requests: Array<{path:string;body:Record<string,unknown>}> = [];
 vi.stubGlobal("fetch", vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  requests.push({path:url.pathname,body:JSON.parse(String(init?.body ?? "{}"))});
  return new Response(JSON.stringify({ok:true}), {headers:{"content-type":"application/json"}});
 }));
 await new OmniRouteMarketplace({baseUrl:"http://omniroute"}).configureRuntimePolicy({compression:"off",monthlyBudgetUsd:1,warningPercent:80,stopPaidWhenLimitReached:true});
 expect(requests.find(r=>r.path==="/api/usage/budget")?.body).toMatchObject({dailyLimitUsd:0,weeklyLimitUsd:0,monthlyLimitUsd:0});
});

// OmniRoute 3.8.54 takes a private SearXNG address only from the provider's stored connection, so NPATI keeps one.
describe("SearXNG connection for OmniRoute 3.8.54", () => {
  function stand(connections: Array<Record<string, unknown>>) {
    const requests: Array<{ method: string; path: string; body?: Record<string, unknown> }> = [];
    vi.stubGlobal("fetch", vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
      requests.push({ method: init?.method ?? "GET", path: url.pathname, body: typeof init?.body === "string" ? JSON.parse(init.body) : undefined });
      const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
      if (url.pathname === "/api/providers" && (!init?.method || init.method === "GET")) return json({ connections });
      if (url.pathname === "/api/providers" && init?.method === "POST") return json({ connection: { id: "sx1", provider: "searxng-search" } }, 201);
      if (url.pathname.startsWith("/api/providers/") && init?.method === "PUT") return json({ connection: { id: "sx1" } });
      return json({ error: "Not found" }, 404);
    }));
    return requests;
  }
  const market = () => new OmniRouteMarketplace({ baseUrl: "http://omniroute" });

  it("creates a keyless connection that carries the instance address", async () => {
    const requests = stand([{ id: "d1", provider: "deepseek", isActive: true }]);
    expect(await market().ensureSearchProviderBaseUrl("searxng-search", "http://searxng:8080/")).toBe("created");
    const post = requests.find((request) => request.method === "POST");
    expect(post?.body).toMatchObject({ provider: "searxng-search", providerSpecificData: { baseUrl: "http://searxng:8080" } });
    expect(post?.body).not.toHaveProperty("apiKey");
  });

  it("leaves a matching connection alone", async () => {
    const requests = stand([{ id: "sx1", provider: "searxng-search", isActive: true, providerSpecificData: { baseUrl: "http://searxng:8080" } }]);
    expect(await market().ensureSearchProviderBaseUrl("searxng-search", "http://searxng:8080")).toBe("unchanged");
    expect(requests.filter((request) => request.method !== "GET")).toEqual([]);
  });

  it("corrects the address of an existing connection and keeps its other settings", async () => {
    const requests = stand([{ id: "sx1", provider: "searxng-search", isActive: true, providerSpecificData: { baseUrl: "http://localhost:8888/search", token: "kept" } }]);
    expect(await market().ensureSearchProviderBaseUrl("searxng-search", "http://searxng:8080")).toBe("updated");
    expect(requests.find((request) => request.method === "PUT")).toMatchObject({ path: "/api/providers/sx1", body: { isActive: true, providerSpecificData: { baseUrl: "http://searxng:8080", token: "kept" } } });
  });
});

// Shapes returned by OmniRoute 3.8.54 on the local stand (GET /api/keys/:id/self-service, GET /api/monitoring/model-health).
describe("account usage and model health from OmniRoute 3.8.54", () => {
  function stand(responses: Record<string, unknown>) {
    const paths: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (input: string | URL | Request) => {
      const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
      paths.push(url.pathname);
      const body = responses[url.pathname];
      return new Response(JSON.stringify(body ?? { error: "Not found" }), { status: body ? 200 : 404, headers: { "content-type": "application/json" } });
    }));
    return paths;
  }
  const market = () => new OmniRouteMarketplace({ baseUrl: "http://omniroute" });

  it("reports a key's usage by day, week and month, keeping unpriced requests apart from cost", async () => {
    const paths = stand({ "/api/keys/key-a/self-service": { settings: {}, visibility: { selfUsage: true }, status: {
      apiKey: { id: "key-a", name: "NPATI account a" }, generatedAt: "2026-11-25T15:30:40.112Z",
      usage: {
        cost: { period: "monthly", currency: "USD", usedUsd: 0.42, limitUsd: null, resetAt: "2026-12-01T00:00:00.000Z", listPriceUsd: 0.42, unpricedRequests: 395 },
        tokens: { inputTokens: 8544192, outputTokens: 109038, cacheReadTokens: 7173888, cacheCreationTokens: 0, reasoningTokens: 0, totalTokens: 15827118 },
        daily: { resetAt: "2026-11-26T00:00:00.000Z", costUsd: 0, requests: 1, tokens: { input: 4817, output: 228, cacheRead: 4608, cacheCreation: 0, reasoning: 0, total: 9653 }, unpricedRequests: 1 },
        weekly: { resetAt: "2026-11-30T00:00:00.000Z", costUsd: 0.42, requests: 396, tokens: { input: 8544192, output: 109038, cacheRead: 7173888, total: 15827118 }, unpricedRequests: 395 },
      },
      limits: [], accountQuotas: [{ provider: "deepseek", connectionId: "c-a", label: "NPATI account a" }],
    } } });
    expect(await market().keyUsage("key-a")).toEqual({
      available: true, generatedAt: "2026-11-25T15:30:40.112Z",
      today: { requests: 1, totalTokens: 9653, cachedTokens: 4608, costUsd: 0, unpricedRequests: 1, resetAt: "2026-11-26T00:00:00.000Z" },
      week: { requests: 396, totalTokens: 15827118, cachedTokens: 7173888, costUsd: 0.42, unpricedRequests: 395, resetAt: "2026-11-30T00:00:00.000Z" },
      month: { totalTokens: 15827118, cachedTokens: 7173888, costUsd: 0.42, unpricedRequests: 395, resetAt: "2026-12-01T00:00:00.000Z" },
    });
    expect(paths).toEqual(["/api/keys/key-a/self-service"]);
  });

  it("has nothing per account on an installation whose providers are shared", async () => {
    const paths = stand({});
    expect(await market().accountUsage()).toEqual({ available: false, reason: "shared_installation" });
    expect(paths).toEqual([]);
  });

  const health = { timestamp: "2026-11-25T15:30:50.207Z", summary: { healthy: 2 }, providers: [
    { provider: "deepseek", circuitBreakerState: "CLOSED", canExecute: true, connections: [
      { connectionId: "c-a", connectionName: "NPATI account a", state: "HEALTHY", testStatus: "active", models: [{ model: "deepseek-flash", state: "HEALTHY" }, { model: "deepseek-v4-pro", state: "RATE_LIMITED" }] },
      { connectionId: "c-b", connectionName: "NPATI account b", state: "AUTH_FAILED", testStatus: "error", models: [{ model: "deepseek-flash", state: "AUTH_FAILED" }] },
    ] },
    { provider: "openai", connections: [{ connectionId: "c-b2", connectionName: "NPATI account b", state: "PROVIDER_DOWN", models: [{ model: "gpt-x" }] }] },
    { provider: "searxng-search", connections: [{ connectionId: "c-sx", connectionName: "NPATI web search", state: "SOMETHING_NEW", models: [] }] },
  ] };

  it("keeps only the given connections and never exposes connection names or ids", async () => {
    stand({ "/api/monitoring/model-health": health });
    const mine = await market().modelHealth(["c-a"]);
    expect(mine).toEqual([{ providerId: "deepseek", state: "healthy", models: [{ model: "deepseek-flash", state: "healthy" }, { model: "deepseek-v4-pro", state: "rate_limited" }] }]);
    expect(JSON.stringify(mine)).not.toMatch(/NPATI account|c-a|c-b/);
    expect(await market().modelHealth([])).toEqual([]);
  });

  it("reports the worst state when one provider has several connections, and unknown for a state it does not know", async () => {
    stand({ "/api/monitoring/model-health": health });
    expect(await market().modelHealth()).toEqual([
      { providerId: "deepseek", state: "auth_failed", models: [{ model: "deepseek-flash", state: "auth_failed" }, { model: "deepseek-v4-pro", state: "rate_limited" }] },
      { providerId: "openai", state: "provider_down", models: [{ model: "gpt-x", state: "provider_down" }] },
      { providerId: "searxng-search", state: "unknown", models: [] },
    ]);
  });
});
