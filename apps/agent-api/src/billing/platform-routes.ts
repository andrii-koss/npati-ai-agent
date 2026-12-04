import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { AuthContext } from "@npati/workspace";
import { AuthenticationError, PLATFORM_MODELS_PERMISSION, type AuthProvider } from "../auth";
import { PlatformPool, PlatformPoolError } from "./platform-pool";
import type { AISource, PlatformAccess } from "./platform-access";
import type { BackendAccountProfile, BillingBackendClient } from "./billing-backend-client";

/**
 * NPATI platform model pool administration (permission `platform.models.manage`) and the account's AI source switch.
 * Provider keys are accepted once and passed to OmniRoute; responses only ever contain masks.
 */

const PROVIDER_ID = { type: "string", pattern: "^[a-z0-9][a-z0-9._-]{0,79}$" } as const;
const ACCOUNT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MODEL_BODY = {
  type: "object",
  additionalProperties: false,
  required: ["providerId", "model", "displayName", "tier", "priceInputPerM", "priceCachedPerM", "priceOutputPerM", "multiplier", "priority", "weight", "capabilities", "monthlyBudgetUsd", "enabled"],
  properties: {
    providerId: PROVIDER_ID,
    model: { type: "string", minLength: 3, maxLength: 200, pattern: "^[A-Za-z0-9][A-Za-z0-9._:/-]*$" },
    displayName: { type: "string", minLength: 1, maxLength: 120 },
    tier: { type: "string", enum: ["basic", "standard", "premium"] },
    priceInputPerM: { type: "integer", minimum: 0, maximum: 10_000_000 },
    priceCachedPerM: { type: "integer", minimum: 0, maximum: 10_000_000 },
    priceOutputPerM: { type: "integer", minimum: 0, maximum: 10_000_000 },
    multiplier: { type: "number", exclusiveMinimum: 0, maximum: 100 },
    priority: { type: "integer", minimum: 0, maximum: 100_000 },
    weight: { type: "integer", minimum: 1, maximum: 1000 },
    capabilities: { type: "array", maxItems: 10, items: { type: "string", enum: ["chat", "tools", "vision", "code"] } },
    monthlyBudgetUsd: { anyOf: [{ type: "number", minimum: 0, maximum: 10_000_000 }, { type: "null" }] },
    enabled: { type: "boolean" },
  },
} as const;

type ModelBody = {
  providerId: string; model: string; displayName: string; tier: "basic" | "standard" | "premium";
  priceInputPerM: number; priceCachedPerM: number; priceOutputPerM: number; multiplier: number; priority: number; weight: number;
  capabilities: string[]; monthlyBudgetUsd: number | null; enabled: boolean;
};

export function canManagePlatform(ctx: Pick<AuthContext, "permissions">) {
  return ctx.permissions.includes(PLATFORM_MODELS_PERMISSION);
}

function failure(reply: FastifyReply, error: unknown) {
  if (error instanceof PlatformPoolError) return reply.code(error.status).send({ error: { code: error.code, message: error.message } });
  const status = (error as { status?: number })?.status;
  const code = (error as { code?: string })?.code;
  if (status && status >= 400 && status < 500) return reply.code(status).send({ error: { code: code ?? "REQUEST_FAILED", message: error instanceof Error ? error.message : "Request failed" } });
  throw error;
}

export function registerPlatformRoutes(app: FastifyInstance, options: {
  auth: AuthProvider;
  pool?: PlatformPool;
  access?: PlatformAccess;
  billingBackend?: BillingBackendClient;
  /** Whether the account has its own provider key (My Models). */
  hasOwnKey: (ctx: AuthContext) => Promise<boolean>;
  /** A model in the account's My Models library, or undefined. */
  libraryModel?: (ctx: AuthContext, modelId: string) => Promise<{ id: string; providerId: string; name: string; capabilities: string[] } | undefined>;
  /** The account's own OmniRoute connection for a provider, or undefined. */
  ownConnection?: (ctx: AuthContext, providerId: string) => Promise<string | undefined>;
}) {
  const admin = async (request: FastifyRequest) => {
    const ctx = await options.auth.authenticate(request);
    if (!canManagePlatform(ctx)) throw new AuthenticationError("Only platform administrators can manage Npati models.", 403, "FORBIDDEN");
    if (!options.pool) throw new PlatformPoolError("Platform models need the database.", 503, "PLATFORM_UNAVAILABLE");
    return { ctx, pool: options.pool };
  };

  app.get("/admin/platform/access", async (request) => {
    const ctx = await options.auth.authenticate(request);
    return { canManage: canManagePlatform(ctx) && Boolean(options.pool) };
  });

  app.get("/admin/platform", async (request, reply) => {
    try {
      const { pool } = await admin(request);
      const [connections, models, settings, spend, audit] = await Promise.all([
        pool.listConnections(), pool.listModels(), pool.settings(), pool.monthSpend(), pool.auditLog(50),
      ]);
      return {
        connections, models, settings, audit,
        spend: { totalUsd: spend.total, byModel: Object.fromEntries(spend.byModel) },
      };
    } catch (error) { return failure(reply, error); }
  });

  app.post<{ Body: { providerId: string; apiKey: string } }>("/admin/platform/connections", {
    schema: { body: { type: "object", additionalProperties: false, required: ["providerId", "apiKey"], properties: { providerId: PROVIDER_ID, apiKey: { type: "string", minLength: 8, maxLength: 1000 } } } },
  }, async (request, reply) => {
    try {
      const { ctx, pool } = await admin(request);
      return reply.code(201).send(await pool.connect(request.body.providerId, request.body.apiKey, ctx.userId));
    } catch (error) { return failure(reply, error); }
  });

  app.delete<{ Params: { providerId: string } }>("/admin/platform/connections/:providerId", async (request, reply) => {
    try {
      const { ctx, pool } = await admin(request);
      await pool.disconnect(request.params.providerId, ctx.userId);
      return { disconnected: true };
    } catch (error) { return failure(reply, error); }
  });

  app.post<{ Params: { providerId: string } }>("/admin/platform/connections/:providerId/test", async (request, reply) => {
    try {
      const { pool } = await admin(request);
      return await pool.testConnection(request.params.providerId);
    } catch (error) { return failure(reply, error); }
  });

  app.post<{ Body: ModelBody }>("/admin/platform/models", { schema: { body: MODEL_BODY } }, async (request, reply) => {
    try {
      const { ctx, pool } = await admin(request);
      return reply.code(201).send(await pool.saveModel(request.body, ctx.userId));
    } catch (error) { return failure(reply, error); }
  });

  app.put<{ Params: { id: string }; Body: ModelBody }>("/admin/platform/models/:id", { schema: { body: MODEL_BODY } }, async (request, reply) => {
    try {
      const { ctx, pool } = await admin(request);
      return await pool.saveModel({ ...request.body, id: request.params.id }, ctx.userId);
    } catch (error) { return failure(reply, error); }
  });

  app.delete<{ Params: { id: string } }>("/admin/platform/models/:id", async (request, reply) => {
    try {
      const { ctx, pool } = await admin(request);
      await pool.deleteModel(request.params.id, ctx.userId);
      return { deleted: true };
    } catch (error) { return failure(reply, error); }
  });

  app.put<{ Body: { globalMonthlyBudgetUsd: number | null; killSwitch: boolean } }>("/admin/platform/settings", {
    schema: { body: { type: "object", additionalProperties: false, required: ["globalMonthlyBudgetUsd", "killSwitch"], properties: {
      globalMonthlyBudgetUsd: { anyOf: [{ type: "number", minimum: 0, maximum: 100_000_000 }, { type: "null" }] },
      killSwitch: { type: "boolean" },
    } } },
  }, async (request, reply) => {
    try {
      const { ctx, pool } = await admin(request);
      return await pool.updateSettings(request.body, ctx.userId);
    } catch (error) { return failure(reply, error); }
  });

  // ------------------------------------------------------------ Automatic from the administrator's My Models

  /** Model ids of My Models that are in Automatic (shown as a toggle on each My Models row). */
  app.get("/admin/platform/automatic", async (request, reply) => {
    try {
      const { pool } = await admin(request);
      return { models: (await pool.listModels()).filter((model) => model.enabled).map((model) => model.model) };
    } catch (error) { return failure(reply, error); }
  });

  app.post<{ Body: { modelId: string } }>("/admin/platform/automatic", {
    schema: { body: { type: "object", additionalProperties: false, required: ["modelId"], properties: { modelId: { type: "string", minLength: 3, maxLength: 300 } } } },
  }, async (request, reply) => {
    try {
      const { ctx, pool } = await admin(request);
      const model = await options.libraryModel?.(ctx, request.body.modelId);
      if (!model) return reply.code(404).send({ error: { code: "MODEL_NOT_IN_LIBRARY", message: "Add this model to My Models first." } });
      const connectionId = await options.ownConnection?.(ctx, model.providerId);
      if (!connectionId) return reply.code(409).send({ error: { code: "PROVIDER_NOT_CONNECTED", message: "Connect this provider with your key first." } });
      return reply.code(201).send(await pool.addFromLibrary({ providerId: model.providerId, connectionId, model: model.id, displayName: model.name, capabilities: model.capabilities }, ctx.userId));
    } catch (error) { return failure(reply, error); }
  });

  app.delete<{ Querystring: { modelId: string } }>("/admin/platform/automatic", async (request, reply) => {
    try {
      const { ctx, pool } = await admin(request);
      if (!request.query.modelId) return reply.code(400).send({ error: { code: "MODEL_REQUIRED", message: "modelId is required." } });
      await pool.removeFromAutomatic(request.query.modelId, ctx.userId);
      return { removed: true };
    } catch (error) { return failure(reply, error); }
  });

  /** NPATI Auto usage by account (admin statistics page). */
  app.get<{ Querystring: { days?: string } }>("/admin/platform/stats", async (request, reply) => {
    try {
      const { pool } = await admin(request);
      const [stats, settings, spend, models] = await Promise.all([pool.stats(Number(request.query.days ?? 30)), pool.settings(), pool.monthSpend(), pool.listModels()]);
      const ids = stats.byUser.map(row => row.userId).filter(id => ACCOUNT_ID.test(id));
      let profiles: Map<string, BackendAccountProfile> | undefined;
      if (ids.length && options.billingBackend?.getUserProfiles) {
        try {
          profiles = new Map((await options.billingBackend.getUserProfiles(ids)).map(profile => [profile.id, profile]));
        } catch (error) {
          request.log.warn({ err: error }, "Platform stats profile lookup unavailable");
        }
      }
      const byUser = stats.byUser.map(row => {
        const profile = profiles?.get(row.userId.toLowerCase());
        const fullName = [profile?.firstName?.trim(), profile?.lastName?.trim()].filter(Boolean).join(" ");
        const localName = row.name?.trim();
        return {
          ...row,
          name: fullName || profile?.displayName?.trim() || profile?.username || (localName !== "Dev User" ? localName : null) || null,
          avatarUrl: profile?.avatar ?? null,
          registered: ACCOUNT_ID.test(row.userId) ? (profiles ? Boolean(profile) : null) : false,
        };
      });
      reply.header("Cache-Control", "private, no-store");
      return { ...stats, byUser, settings, monthCostUsd: spend.total, automaticModels: models.filter((model) => model.enabled).map((model) => ({ model: model.model, name: model.displayName, tier: model.tier })) };
    } catch (error) { return failure(reply, error); }
  });

  // ------------------------------------------------------------ the account's AI source (Settings → AI → AI mode)

  app.get("/billing/ai-source", async (request) => {
    const ctx = await options.auth.authenticate(request);
    const hasOwnKey = await options.hasOwnKey(ctx).catch(() => false);
    if (!options.access) return { source: "own" as AISource, platformAvailable: false, hasOwnKey };
    return { source: await options.access.source(ctx, hasOwnKey), platformAvailable: await options.access.available(), hasOwnKey };
  });

  app.put<{ Body: { source: AISource } }>("/billing/ai-source", {
    schema: { body: { type: "object", additionalProperties: false, required: ["source"], properties: { source: { type: "string", enum: ["platform", "own"] } } } },
  }, async (request, reply) => {
    try {
      const ctx = await options.auth.authenticate(request);
      if (!options.access) return reply.code(503).send({ error: { code: "PLATFORM_UNAVAILABLE", message: "Npati models are not available on this installation." } });
      const hasOwnKey = await options.hasOwnKey(ctx).catch(() => false);
      await options.access.setSource(ctx, request.body.source);
      return { source: request.body.source, platformAvailable: await options.access.available(), hasOwnKey };
    } catch (error) { return failure(reply, error); }
  });
}
