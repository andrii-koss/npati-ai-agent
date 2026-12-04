import { randomUUID } from "node:crypto";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { AuthContext } from "@npati/workspace";
import { OmniRouteError, type AccountUsage, type AIEngine, type MarketplaceQuery, type OmniRouteMarketplace, type ProviderAuthType, type ProviderFreeStatus, type ProviderModelHealth } from "@npati/omniroute-adapter";
import { AIPreferencesStore, type AICompressionMode, type AIMode } from "./ai-preferences";
import type { AuthProvider } from "./auth";
import { ResilientEmbeddingPipeline } from "./resilient-inference-pipeline";
import { isAdministrator } from "./admin-access";

const publicMarketplaceMessage = (error: unknown) => error instanceof Error ? error.message.replace(/OmniRoute/gi, "Npati AI") : "Unexpected AI marketplace error";

function sendError(reply: FastifyReply, error: unknown) {
  if (error instanceof OmniRouteError) {
    return reply.code(error.status).send({ error: { code: error.code, message: error.message.replace(/OmniRoute/gi, "Npati AI") } });
  }
  if (error instanceof AIAccessError) return reply.code(403).send({ error: { code: error.code, message: error.message } });
  const message = publicMarketplaceMessage(error);
  const explicitStatus = Number((error as { status?: unknown; statusCode?: unknown } | undefined)?.status ?? (error as { statusCode?: unknown } | undefined)?.statusCode);
  const status = Number.isInteger(explicitStatus) && explicitStatus >= 400 && explicitStatus <= 599
    ? explicitStatus
    : (/must|required|not found/i.test(message) ? 400 : 500);
  const code = typeof (error as { code?: unknown } | undefined)?.code === "string"
    ? (error as { code: string }).code
    : "MARKETPLACE_ERROR";
  return reply.code(status).send({ error: { code, message } });
}

class AIAccessError extends Error { readonly code = "AI_ACCESS_DENIED"; readonly statusCode = 403; }

async function authorize(auth: AuthProvider, request: FastifyRequest, permission: "workspace:read" | "workspace:write" | "chat:use"): Promise<AuthContext> {
  const scope = await auth.authenticate(request);
  if (!scope.permissions.includes(permission) && !scope.permissions.includes("*") && !scope.permissions.includes("admin:all")) {
    throw new AIAccessError(`Missing permission: ${permission}`);
  }
  return scope;
}

/**
 * The account's usage and model status for the opening read of Settings -> AI, started with the catalog. `ready()`
 * gives what has arrived so far: a part still being read (or failed) is null, and the page then reads it alone.
 */
function openingInsights(marketplace: OmniRouteMarketplace) {
  const result: { usage: AccountUsage | null; modelHealth: ProviderModelHealth[] | null } = { usage: null, modelHealth: null };
  const done = Promise.all([
    marketplace.accountUsage().then((value) => { result.usage = value; }, () => undefined),
    marketplace.modelHealth().then((value) => { result.modelHealth = value; }, () => undefined),
  ]);
  return {
    /** Never holds the answer for long: at most `graceMs` after the catalog is in. */
    ready: async (graceMs = 150) => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      await Promise.race([done, new Promise((resolve) => { timer = setTimeout(resolve, graceMs); })]);
      clearTimeout(timer);
      return { ...result };
    },
  };
}

export function registerAIRoutes(app: FastifyInstance, marketplace: OmniRouteMarketplace, preferences: AIPreferencesStore, auth: AuthProvider, ai: AIEngine) {
  // Moderations API (#57)
  app.post<{ Body: { input?: string | string[]; model?: string } }>("/ai/moderations", async (request, reply) => {
    try {
      await authorize(auth, request, "chat:use");
      const input = request.body?.input;
      if (!input) return reply.code(400).send({ error: { code: "INPUT_REQUIRED", message: "input text is required" } });
      const texts = Array.isArray(input) ? input : [input];
      if (texts.length === 0 || texts.length > 32 || texts.some((text) => typeof text !== "string" || text.trim().length === 0 || text.length > 100_000)) {
        return reply.code(400).send({ error: { code: "INVALID_INPUT", message: "input must contain 1-32 non-empty strings of at most 100000 characters" } });
      }
      if (!ai.moderate) throw Object.assign(new Error("Production moderation provider is unavailable."), { status: 503, code: "MODERATION_UNAVAILABLE" });
      const moderation = await ai.moderate({ input: texts, model: request.body?.model });
      return {
        id: moderation.id ?? "modr_" + randomUUID(),
        model: moderation.model,
        results: moderation.results,
      };
    } catch (error) {
      return sendError(reply, error);
    }
  });

  // Embeddings API (#64)
  app.post<{
    Body: {
      input?: string | string[];
      model?: string;
      dimensions?: number;
    };
  }>("/ai/embeddings", async (request, reply) => {
    try {
      await authorize(auth, request, "chat:use");
      const input = request.body?.input;
      if (!input) return reply.code(400).send({ error: { code: "INPUT_REQUIRED", message: "input text is required" } });
      const texts = Array.isArray(input) ? input : [input];
      if (texts.length === 0 || texts.length > 128 || texts.some((text) => typeof text !== "string" || text.trim().length === 0 || text.length > 100_000)) {
        return reply.code(400).send({ error: { code: "INVALID_INPUT", message: "input must contain 1-128 non-empty strings of at most 100000 characters" } });
      }

      let resultModel = request.body?.model || "text-embedding-3-small";
      let vectors: number[][];
      let totalTokens = texts.reduce((sum, t) => sum + Math.ceil(t.length / 4), 0);

      if (!ai.embed) throw Object.assign(new Error("Production embeddings provider is unavailable."), { status: 503, code: "EMBEDDINGS_UNAVAILABLE" });
      const res = await ai.embed({ input: texts, model: request.body?.model });
      if (res.vectors.length !== texts.length || res.vectors.some((vector) => vector.length === 0 || vector.some((value) => !Number.isFinite(value)))) {
        throw Object.assign(new Error("Embedding provider returned invalid vectors."), { status: 502, code: "INVALID_EMBEDDINGS_RESPONSE" });
      }
      const dimensions = res.vectors[0]!.length;
      if (res.vectors.some((vector) => vector.length !== dimensions)) {
        throw Object.assign(new Error("Embedding provider returned inconsistent vector dimensions."), { status: 502, code: "INVALID_EMBEDDINGS_RESPONSE" });
      }
      if (request.body?.dimensions !== undefined && request.body.dimensions !== dimensions) {
        throw Object.assign(new Error(`Configured embedding dimensions ${request.body.dimensions} do not match provider dimensions ${dimensions}.`), { status: 409, code: "EMBEDDING_DIMENSIONS_MISMATCH" });
      }
      vectors = res.vectors.map((vector) => ResilientEmbeddingPipeline.normalizeVector(vector));
      resultModel = res.model;
      if (res.usage?.total_tokens) totalTokens = res.usage.total_tokens;

      return {
        object: "list",
        model: resultModel,
        data: vectors.map((embedding, index) => ({
          object: "embedding",
          index,
          embedding,
        })),
        dimensions: vectors[0]?.length ?? 1536,
        usage: { prompt_tokens: totalTokens, total_tokens: totalTokens },
      };
    } catch (error) {
      return sendError(reply, error);
    }
  });

  // Cross-Encoder Rerank API (#65 & #302)
  app.post<{
    Body: {
      query?: string;
      documents?: string[];
      model?: string;
      topN?: number;
      minScore?: number;
    };
  }>("/ai/rerank", async (request, reply) => {
    try {
      await authorize(auth, request, "chat:use");
      const { query, documents, model, topN, minScore } = request.body || {};
      if (!query || typeof query !== "string") {
        return reply.code(400).send({ error: { code: "QUERY_REQUIRED", message: "query string is required" } });
      }
      if (!documents || !Array.isArray(documents) || documents.length === 0) {
        return reply.code(400).send({ error: { code: "DOCUMENTS_REQUIRED", message: "documents array is required and cannot be empty" } });
      }

      if (!ai.rerank) throw Object.assign(new Error("Production rerank provider is unavailable."), { status: 503, code: "RERANK_UNAVAILABLE" });
      let omniRes: Awaited<ReturnType<NonNullable<AIEngine["rerank"]>>>;
      try {
        omniRes = await ai.rerank({ query, documents, model, topN });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (/no configured|unavailable|not exposed|no rerank model/i.test(message)) {
          throw Object.assign(new Error("No configured production rerank model is available."), { status: 503, code: "RERANK_UNAVAILABLE" });
        }
        throw error;
      }
      const resultModel = omniRes.model;
      let results = omniRes.results.map((result, rankIndex) => ({
        index: result.index,
        document: documents[result.index] ?? "",
        relevanceScore: result.relevanceScore,
        rank: rankIndex + 1,
      }));

      // Apply minScore threshold if specified
      if (typeof minScore === "number" && minScore > 0) {
        results = results.filter((r) => r.relevanceScore >= minScore);
      }

      return {
        id: "rerank_" + randomUUID(),
        model: resultModel,
        query,
        results,
        totalEvaluated: documents.length,
      };
    } catch (error) {
      return sendError(reply, error);
    }
  });

  app.get("/ai/resilience", async (request, reply) => {
    try {
      // Breakers and connection lockouts of the whole installation (every account's connections): operators only.
      if (!isAdministrator(await authorize(auth, request, "workspace:read"))) return reply.code(403).send({ error: { code: "ADMIN_REQUIRED", message: "AI routing status is limited to administrators." } });
      if (!ai.resilienceStatus) return reply.code(503).send({ error: { code: "OMNIROUTE_RESILIENCE_UNAVAILABLE", message: "Npati AI routing status is unavailable" } });
      return await ai.resilienceStatus();
    } catch (error) { return sendError(reply, error); }
  });

  // What the signed-in account's own AI key has used. Hosted: from its OmniRoute key; shared installation: unavailable.
  app.get("/ai/usage", async (request, reply) => {
    try {
      await authorize(auth, request, "workspace:read");
      reply.header("cache-control", "private, no-store");
      return await marketplace.accountUsage();
    } catch (error) { return sendError(reply, error); }
  });

  // Live state of the connected providers and their models. Hosted: the account's own connections only.
  app.get("/ai/model-health", async (request, reply) => {
    try {
      await authorize(auth, request, "workspace:read");
      reply.header("cache-control", "private, no-store");
      return { providers: await marketplace.modelHealth() };
    } catch (error) { return sendError(reply, error); }
  });

  app.get<{ Querystring: Record<string, string | undefined> }>("/ai/marketplace", async (request, reply) => {
    try {
      const scope = await authorize(auth, request, "workspace:read");
      const stored = await preferences.get(scope);
      const query: MarketplaceQuery = {
        scope: (request.query.scope as MarketplaceQuery["scope"]) || "ai",
        tab: request.query.tab as MarketplaceQuery["tab"],
        search: request.query.search,
        type: request.query.type as MarketplaceQuery["type"],
        auth: request.query.auth as ProviderAuthType,
        cost: request.query.cost as ProviderFreeStatus,
        capability: request.query.capability,
        connectableOnly: request.query.connectableOnly === "true",
        offset: Number.parseInt(request.query.offset ?? "0", 10) || 0,
        limit: Number.parseInt(request.query.limit ?? "24", 10) || 24,
        refresh: request.query.refresh === "true",
      };
      const addedModelIds = stored.addedModels.map((model) => model.id);
      if (request.query.includeLibrary !== "true" || query.offset !== 0) return await marketplace.marketplace(query, addedModelIds);
      reply.header("cache-control", "private, no-store");
      // Settings -> AI opens with this one request: the account's usage and model status are read at the same time as
      // the catalog and come with it when ready. They never delay the library and the catalog (see openingInsights).
      const insights = openingInsights(marketplace);
      try {
        const catalog = await marketplace.marketplace(query, addedModelIds);
        return { library: stored, catalog, insights: await insights.ready() };
      } catch (error) {
        // The personal library remains available if the provider catalog temporarily fails.
        return { library: stored, catalog: null, catalogError: publicMarketplaceMessage(error), insights: await insights.ready(0) };
      }
    } catch (error) { return sendError(reply, error); }
  });

  app.get<{ Querystring: Record<string, string | undefined> }>("/ai/providers", async (request, reply) => {
    try {
      await authorize(auth, request, "workspace:read");
      const scope = (request.query.scope as MarketplaceQuery["scope"]) || "ai";
      return (await marketplace.marketplace({ limit: 400, scope })).providers;
    }
    catch (error) { return sendError(reply, error); }
  });

  app.get<{ Params: { providerId: string } }>("/ai/providers/:providerId/icon", async (request, reply) => {
    try {
      const icon = await marketplace.providerIcon(request.params.providerId);
      return reply
        .header("content-type", icon.contentType)
        .header("cache-control", "no-cache, no-store, must-revalidate")
        .send(Buffer.from(icon.body));
    } catch (error) { return sendError(reply, error); }
  });

  app.get<{ Params: { providerId: string } }>("/ai/providers/:providerId", async (request, reply) => {
    try { await authorize(auth, request, "workspace:read"); return await marketplace.provider(request.params.providerId); }
    catch (error) { return sendError(reply, error); }
  });

  app.get<{ Params: { providerId: string }; Querystring: { refresh?: string; search?: string; offset?: string; limit?: string } }>(
    "/ai/providers/:providerId/models",
    async (request, reply) => {
      try {
        const stored = await preferences.get(await authorize(auth, request, "workspace:read"));
        const models = await marketplace.models(request.params.providerId, stored.addedModels.map((model) => model.id), request.query.refresh === "true");
        const search = request.query.search?.trim().toLowerCase();
        const filtered = search ? models.filter((model) => `${model.id} ${model.name} ${model.capabilities.join(" ")}`.toLowerCase().includes(search)) : models;
        const offset = Math.max(0, Number.parseInt(request.query.offset ?? "0", 10) || 0);
        const limit = Math.min(100, Math.max(1, Number.parseInt(request.query.limit ?? "48", 10) || 48));
        const page = filtered.slice(offset, offset + limit);
        return { models: page, pagination: { offset, limit, returned: page.length, total: filtered.length, hasMore: offset + page.length < filtered.length } };
      } catch (error) { return sendError(reply, error); }
    },
  );

  app.post<{ Params: { providerId: string }; Body: { apiKey?: string; name?: string; baseUrl?: string; providerSpecificData?: Record<string, unknown> } }>(
    "/ai/providers/:providerId/connect",
    { schema: { body: { type: "object", additionalProperties: false, properties: {
      apiKey: { type: "string", maxLength: 100000 }, name: { type: "string", maxLength: 200 },
      baseUrl: { type: "string", maxLength: 2000 }, providerSpecificData: { type: "object", additionalProperties: true },
    } } } },
    async (request, reply) => {
      try { await authorize(auth, request, "workspace:write"); return await marketplace.connect(request.params.providerId, request.body); }
      catch (error) { return sendError(reply, error); }
    },
  );

  app.delete<{ Params: { providerId: string } }>("/ai/providers/:providerId", async (request, reply) => {
    try {
      const scope = await authorize(auth, request, "workspace:write");
      const result = await marketplace.disconnect(request.params.providerId);
      const before = await preferences.get(scope);
      const updated = await preferences.removeProvider(scope, request.params.providerId);
      return { ...result, removedModels: before.addedModels.length - updated.addedModels.length };
    }
    catch (error) { return sendError(reply, error); }
  });

  app.post<{ Params: { providerId: string } }>("/ai/providers/:providerId/test", async (request, reply) => {
    try { await authorize(auth, request, "workspace:write"); return await marketplace.test(request.params.providerId); }
    catch (error) { return sendError(reply, error); }
  });

  app.post<{ Params: { providerId: string } }>("/ai/providers/:providerId/refresh-models", async (request, reply) => {
    try { await authorize(auth, request, "workspace:write"); return await marketplace.refreshModels(request.params.providerId); }
    catch (error) { return sendError(reply, error); }
  });

  app.post<{ Params: { providerId: string } }>("/ai/providers/:providerId/oauth/start", async (request, reply) => {
    try { await authorize(auth, request, "workspace:write"); return await marketplace.startOAuth(request.params.providerId); }
    catch (error) { return sendError(reply, error); }
  });

  app.post<{ Params: { flowId: string } }>("/ai/oauth/:flowId/poll", async (request, reply) => {
    try { await authorize(auth, request, "workspace:write"); return await marketplace.pollOAuth(request.params.flowId); }
    catch (error) { return sendError(reply, error); }
  });

  app.post<{ Params: { flowId: string }; Body: { code: string } }>("/ai/oauth/:flowId/complete", {
    schema: { body: { type: "object", required: ["code"], additionalProperties: false, properties: { code: { type: "string", minLength: 1, maxLength: 10000 } } } },
  }, async (request, reply) => {
    try { await authorize(auth, request, "workspace:write"); return await marketplace.completeOAuth(request.params.flowId, request.body.code); }
    catch (error) { return sendError(reply, error); }
  });

  app.get("/ai/models/added", async (request) => {
    const scope = await authorize(auth, request, "workspace:read");
    return (await preferences.get(scope)).addedModels;
  });

  app.post<{ Body: { providerId: string; modelId: string } }>("/ai/models/add", {
    schema: { body: { type: "object", required: ["providerId", "modelId"], additionalProperties: false, properties: {
      providerId: { type: "string", minLength: 1, maxLength: 100 }, modelId: { type: "string", minLength: 1, maxLength: 500 },
    } } },
  }, async (request, reply) => {
    try {
      const scope = await authorize(auth, request, "workspace:write");
      const stored = await preferences.get(scope);
      const models = await marketplace.models(request.body.providerId, stored.addedModels.map((model) => model.id));
      const model = models.find((item) => item.id === request.body.modelId);
      if (!model) return reply.code(404).send({ error: { code: "MODEL_NOT_FOUND", message: "Model not found in the current provider catalog" } });
      return await preferences.add(scope, model);
    } catch (error) { return sendError(reply, error); }
  });

  app.delete<{ Body: { modelId: string } }>("/ai/models", {
    schema: { body: { type: "object", required: ["modelId"], additionalProperties: false, properties: { modelId: { type: "string", minLength: 1, maxLength: 500 } } } },
  }, async (request, reply) => {
    try { return await preferences.remove(await authorize(auth, request, "workspace:write"), request.body.modelId); }
    catch (error) { return sendError(reply, error); }
  });

  app.put<{ Body: { modelId: string } }>("/ai/models/default", {
    schema: { body: { type: "object", required: ["modelId"], additionalProperties: false, properties: { modelId: { type: "string", minLength: 1, maxLength: 500 } } } },
  }, async (request, reply) => {
    try { return await preferences.setDefault(await authorize(auth, request, "workspace:write"), request.body.modelId); }
    catch (error) { return sendError(reply, error); }
  });

  app.get("/ai/routing", async (request) => {
    const scope = await authorize(auth, request, "workspace:read");
    return (await preferences.get(scope)).routing;
  });
  app.put<{ Body: {
    mode: AIMode; defaultModelId?: string | null; preferFree?: boolean; fallbackOnFailure?: boolean;
    balanceQualityCost?: boolean; compression?: AICompressionMode; monthlyBudgetUsd?: number;
    warningPercent?: number; stopPaidWhenLimitReached?: boolean;
  } }>("/ai/routing", {
    schema: { body: { type: "object", required: ["mode"], additionalProperties: false, properties: {
      mode: { type: "string", enum: ["automatic", "manual"] }, defaultModelId: { anyOf: [{ type: "string", maxLength: 500 }, { type: "null" }] },
      preferFree: { type: "boolean" }, fallbackOnFailure: { type: "boolean" }, balanceQualityCost: { type: "boolean" },
      compression: { type: "string", enum: ["stacked", "off"] },
      monthlyBudgetUsd: { type: "number", minimum: 0, maximum: 1000000 },
      warningPercent: { type: "number", minimum: 1, maximum: 100 },
      stopPaidWhenLimitReached: { type: "boolean" },
    } } },
  }, async (request, reply) => {
    try {
      const { mode, defaultModelId, ...policy } = request.body;
      const routing = (await preferences.setRouting(await authorize(auth, request, "workspace:write"), mode, defaultModelId, policy)).routing;
      return routing;
    }
    catch (error) { return sendError(reply, error); }
  });
}
