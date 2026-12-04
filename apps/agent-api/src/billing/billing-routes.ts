import { timingSafeEqual } from "node:crypto";
import { Readable } from "node:stream";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { billingPlanFeatures, type BillingFeaturePlan } from "@npati/shared";
import type { AuthProvider } from "../auth";
import type { BackendBillingEvent, BillingUserAction } from "./billing-backend-client";
import { BILLING_SIGNATURE_HEADER, verifyBillingSignature } from "./billing-signing";
import { AgentBillingService, BillingPolicyError, CreditsExhaustedError } from "./billing-service";

/**
 * NPATI Agent billing routes:
 * - POST /internal/billing/events  — events from the main backend (HMAC-signed, no user token);
 * - GET  /billing/summary          — plan, balance by wallet, usage of the cycle (Settings → AI);
 * - GET  /billing/usage/history    — the user's metered calls.
 * Purchases themselves go to the main backend (/api/v1/agent-billing/*), never through the Agent.
 */
const EVENTS_PATH = "/internal/billing/events";

export function billingErrorReply(reply: FastifyReply, error: unknown) {
  if (error instanceof CreditsExhaustedError) {
    return reply.code(402).send({ error: { code: error.code, message: error.message, ...error.details } });
  }
  if (error instanceof BillingPolicyError) {
    return reply.code(error.status).send({ error: { code: error.code, message: error.message } });
  }
  throw error;
}

export function registerBillingRoutes(
  app: FastifyInstance,
  options: { auth: AuthProvider; billing?: AgentBillingService; eventsSecret?: string; backendUrl?: string },
) {
  let pendingCatalog: Promise<unknown> | undefined;
  app.get("/billing/catalog", async (_request, reply) => {
    reply.header("Cache-Control", "no-store");
    try {
      if (!options.backendUrl) throw new Error("Billing backend is unavailable");
      pendingCatalog ??= fetch(`${options.backendUrl.replace(/\/$/, "")}/api/v1/agent-billing/plans`, { cache: "no-store", signal: AbortSignal.timeout(5000) })
        .then(async response => {
          const body = await response.json() as { success?: boolean; data?: { plans?: BillingFeaturePlan[] } };
          if (!response.ok || !body.success || !Array.isArray(body.data?.plans)) throw new Error("Billing catalog is unavailable");
          return { ...body.data, plans: body.data.plans.map(plan => ({ ...plan, features: billingPlanFeatures(plan) })) };
        }).finally(() => { pendingCatalog = undefined; });
      return reply.send(await pendingCatalog);
    } catch {
      return reply.code(503).send({ error: { code: "BILLING_UNAVAILABLE", message: "Billing catalog is unavailable." } });
    }
  });
  // The signature covers the exact bytes the backend sent, so keep them before JSON parsing.
  app.addHook("preParsing", async (request, _reply, payload) => {
    if (request.method !== "POST" || !request.url.startsWith(EVENTS_PATH)) return payload;
    const chunks: Buffer[] = [];
    for await (const chunk of payload) chunks.push(Buffer.from(chunk));
    const raw = Buffer.concat(chunks);
    (request as unknown as { rawBody?: Buffer }).rawBody = raw;
    return Readable.from(raw);
  });

  app.post(EVENTS_PATH, { bodyLimit: 64 * 1024 }, async (request, reply) => {
    if (!options.billing || !options.eventsSecret) {
      return reply.code(503).send({ error: { code: "BILLING_UNAVAILABLE", message: "Billing is not configured." } });
    }
    const raw = (request as unknown as { rawBody?: Buffer }).rawBody?.toString("utf8") ?? "";
    const signature = request.headers[BILLING_SIGNATURE_HEADER];
    if (!verifyBillingSignature(raw, Array.isArray(signature) ? signature[0] : signature, options.eventsSecret)) {
      return reply.code(401).send({ error: { code: "INVALID_SIGNATURE", message: "Invalid or expired billing signature." } });
    }
    let event: BackendBillingEvent;
    try { event = JSON.parse(raw) as BackendBillingEvent; } catch {
      return reply.code(400).send({ error: { code: "INVALID_EVENT", message: "Event is not valid JSON." } });
    }
    if (!event?.id || !Number.isInteger(event.seq) || !event.userId || !event.type) {
      return reply.code(400).send({ error: { code: "INVALID_EVENT", message: "Event is incomplete." } });
    }
    const applied = await options.billing.processEvent(event);
    return reply.send({ ok: true, applied });
  });

  app.get("/billing/summary", async (request, reply) => {
    const ctx = await options.auth.authenticate(request);
    if (!options.billing) return reply.code(503).send({ error: { code: "BILLING_UNAVAILABLE", message: "Billing is not configured." } });
    try { return await options.billing.summary(ctx.userId); } catch (error) { return billingErrorReply(reply, error); }
  });

  app.get<{ Querystring: { limit?: string; before?: string } }>("/billing/usage/history", async (request, reply) => {
    const ctx = await options.auth.authenticate(request);
    if (!options.billing) return reply.code(503).send({ error: { code: "BILLING_UNAVAILABLE", message: "Billing is not configured." } });
    const before = request.query.before ? new Date(request.query.before) : undefined;
    if (before && Number.isNaN(before.getTime())) return reply.code(400).send({ error: { code: "INVALID_CURSOR", message: "Invalid date." } });
    return { items: await options.billing.history(ctx.userId, Number(request.query.limit ?? 50), before) };
  });
}

function validInternalKey(value: string | string[] | undefined): boolean {
  const expected = process.env.AGENT_BILLING_INTERNAL_KEY;
  const received = Array.isArray(value) ? value[0] : value;
  if (!expected || expected.length < 32 || !received) return false;
  const left = Buffer.from(received);
  const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}

/**
 * - GET /internal/billing/users/:userId/refund-check — the backend's 14-day refund rule needs the credits used;
 * - /billing/account, /billing/checkout, … — purchases of the signed-in user, proxied to the backend's internal
 *   self-service routes, so the browser needs no second token for the main backend.
 */
export function registerBillingAccountRoutes(app: FastifyInstance, options: { auth: AuthProvider; billing?: AgentBillingService }) {
  app.get<{ Params: { userId: string }; Querystring: { from?: string; to?: string; sourceTransactionId?: string; wallet?: string } }>(
    "/internal/billing/users/:userId/refund-check",
    async (request, reply) => {
      if (!validInternalKey(request.headers["x-npati-agent-key"])) return reply.code(403).send({ error: { code: "ACCESS_DENIED" } });
      if (!options.billing) return reply.code(503).send({ error: { code: "BILLING_UNAVAILABLE" } });
      const from = new Date(request.query.from ?? "");
      const to = new Date(request.query.to ?? "");
      const wallet = request.query.wallet === "purchased" ? "purchased" : request.query.wallet === "bonus" ? "bonus" : "plan";
      if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || !/^[0-9a-f-]{36}$/i.test(request.query.sourceTransactionId ?? "")) {
        return reply.code(422).send({ error: { code: "INVALID_QUERY" } });
      }
      return options.billing.ledger.refundCheck(request.params.userId, from, to, `txn:${request.query.sourceTransactionId}:${wallet}`);
    },
  );

  const proxy = (action: BillingUserAction) => async (request: FastifyRequest<{ Body: unknown; Querystring: Record<string, string> }>, reply: FastifyReply) => {
    const ctx = await options.auth.authenticate(request);
    const client = options.billing?.backendClient;
    if (!options.billing || !client?.userAction) {
      return reply.code(503).send({ success: false, error: { code: "BILLING_UNAVAILABLE", message: "Billing is not configured." } });
    }
    const query: Record<string, string> = {};
    if (action === "billing" && typeof request.query?.country === "string" && /^[A-Za-z]{2}$/.test(request.query.country)) {
      query.country = request.query.country.toUpperCase();
    }
    let body = request.body;
    if (action === "checkout" && body && typeof body === "object") {
      const checkout = body as { kind?: string; orderMeasurement?: { google?: boolean; googleRenewals?: boolean; meta?: boolean; visit?: unknown } };
      if (checkout.kind === "plan" && checkout.orderMeasurement) {
        const meta = checkout.orderMeasurement.meta === true;
        const google = checkout.orderMeasurement.google === true;
        body = { ...checkout, orderMeasurement: {
          google, googleRenewals: google && checkout.orderMeasurement.googleRenewals === true, meta,
          visit: google ? checkout.orderMeasurement.visit : undefined,
          userAgent: meta ? request.headers["user-agent"]?.slice(0, 512) : undefined,
        } };
      }
    }
    const result = await client.userAction(ctx.userId, action, body, query);
    if (action === "billing") reply.header("Cache-Control", "no-store");
    if (action !== "billing") await options.billing.forget(ctx.userId);
    return reply.code(result.status).send(result.body);
  };
  app.get("/billing/account", proxy("billing"));
  app.post("/billing/checkout", proxy("checkout"));
  app.post("/billing/charge-saved-card", proxy("charge-saved-card"));
  app.post("/billing/cancel", proxy("cancel"));
  app.post("/billing/resume", proxy("resume"));
  app.post("/billing/downgrade", proxy("downgrade"));
  app.put("/billing/auto-reload", proxy("auto-reload"));
}

/** Background upkeep: returns a stop function. */
export function startBillingMaintenance(billing: AgentBillingService, log: { warn: (obj: object, msg: string) => void }) {
  const release = setInterval(() => { void billing.ledger.releaseExpired().catch((error) => log.warn({ error: String(error) }, "Billing: releasing expired holds failed")); }, 60_000);
  const catchUp = setInterval(() => { void billing.catchUpEvents().catch((error) => log.warn({ error: String(error) }, "Billing: event catch-up failed")); }, 5 * 60_000);
  release.unref?.();
  catchUp.unref?.();
  setTimeout(() => { void billing.catchUpEvents().catch(() => undefined); }, 10_000).unref?.();
  return () => { clearInterval(release); clearInterval(catchUp); };
}
