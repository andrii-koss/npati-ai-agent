import type { Pool, PoolClient } from "pg";
import { planResourceLimit, type PlanResource } from "@npati/shared";
import { PlanResourceLimitError } from "@npati/workspace";
import { CreditLedger, InsufficientCreditsError, type CreditBalance, type Wallet } from "./credit-ledger";
import type { BackendBillingEvent, BackendEntitlements, BillingBackendClient, PlanLimits } from "./billing-backend-client";
import {
  creditsForUsage, estimateCredits, peakCostUsdMicros, tierAllowed, type ModelCreditPrice, type TokenUsage,
} from "./credit-pricing";

/**
 * NPATI Agent billing: entitlements from the main backend, plan credits per monthly cycle, metering of
 * platform-model calls and backend events. Docs: docs/billing-plans-credits-platform-models.md.
 *
 * Only platform models (the NPATI pool used by AI mode "Auto") are metered. Models a user connected with their
 * own key never reach this service.
 */

export interface StoredEntitlements extends BackendEntitlements {
  sourceEventSeq: number;
  fetchedAt: string;
}

export class CreditsExhaustedError extends Error {
  readonly status = 402;
  readonly code: "CREDITS_EXHAUSTED" | "INSUFFICIENT_CREDITS";
  constructor(readonly details: {
    planCode: string;
    required: number;
    available: number;
    held?: number;
    canBuyCredits: boolean;
    canAutoReload: boolean;
    creditCycleEnd: string;
    actions: Array<"buy_credits" | "auto_reload" | "upgrade" | "use_own_model">;
  }) {
    const hasCredits = details.available + (details.held ?? 0) > 0;
    super(hasCredits
      ? `There are not enough Npati credits for this request. ${Math.max(0, details.available)} available, at least ${details.required} required.`
      : "Your Npati credits are used up.");
    this.code = hasCredits ? "INSUFFICIENT_CREDITS" : "CREDITS_EXHAUSTED";
  }
}

export class BillingPolicyError extends Error {
  constructor(message: string, readonly status: 403 | 429 | 503, readonly code: string, readonly retryAfterSeconds?: number) { super(message); }
}

/** A billing refusal anywhere in an error's cause chain (engines wrap provider errors), or undefined. */
type BillingError = CreditsExhaustedError | BillingPolicyError | PlanResourceLimitError;
const isBillingError = (error: unknown): error is BillingError => error instanceof CreditsExhaustedError || error instanceof BillingPolicyError || error instanceof PlanResourceLimitError;

export function findBillingError(error: unknown): BillingError | undefined {
  const seen = new Set<unknown>();
  let current: unknown = error;
  while (current && typeof current === "object" && !seen.has(current)) {
    seen.add(current);
    if (isBillingError(current)) return current;
    const next = current as { cause?: unknown; failures?: Array<{ error?: unknown }> };
    const nested = next.failures?.map((failure) => failure?.error).find(isBillingError);
    if (nested) return nested;
    current = next.cause;
  }
  return undefined;
}

/** The JSON error body of a billing refusal (402 / 403 / 429 / 503). */
export function billingErrorBody(error: BillingError) {
  if (error instanceof PlanResourceLimitError) return { code: error.code, message: error.message, resource: error.resource, limit: error.limit, used: error.used };
  return error instanceof CreditsExhaustedError
    ? { code: error.code, message: error.message, ...error.details }
    : { code: error.code, message: error.message, ...(error.retryAfterSeconds ? { retryAfterSeconds: error.retryAfterSeconds } : {}) };
}

/** Npati Code runs per credit month when a plan does not set `code_runs_per_month` (older plans). */
export const DEFAULT_CODE_RUNS_PER_MONTH: Readonly<Record<string, number>> = Object.freeze({ free: 30, pro: 600, business: 3000 });

export function codeRunsLimit(limits: Partial<PlanLimits> | undefined, planCode: string): number {
  const value = limits?.code_runs_per_month;
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? Math.floor(value) : DEFAULT_CODE_RUNS_PER_MONTH[planCode] ?? DEFAULT_CODE_RUNS_PER_MONTH.free!;
}

/** One plan grant per user, plan and cycle: the lazy path and the event path use the same key. */
export function planGrantKey(value: Pick<BackendEntitlements, "userId" | "planCode" | "creditCycleStart">): string {
  return `plan:${value.userId}:${value.planCode}:${new Date(value.creditCycleStart).toISOString()}`;
}

const ENTITLEMENTS_TTL_MS = 15 * 60 * 1000;
/** Plan code the backend uses for Creator Trial / long-term creator access (backend creator-trial.rules.ts). */
export const CREATOR_PLAN_CODE = "creator";

/** True for a creator plan whose period has ended: such a plan must come fresh from the backend, never from the cache. */
export function isExpiredCreatorPlan(value: Pick<BackendEntitlements, "planCode" | "periodEnd">, now: Date): boolean {
  return value.planCode === CREATOR_PLAN_CODE && Boolean(value.periodEnd) && new Date(value.periodEnd!).getTime() <= now.getTime();
}
/** A running step may finish past zero, up to 5% of the monthly credits (docs, section 12.6). */
const OVERDRAFT_SHARE = 0.05;
const RESERVATION_TTL_MS = 15 * 60 * 1000;

function rowToEntitlements(row: Record<string, any>): StoredEntitlements {
  const iso = (value: Date | null) => (value ? value.toISOString() : null);
  return {
    userId: row.user_id,
    planCode: row.plan_code,
    planName: row.plan_name,
    limits: row.limits as PlanLimits,
    status: row.status,
    billingInterval: row.billing_interval,
    periodStart: iso(row.period_start),
    periodEnd: iso(row.period_end),
    creditCycleStart: row.credit_cycle_start.toISOString(),
    creditCycleEnd: row.credit_cycle_end.toISOString(),
    cancelAtPeriodEnd: row.cancel_at_period_end,
    autoReloadThreshold: row.auto_reload_threshold === null ? null : Number(row.auto_reload_threshold),
    sourceEventSeq: Number(row.source_event_seq),
    fetchedAt: row.fetched_at.toISOString(),
  };
}

export class AgentBillingService {
  readonly ledger: CreditLedger;
  private readonly cache = new Map<string, { value: StoredEntitlements; at: number }>();

  constructor(private readonly pool: Pool, private readonly backend?: BillingBackendClient, private readonly now: () => Date = () => new Date()) {
    this.ledger = new CreditLedger(pool);
  }

  // ------------------------------------------------------------ entitlements

  private async upsertEntitlements(db: Pool | PoolClient, value: BackendEntitlements, seq: number | null): Promise<boolean> {
    const result = await db.query(
      `INSERT INTO billing_entitlements (user_id, plan_code, plan_name, limits, status, billing_interval, period_start, period_end,
         credit_cycle_start, credit_cycle_end, cancel_at_period_end, auto_reload_threshold, source_event_seq, fetched_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,COALESCE($13, 0),now(),now())
       ON CONFLICT (user_id) DO UPDATE SET
         plan_code = EXCLUDED.plan_code, plan_name = EXCLUDED.plan_name, limits = EXCLUDED.limits, status = EXCLUDED.status,
         billing_interval = EXCLUDED.billing_interval, period_start = EXCLUDED.period_start, period_end = EXCLUDED.period_end,
         credit_cycle_start = EXCLUDED.credit_cycle_start, credit_cycle_end = EXCLUDED.credit_cycle_end,
         cancel_at_period_end = EXCLUDED.cancel_at_period_end, auto_reload_threshold = EXCLUDED.auto_reload_threshold,
         source_event_seq = GREATEST(billing_entitlements.source_event_seq, EXCLUDED.source_event_seq),
         fetched_at = now(), updated_at = now()
       WHERE $13::bigint IS NULL OR billing_entitlements.source_event_seq <= $13::bigint`,
      [value.userId, value.planCode, value.planName, JSON.stringify(value.limits), value.status, value.billingInterval,
        value.periodStart, value.periodEnd, value.creditCycleStart, value.creditCycleEnd, value.cancelAtPeriodEnd,
        value.autoReloadThreshold ?? null, seq],
    );
    this.cache.delete(value.userId);
    return (result.rowCount ?? 0) > 0;
  }

  /** The user's plan, refreshed from the backend when missing, stale, or past its credit cycle. */
  async entitlements(userId: string): Promise<StoredEntitlements> {
    const now = this.now();
    const cached = this.cache.get(userId);
    if (cached && now.getTime() - cached.at < 60_000 && new Date(cached.value.creditCycleEnd).getTime() > now.getTime()) return cached.value;

    const found = await this.pool.query("SELECT * FROM billing_entitlements WHERE user_id = $1", [userId]);
    let stored = found.rows[0] ? rowToEntitlements(found.rows[0]) : undefined;
    const stale = !stored
      || now.getTime() - new Date(stored.fetchedAt).getTime() > ENTITLEMENTS_TTL_MS
      || new Date(stored.creditCycleEnd).getTime() <= now.getTime();
    if (stale && this.backend) {
      try {
        await this.upsertEntitlements(this.pool, await this.backend.getEntitlements(userId), null);
        const fresh = await this.pool.query("SELECT * FROM billing_entitlements WHERE user_id = $1", [userId]);
        stored = rowToEntitlements(fresh.rows[0]);
      } catch (error) {
        if (!stored) throw new BillingPolicyError("Npati billing is unavailable right now. Try again shortly or use your own model.", 503, "BILLING_UNAVAILABLE");
        // Creator Program: a Creator Trial is free access with an end. Past that end it is never served from the
        // cache, even while the backend cannot be reached (paid plans keep the cached plan as before).
        if (isExpiredCreatorPlan(stored, now)) throw new BillingPolicyError("Your Creator Trial has ended. Npati billing is unavailable right now; try again shortly.", 503, "BILLING_UNAVAILABLE");
      }
    }
    if (stored && isExpiredCreatorPlan(stored, now) && !this.backend) {
      throw new BillingPolicyError("Your Creator Trial has ended.", 403, "CREATOR_TRIAL_ENDED");
    }
    if (!stored) throw new BillingPolicyError("Npati billing is not configured.", 503, "BILLING_UNAVAILABLE");
    await this.ensureCycleGrant(stored);
    this.cache.set(userId, { value: stored, at: now.getTime() });
    return stored;
  }

  async resourceLimit(userId: string, resource: PlanResource): Promise<number | null> {
    if (!this.backend) return planResourceLimit((await this.entitlements(userId)).limits, resource);
    // A resource creation must use the current admin settings even while metering uses cached entitlements.
    try {
      const { limits } = await this.backend.getEntitlements(userId);
      return planResourceLimit(limits, resource);
    } catch {
      throw new BillingPolicyError("Npati billing is unavailable right now. Try again shortly.", 503, "BILLING_UNAVAILABLE");
    }
  }

  /** Plan credits of the current cycle, granted once (the key makes the lazy path and the event path agree). */
  private async ensureCycleGrant(value: BackendEntitlements, client?: PoolClient) {
    if (value.status !== "active") return; // past_due: the plan stays, new plan credits wait for the payment
    const cycleEnd = new Date(value.creditCycleEnd);
    if (cycleEnd.getTime() <= this.now().getTime()) return;
    await this.ledger.grant({
      userId: value.userId,
      wallet: "plan",
      amount: Math.max(0, Math.floor(value.limits.monthly_credits ?? 0)),
      expiresAt: cycleEnd,
      sourceKey: planGrantKey(value),
      reason: "plan_cycle",
    }, client);
  }

  // ------------------------------------------------------------ backend events

  /** Applies one backend event exactly once. Returns false when it was processed before. */
  async processEvent(event: BackendBillingEvent): Promise<boolean> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const fresh = await client.query(
        "INSERT INTO billing_processed_events (event_id, seq, type) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING RETURNING event_id",
        [event.id, event.seq, event.type],
      );
      if (!fresh.rowCount) { await client.query("ROLLBACK"); return false; }

      if (event.type === "subscription_changed") {
        const value = { ...(event.payload as unknown as BackendEntitlements), userId: event.userId };
        const applied = await this.upsertEntitlements(client, value, event.seq);
        if (applied && value.resetPlanCredits) {
          await this.ledger.burnPlanCredits(event.userId, client, planGrantKey(value));
          await this.ensureCycleGrant(value, client);
        }
      } else if (event.type === "credits_granted") {
        const payload = event.payload as { wallet: Wallet; credits: number; expiresAt?: string | null; sourceTransactionId?: string; reason?: string };
        if (!["bonus", "purchased"].includes(payload.wallet)) throw new Error(`Unexpected wallet ${payload.wallet}`);
        await this.ledger.grant({
          userId: event.userId,
          wallet: payload.wallet,
          amount: payload.credits,
          expiresAt: payload.expiresAt ? new Date(payload.expiresAt) : null,
          sourceKey: payload.sourceTransactionId ? `txn:${payload.sourceTransactionId}:${payload.wallet}` : `event:${event.id}`,
          reason: payload.reason,
        }, client);
      } else if (event.type === "credits_revoked") {
        const payload = event.payload as { wallet: Wallet; sourceTransactionId: string };
        await this.ledger.revoke(event.userId, `txn:${payload.sourceTransactionId}:${payload.wallet}`, client);
      }
      await client.query("COMMIT");
      this.cache.delete(event.userId);
      return true;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  /** Catch-up: pulls events after the stored cursor, in order (pushed events are skipped as already processed). */
  async catchUpEvents(maxPages = 10): Promise<number> {
    if (!this.backend) return 0;
    let processed = 0;
    for (let page = 0; page < maxPages; page++) {
      const cursor = await this.pool.query<{ last_seq: string }>("SELECT last_seq FROM billing_event_cursor WHERE id = 1");
      const after = Number(cursor.rows[0]?.last_seq ?? 0);
      const events = await this.backend.listEvents(after, 200);
      if (!events.length) break;
      for (const event of events) {
        if (await this.processEvent(event)) processed++;
        await this.pool.query("UPDATE billing_event_cursor SET last_seq = GREATEST(last_seq, $1), updated_at = now() WHERE id = 1", [event.seq]);
      }
      if (events.length < 200) break;
    }
    return processed;
  }

  // ------------------------------------------------------------ metering of platform-model calls

  private creditRefusal(ent: StoredEntitlements, { required, available, held }: InsufficientCreditsError): CreditsExhaustedError {
    const paid = ent.planCode !== "free";
    const actions: CreditsExhaustedError["details"]["actions"] = [];
    if (paid && ent.limits.can_buy_credits) actions.push("buy_credits");
    if (paid && ent.limits.can_auto_reload) actions.push("auto_reload");
    actions.push("upgrade", "use_own_model");
    return new CreditsExhaustedError({
      planCode: ent.planCode, required, available, held,
      canBuyCredits: paid && ent.limits.can_buy_credits,
      canAutoReload: paid && ent.limits.can_auto_reload,
      creditCycleEnd: ent.creditCycleEnd,
      actions,
    });
  }

  private async requestUsage(db: Pool | PoolClient, userId: string, now: Date) {
    const dayStart = new Date(now);
    dayStart.setUTCHours(0, 0, 0, 0);
    const dayEnd = new Date(dayStart.getTime() + 86_400_000);
    const minuteStart = new Date(now.getTime() - 60_000);
    const { rows: [row] } = await db.query<{ minute: string; day: string; firstRecent: Date | null }>(`SELECT
      count(*) FILTER (WHERE created_at > $2) AS minute,
      count(*) FILTER (WHERE created_at >= $3) AS day,
      min(created_at) FILTER (WHERE created_at > $2) AS "firstRecent"
      FROM billing_plan_requests WHERE user_id = $1 AND created_at >= LEAST($2, $3)`,
      [userId, minuteStart, dayStart]);
    return { minute: Number(row?.minute ?? 0), day: Number(row?.day ?? 0), firstRecent: row?.firstRecent, dayEnd };
  }

  /** The reservation transaction already holds the ledger lock for this account. */
  private async admitRequest(db: PoolClient, userId: string, requestId: string, limits: PlanLimits, now: Date) {
    const existing = await db.query("SELECT 1 FROM billing_plan_requests WHERE id = $1 AND user_id = $2", [requestId, userId]);
    if (existing.rowCount) return;
    const rate = await this.requestUsage(db, userId, now);
    if (rate.day >= limits.requests_per_day) {
      const retryAfter = Math.max(1, Math.ceil((rate.dayEnd.getTime() - now.getTime()) / 1000));
      throw new BillingPolicyError("You have used all your daily AI requests. Your credit balance is separate from this limit.", 429, "PLAN_DAILY_LIMIT", retryAfter);
    }
    if (rate.minute >= limits.requests_per_minute) {
      const retryAfter = rate.firstRecent ? Math.max(1, Math.ceil((rate.firstRecent.getTime() + 60_000 - now.getTime()) / 1000)) : 60;
      throw new BillingPolicyError("Too many requests this minute for your plan. Try again shortly.", 429, "PLAN_RATE_LIMITED", retryAfter);
    }
    await db.query("INSERT INTO billing_plan_requests (id, user_id, created_at) VALUES ($1, $2, $3)", [requestId, userId, now]);
  }

  /** Before a platform-model call: checks the plan allows the model and holds the estimated credits. */
  async reserveCall(input: {
    userId: string;
    requestId: string;
    planRequestId?: string;
    price: ModelCreditPrice;
    promptTokens: number;
    maxOutputTokens: number;
    allowSmallerResponse?: boolean;
    /** True for a step of a task that is already running: it may finish within the overdraft. */
    continuingTask?: boolean;
  }) {
    const ent = await this.entitlements(input.userId);
    if (!tierAllowed(ent.limits.allowed_model_tiers, input.price.tier)) {
      throw new BillingPolicyError("This model is not included in your plan.", 403, "MODEL_NOT_IN_PLAN");
    }
    if (input.promptTokens > ent.limits.max_context_tokens) {
      throw new BillingPolicyError("This request is longer than your plan allows.", 403, "CONTEXT_TOO_LONG_FOR_PLAN");
    }
    const estimate = (tokens: number) => estimateCredits(input.price, input.promptTokens, tokens);
    const amount = estimate(input.maxOutputTokens);
    const minTokens = Math.min(256, input.maxOutputTokens);
    const overdraft = input.continuingTask ? Math.floor(ent.limits.monthly_credits * OVERDRAFT_SHARE) : 0;
    try {
      const now = this.now();
      const reservation = await this.ledger.reserve({
        userId: input.userId, requestId: input.requestId, amount, ttlMs: RESERVATION_TTL_MS, overdraft,
        minimumAmount: input.allowSmallerResponse ? estimate(minTokens) : amount,
      }, now, (db) => this.admitRequest(db, input.userId, input.planRequestId ?? input.requestId, ent.limits, now));
      let low = reservation.amount >= amount ? input.maxOutputTokens : minTokens;
      let high = input.maxOutputTokens;
      while (low < high) {
        const middle = Math.ceil((low + high) / 2);
        if (estimate(middle) <= reservation.amount) low = middle;
        else high = middle - 1;
      }
      return { ...reservation, maxOutputTokens: low };
    } catch (error) {
      if (error instanceof InsufficientCreditsError) {
        void this.maybeAutoReload(ent, error.available);
        throw this.creditRefusal(ent, error);
      }
      throw error;
    }
  }

  /** After the call: charges what the provider actually reported. */
  async settleCall(input: {
    userId: string;
    requestId: string;
    price: ModelCreditPrice;
    usage: TokenUsage;
    provider: string;
    model: string;
    modelPoolId?: string | null;
    feature: string;
  }) {
    const credits = creditsForUsage(input.price, input.usage);
    const result = await this.ledger.settle({
      requestId: input.requestId, userId: input.userId, credits,
      provider: input.provider, model: input.model, modelPoolId: input.modelPoolId,
      inputTokens: input.usage.inputTokens, cachedInputTokens: input.usage.cachedInputTokens, outputTokens: input.usage.outputTokens,
      costUsdMicros: peakCostUsdMicros(input.price, input.usage), feature: input.feature,
    }, this.now());
    const ent = await this.entitlements(input.userId).catch(() => undefined);
    if (ent) {
      const balance = await this.ledger.balance(input.userId, this.now());
      void this.maybeAutoReload(ent, balance.available);
    }
    return { credits, ...result };
  }

  releaseCall(requestId: string) {
    return this.ledger.release(requestId);
  }

  private async maybeAutoReload(ent: StoredEntitlements, available: number) {
    if (!this.backend || ent.autoReloadThreshold == null || available >= ent.autoReloadThreshold) return;
    await this.backend.triggerAutoReload(ent.userId, available).catch(() => undefined);
  }

  // ------------------------------------------------------------ Npati Code runs on NPATI's servers

  /**
   * How many Npati Code runs the account has left in its credit month. Runs use NPATI's sandboxes even with the
   * account's own model, so every plan has a ceiling. When the backend cannot be reached the Free ceiling applies.
   */
  private async codeRunWindow(userId: string, now: Date) {
    let planCode = "free";
    let limit = codeRunsLimit(undefined, "free");
    let start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    let end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
    try {
      const ent = await this.entitlements(userId);
      planCode = ent.planCode;
      limit = codeRunsLimit(ent.limits, ent.planCode);
      start = new Date(ent.creditCycleStart);
      end = new Date(ent.creditCycleEnd);
    } catch { /* billing unreachable: keep the Free ceiling */ }
    return { planCode, limit, start, end };
  }

  private async countCodeRuns(db: Pool | PoolClient, userId: string, start: Date, end: Date) {
    const result = await db.query<{ n: string }>(
      "SELECT count(*) AS n FROM code_run_usage WHERE user_id = $1 AND started_at >= $2 AND started_at < $3",
      [userId, start, end],
    );
    return Number(result.rows[0]?.n ?? 0);
  }

  async codeRunAllowance(userId: string) {
    const { planCode, limit, start, end } = await this.codeRunWindow(userId, this.now());
    const used = await this.countCodeRuns(this.pool, userId, start, end);
    return { planCode, limit, used, resetsAt: end.toISOString() };
  }

  async assertCodeRunAllowed(userId: string) {
    this.assertCodeRunAllowance(await this.codeRunAllowance(userId));
  }

  private assertCodeRunAllowance(allowance: { used: number; limit: number; resetsAt: string }) {
    if (allowance.used >= allowance.limit) {
      const retryAfter = Math.max(60, Math.round((new Date(allowance.resetsAt).getTime() - this.now().getTime()) / 1000));
      throw new BillingPolicyError(
        `You have used all ${allowance.limit} Npati Code runs of your plan this month. Upgrade your plan or wait until ${allowance.resetsAt.slice(0, 10)}.`,
        429, "CODE_RUN_PLAN_LIMIT", retryAfter,
      );
    }
  }

  async claimCodeRun(input: { userId: string; companyId?: string; sessionId?: string }) {
    const startedAt = this.now();
    const { start, end, limit } = await this.codeRunWindow(input.userId, startedAt);
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
      // Hold the same account lock across the count and insert, including between Agent processes.
      await client.query("SELECT pg_advisory_xact_lock(hashtext('npati_code_runs'), hashtext($1))", [input.userId]);
      const used = await this.countCodeRuns(client, input.userId, start, end);
      this.assertCodeRunAllowance({ used, limit, resetsAt: end.toISOString() });
      await client.query(
        "INSERT INTO code_run_usage (user_id, company_id, session_id, started_at) VALUES ($1, $2, $3, $4)",
        [input.userId, input.companyId ?? null, input.sessionId ?? null, startedAt],
      );
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  async discardUnstartedCodeRun(userId: string, sessionId: string) {
    await this.pool.query("DELETE FROM code_run_usage WHERE user_id=$1 AND session_id=$2", [userId, sessionId]);
  }

  // ------------------------------------------------------------ UI

  async summary(userId: string) {
    const ent = await this.entitlements(userId);
    const balance: CreditBalance = await this.ledger.balance(userId, this.now());
    const used = await this.ledger.usageSummary(userId, new Date(ent.creditCycleStart), new Date(ent.creditCycleEnd));
    const rate = await this.requestUsage(this.pool, userId, this.now());
    const monthly = ent.limits.monthly_credits;
    const averagePerCall = used.calls ? used.credits / used.calls : null;
    return {
      plan: {
        code: ent.planCode, name: ent.planName, status: ent.status, billingInterval: ent.billingInterval,
        periodEnd: ent.periodEnd, cancelAtPeriodEnd: ent.cancelAtPeriodEnd, limits: ent.limits,
      },
      cycle: { start: ent.creditCycleStart, end: ent.creditCycleEnd },
      balance,
      usage: {
        ...used,
        /** Share of the plan's monthly credits used in this cycle (purchased credits are shown separately). */
        planPercentUsed: monthly > 0 ? Math.floor((Math.max(0, monthly - balance.plan) * 100) / monthly) : 0,
        /** "≈ N more requests like your average one" (docs, section 12.6). */
        approxCallsLeft: averagePerCall && balance.available > 0 ? Math.floor(balance.available / averagePerCall) : null,
      },
      warnings: {
        at80: monthly > 0 && balance.plan <= monthly * 0.2,
        exhausted: balance.total <= balance.debt,
      },
      /** Npati Code runs on NPATI's servers this credit month (counted for own models too). */
      codeRuns: await this.codeRunAllowance(userId),
      dailyRequests: { limit: ent.limits.requests_per_day, used: rate.day, resetsAt: rate.dayEnd.toISOString() },
    };
  }

  history(userId: string, limit?: number, before?: Date) {
    return this.ledger.history(userId, limit, before);
  }

  /** The backend client for proxied purchases (undefined when billing talks to no backend). */
  get backendClient(): BillingBackendClient | undefined {
    return this.backend;
  }

  /** Drops cached entitlements after a purchase or plan change, so the next read asks the backend. */
  async forget(userId: string) {
    this.cache.delete(userId);
    await this.pool.query("UPDATE billing_entitlements SET fetched_at = to_timestamp(0) WHERE user_id = $1", [userId]);
  }
}
