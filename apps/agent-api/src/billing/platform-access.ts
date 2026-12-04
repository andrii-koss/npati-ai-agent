import { randomUUID } from "node:crypto";
import type { AuthContext, WorkspaceStore } from "@npati/workspace";
import type { InferenceMeter, InferenceUsage, OmniRouteCredential } from "@npati/omniroute-adapter";
import { AgentBillingService, BillingPolicyError } from "./billing-service";
import { PlatformPool, priceOf } from "./platform-pool";

/**
 * Which models an account's requests use, and the metering of NPATI platform models.
 *
 * AI source:
 * - "platform" — NPATI Auto: the platform pool, paid with plan credits;
 * - "own"      — the account's own provider keys (My Models), never metered.
 * Default: "own" when the account has its own connection, otherwise "platform".
 */
export type AISource = "platform" | "own";
const SOURCE_SETTING = "ai.source";

export interface PlatformScope {
  apiKey: string;
  resolveAutoModel: () => Promise<string | undefined>;
  resolveAutoCandidates: NonNullable<OmniRouteCredential["resolveAutoCandidates"]>;
  meter: InferenceMeter;
  platform: true;
}

export class PlatformAccess {
  constructor(
    private readonly pool: PlatformPool,
    private readonly billing: AgentBillingService,
    private readonly store: WorkspaceStore,
  ) {}

  async source(ctx: AuthContext, hasOwnKey: boolean): Promise<AISource> {
    const stored = await this.store.getUserSetting(ctx, SOURCE_SETTING).catch(() => null);
    const value = (stored?.value as { source?: string } | undefined)?.source;
    if (value === "platform" || value === "own") return value;
    return hasOwnKey ? "own" : "platform";
  }

  async setSource(ctx: AuthContext, source: AISource) {
    for (let attempt = 0; attempt < 3; attempt++) {
      const current = await this.store.getUserSetting(ctx, SOURCE_SETTING).catch(() => null);
      if (await this.store.setUserSetting(ctx, SOURCE_SETTING, { source }, current?.revision ?? 0)) return source;
    }
    throw Object.assign(new Error("Your AI settings changed at the same time. Try again."), { status: 409, code: "SETTINGS_CHANGED" });
  }

  /** Whether NPATI Auto can serve anyone right now (a key, a model, no kill switch). */
  async available(): Promise<boolean> {
    const [key, settings, models] = await Promise.all([this.pool.scopedKey(), this.pool.settings(), this.pool.listModels()]);
    return Boolean(key) && !settings.killSwitch && models.some((model) => model.enabled);
  }

  /**
   * The credential scope for an account that uses NPATI Auto, or null when it uses its own key (or Auto is off).
   * `feature` labels usage (chat / code / work); calls after the first in one scope are steps of a running task and
   * may finish within the plan's overdraft.
   */
  async scopeFor(ctx: AuthContext, hasOwnKey: boolean, feature = "chat"): Promise<PlatformScope | null> {
    if ((await this.source(ctx, hasOwnKey)) !== "platform") return null;
    const apiKey = await this.pool.scopedKey();
    if (!apiKey) return null;
    const userId = ctx.userId;
    const candidates: PlatformScope["resolveAutoCandidates"] = async (requirements) => {
      const ent = await this.billing.entitlements(userId);
      return (await this.pool.candidates(ent.limits.allowed_model_tiers))
        .filter((model) => !requirements?.vision || model.capabilities.includes("vision"))
        .map((model) => model.model);
    };
    return {
      platform: true,
      apiKey,
      resolveAutoCandidates: candidates,
      resolveAutoModel: async () => (await candidates())[0],
      meter: this.meter(userId, feature),
    };
  }

  /** Reserve before / settle after every provider attempt (docs, section 6). */
  meter(userId: string, feature: string): InferenceMeter {
    const planRequestId = randomUUID();
    const pending = new Map<string, { model: string }>();
    let calls = 0;
    return {
      begin: async ({ model, promptTokens, maxOutputTokens }) => {
        const entry = await this.pool.findModel(model);
        if (!entry || !entry.enabled) throw new BillingPolicyError("This model is not part of Npati Auto.", 403, "MODEL_NOT_IN_PLAN");
        const requestId = `${feature}:${randomUUID()}`;
        const reservation = await this.billing.reserveCall({
          userId, requestId, planRequestId, price: priceOf(entry), promptTokens, maxOutputTokens,
          continuingTask: calls > 0, allowSmallerResponse: true,
        });
        calls++;
        pending.set(requestId, { model });
        return reservation.maxOutputTokens === maxOutputTokens ? requestId : { handle: requestId, maxOutputTokens: reservation.maxOutputTokens };
      },
      finish: async (handle, { model, usage, estimate }) => {
        const started = pending.get(handle);
        pending.delete(handle);
        const entry = (await this.pool.findModel(model)) ?? (started ? await this.pool.findModel(started.model) : undefined);
        if (!entry) { await this.billing.releaseCall(handle); return; }
        const reported: InferenceUsage = usage ?? estimate;
        const cached = Math.min(Math.max(reported.cachedTokens ?? 0, 0), Math.max(reported.promptTokens, 0));
        await this.billing.settleCall({
          userId,
          requestId: handle,
          price: priceOf(entry),
          usage: { inputTokens: Math.max(reported.promptTokens - cached, 0), cachedInputTokens: cached, outputTokens: Math.max(reported.completionTokens, 0) },
          provider: entry.providerId,
          model: entry.model,
          modelPoolId: entry.id,
          feature,
        });
      },
      abort: async (handle) => {
        pending.delete(handle);
        await this.billing.releaseCall(handle);
      },
    };
  }
}

let processPlatformAccess: PlatformAccess | undefined;
/** One platform access per process; the request and job scopes (ai-tenant-providers.ts) consult it. */
export function setProcessPlatformAccess(access: PlatformAccess | undefined) { processPlatformAccess = access; }
export function currentPlatformAccess() { return processPlatformAccess; }
