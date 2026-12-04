import type { Pool, PoolClient } from "pg";

/**
 * Credit balances of NPATI Agent users (docs/billing-plans-credits-platform-models.md, section 6).
 *
 * Guarantees:
 * - concurrent calls of one user cannot spend past zero: every reserve/settle of a user runs under a
 *   transaction-level advisory lock on that user;
 * - a repeated grant, settle or event does nothing the second time (unique source_key / request_id);
 * - credits that are consumed after the balance ran out (a running step is finished) become a debt that the
 *   next grant pays first; reserve() only allows that up to the overdraft the caller passes.
 *
 * Spending order: plan → bonus → purchased; inside a wallet the soonest-expiring portion first.
 * Postgres only: without a database the Agent refuses platform-model calls instead of giving them away.
 */

export type Wallet = "plan" | "bonus" | "purchased";
const WALLET_ORDER: Record<Wallet, number> = { plan: 0, bonus: 1, purchased: 2 };

export interface GrantRow {
  id: string;
  wallet: Wallet;
  remaining: number;
  expiresAt: Date | null;
  createdAt: Date;
}

/** Pure: which grants pay for `amount`, in spending order. Returns the part that no grant could cover. */
export function allocateDebit(grants: readonly GrantRow[], amount: number): { takes: Array<{ id: string; take: number }>; shortfall: number } {
  const ordered = [...grants].filter((grant) => grant.remaining > 0).sort((a, b) =>
    WALLET_ORDER[a.wallet] - WALLET_ORDER[b.wallet]
    || (a.expiresAt?.getTime() ?? Number.POSITIVE_INFINITY) - (b.expiresAt?.getTime() ?? Number.POSITIVE_INFINITY)
    || a.createdAt.getTime() - b.createdAt.getTime());
  let left = Math.max(0, Math.floor(amount));
  const takes: Array<{ id: string; take: number }> = [];
  for (const grant of ordered) {
    if (left === 0) break;
    const take = Math.min(grant.remaining, left);
    takes.push({ id: grant.id, take });
    left -= take;
  }
  return { takes, shortfall: left };
}

export interface CreditBalance {
  plan: number;
  bonus: number;
  purchased: number;
  total: number;
  held: number;
  debt: number;
  /** What a new call may reserve: total − held − debt (may be negative while in debt). */
  available: number;
}

export class InsufficientCreditsError extends Error {
  constructor(readonly required: number, readonly available: number, readonly held: number) {
    super(`Not enough credits: ${required} required, ${available} available.`);
  }
}

export interface SettleInput {
  requestId: string;
  userId: string;
  credits: number;
  provider: string;
  model: string;
  modelPoolId?: string | null;
  inputTokens: number;
  cachedInputTokens: number;
  outputTokens: number;
  costUsdMicros: number;
  feature: string;
}

const userLock = (client: PoolClient, userId: string) =>
  client.query("SELECT pg_advisory_xact_lock(hashtext('npati_credits'), hashtext($1))", [userId]);

const num = (value: unknown) => Number(value ?? 0);

export class CreditLedger {
  constructor(private readonly pool: Pool) {}

  private async inTransaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const result = await work(client);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  private async balanceWith(client: Pool | PoolClient, userId: string, now = new Date()): Promise<CreditBalance> {
    const wallets = await client.query<{ wallet: Wallet; total: string }>(
      `SELECT wallet, COALESCE(SUM(remaining), 0) AS total FROM credit_grants
       WHERE user_id = $1 AND remaining > 0 AND (expires_at IS NULL OR expires_at > $2) GROUP BY wallet`,
      [userId, now],
    );
    const held = await client.query<{ total: string }>(
      `SELECT COALESCE(SUM(amount), 0) AS total FROM credit_reservations WHERE user_id = $1 AND status = 'held' AND expires_at > $2`,
      [userId, now],
    );
    const debt = await client.query<{ amount: string }>("SELECT amount FROM credit_debts WHERE user_id = $1", [userId]);
    const by = { plan: 0, bonus: 0, purchased: 0 };
    for (const row of wallets.rows) by[row.wallet] = num(row.total);
    const total = by.plan + by.bonus + by.purchased;
    const heldTotal = num(held.rows[0]?.total);
    const debtTotal = num(debt.rows[0]?.amount);
    return { ...by, total, held: heldTotal, debt: debtTotal, available: total - heldTotal - debtTotal };
  }

  balance(userId: string, now = new Date()): Promise<CreditBalance> {
    return this.balanceWith(this.pool, userId, now);
  }

  /**
   * Adds credits. Idempotent by sourceKey. A new grant first pays an existing debt.
   * Returns false when this sourceKey was granted before.
   */
  async grant(input: { userId: string; wallet: Wallet; amount: number; expiresAt: Date | null; sourceKey: string; reason?: string }, client?: PoolClient): Promise<boolean> {
    const run = async (db: PoolClient) => {
      await userLock(db, input.userId);
      const amount = Math.max(0, Math.floor(input.amount));
      const inserted = await db.query<{ id: string }>(
        `INSERT INTO credit_grants (user_id, wallet, amount, remaining, expires_at, source_key, reason)
         VALUES ($1, $2, $3, $3, $4, $5, $6) ON CONFLICT (source_key) DO NOTHING RETURNING id`,
        [input.userId, input.wallet, amount, input.expiresAt, input.sourceKey, input.reason ?? null],
      );
      const grantId = inserted.rows[0]?.id;
      if (!grantId) return false;
      const debt = await db.query<{ amount: string }>("SELECT amount FROM credit_debts WHERE user_id = $1 FOR UPDATE", [input.userId]);
      const owed = num(debt.rows[0]?.amount);
      if (owed > 0 && amount > 0) {
        const paid = Math.min(owed, amount);
        await db.query("UPDATE credit_grants SET remaining = remaining - $2 WHERE id = $1", [grantId, paid]);
        await db.query("UPDATE credit_debts SET amount = amount - $2, updated_at = now() WHERE user_id = $1", [input.userId, paid]);
      }
      return true;
    };
    return client ? run(client) : this.inTransaction(run);
  }

  /**
   * Burns the unused plan credits (a new plan or a new cycle replaces them), except the grant of the cycle that
   * replaces them: it may already exist when the Agent fetched the new plan before the event arrived.
   */
  async burnPlanCredits(userId: string, client?: PoolClient, keepSourceKey?: string): Promise<void> {
    const run = async (db: PoolClient) => {
      await userLock(db, userId);
      await db.query(
        "UPDATE credit_grants SET remaining = 0 WHERE user_id = $1 AND wallet = 'plan' AND remaining > 0 AND source_key IS DISTINCT FROM $2",
        [userId, keepSourceKey ?? null],
      );
    };
    if (client) await run(client); else await this.inTransaction(run);
  }

  /** Takes back what is left of a grant (refund of a purchase). */
  async revoke(userId: string, sourceKey: string, client?: PoolClient): Promise<void> {
    const run = async (db: PoolClient) => {
      await userLock(db, userId);
      await db.query("UPDATE credit_grants SET remaining = 0 WHERE user_id = $1 AND source_key = $2", [userId, sourceKey]);
    };
    if (client) await run(client); else await this.inTransaction(run);
  }

  /**
   * Holds credits for a call. Idempotent by requestId. `overdraft` lets a running task finish its step past zero
   * (docs, section 12.6): the call is allowed while available + overdraft covers it.
   */
  async reserve(input: { userId: string; requestId: string; amount: number; ttlMs: number; overdraft?: number; minimumAmount?: number }, now = new Date(), admit?: (db: PoolClient) => Promise<void>): Promise<{ reservationId: string; amount: number; balance: CreditBalance }> {
    return this.inTransaction(async (db) => {
      await userLock(db, input.userId);
      const existing = await db.query<{ id: string; amount: string }>("SELECT id, amount FROM credit_reservations WHERE request_id = $1", [input.requestId]);
      if (existing.rows[0]) return { reservationId: existing.rows[0].id, amount: num(existing.rows[0].amount), balance: await this.balanceWith(db, input.userId, now) };
      const balance = await this.balanceWith(db, input.userId, now);
      const requested = Math.max(0, Math.ceil(input.amount));
      const spendable = balance.available + Math.max(0, Math.floor(input.overdraft ?? 0));
      const minimum = input.minimumAmount ?? requested;
      if (spendable < minimum) {
        throw new InsufficientCreditsError(minimum, balance.available, balance.held);
      }
      const amount = Math.min(requested, spendable);
      await admit?.(db);
      const created = await db.query<{ id: string }>(
        `INSERT INTO credit_reservations (user_id, request_id, amount, status, expires_at) VALUES ($1, $2, $3, 'held', $4) RETURNING id`,
        [input.userId, input.requestId, amount, new Date(now.getTime() + input.ttlMs)],
      );
      return { reservationId: created.rows[0]!.id, amount, balance: { ...balance, held: balance.held + amount, available: balance.available - amount } };
    });
  }

  /** Charges the actual credits of a finished call. Idempotent by requestId. */
  async settle(input: SettleInput, now = new Date()): Promise<{ charged: number; shortfall: number; alreadySettled: boolean }> {
    return this.inTransaction(async (db) => {
      await userLock(db, input.userId);
      const usage = await db.query<{ id: string }>(
        `INSERT INTO usage_ledger (user_id, request_id, provider, model, model_pool_id, input_tokens, cached_input_tokens, output_tokens, credits, cost_usd_micros, feature)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) ON CONFLICT (request_id) DO NOTHING RETURNING id`,
        [input.userId, input.requestId, input.provider, input.model, input.modelPoolId ?? null,
          Math.max(0, Math.floor(input.inputTokens)), Math.max(0, Math.floor(input.cachedInputTokens)), Math.max(0, Math.floor(input.outputTokens)),
          Math.max(0, Math.ceil(input.credits)), Math.max(0, Math.round(input.costUsdMicros)), input.feature],
      );
      if (!usage.rows[0]) return { charged: 0, shortfall: 0, alreadySettled: true };

      const grants = await db.query<{ id: string; wallet: Wallet; remaining: string; expires_at: Date | null; created_at: Date }>(
        `SELECT id, wallet, remaining, expires_at, created_at FROM credit_grants
         WHERE user_id = $1 AND remaining > 0 AND (expires_at IS NULL OR expires_at > $2) FOR UPDATE`,
        [input.userId, now],
      );
      const { takes, shortfall } = allocateDebit(grants.rows.map((row) => ({
        id: row.id, wallet: row.wallet, remaining: num(row.remaining), expiresAt: row.expires_at, createdAt: row.created_at,
      })), input.credits);
      for (const { id, take } of takes) {
        await db.query("UPDATE credit_grants SET remaining = remaining - $2 WHERE id = $1", [id, take]);
      }
      if (shortfall > 0) {
        await db.query(
          `INSERT INTO credit_debts (user_id, amount) VALUES ($1, $2)
           ON CONFLICT (user_id) DO UPDATE SET amount = credit_debts.amount + EXCLUDED.amount, updated_at = now()`,
          [input.userId, shortfall],
        );
      }
      await db.query("UPDATE credit_reservations SET status = 'settled' WHERE request_id = $1 AND status = 'held'", [input.requestId]);
      return { charged: Math.max(0, Math.ceil(input.credits)) - shortfall, shortfall, alreadySettled: false };
    });
  }

  /** The call failed before the provider charged anything: give the hold back. */
  async release(requestId: string): Promise<void> {
    await this.pool.query("UPDATE credit_reservations SET status = 'released' WHERE request_id = $1 AND status = 'held'", [requestId]);
  }

  async releaseExpired(now = new Date()): Promise<number> {
    const result = await this.pool.query("UPDATE credit_reservations SET status = 'released' WHERE status = 'held' AND expires_at <= $1", [now]);
    return result.rowCount ?? 0;
  }

  async usageSummary(userId: string, from: Date, to: Date) {
    const totals = await this.pool.query<{ credits: string; calls: string; cost: string }>(
      `SELECT COALESCE(SUM(credits), 0) AS credits, COUNT(*) AS calls, COALESCE(SUM(cost_usd_micros), 0) AS cost
       FROM usage_ledger WHERE user_id = $1 AND created_at >= $2 AND created_at < $3`,
      [userId, from, to],
    );
    const byFeature = await this.pool.query<{ feature: string; credits: string; calls: string }>(
      `SELECT feature, SUM(credits) AS credits, COUNT(*) AS calls FROM usage_ledger
       WHERE user_id = $1 AND created_at >= $2 AND created_at < $3 GROUP BY feature ORDER BY 2 DESC`,
      [userId, from, to],
    );
    const byModel = await this.pool.query<{ model: string; credits: string; calls: string }>(
      `SELECT model, SUM(credits) AS credits, COUNT(*) AS calls FROM usage_ledger
       WHERE user_id = $1 AND created_at >= $2 AND created_at < $3 GROUP BY model ORDER BY 2 DESC`,
      [userId, from, to],
    );
    return {
      credits: num(totals.rows[0]?.credits),
      calls: num(totals.rows[0]?.calls),
      byFeature: byFeature.rows.map((row) => ({ feature: row.feature, credits: num(row.credits), calls: num(row.calls) })),
      byModel: byModel.rows.map((row) => ({ model: row.model, credits: num(row.credits), calls: num(row.calls) })),
    };
  }

  /** For the backend's refund check: credits used in a period and what is left of one grant. */
  async refundCheck(userId: string, from: Date, to: Date, grantSourceKey: string) {
    const used = await this.pool.query<{ credits: string }>(
      "SELECT COALESCE(SUM(credits), 0) AS credits FROM usage_ledger WHERE user_id = $1 AND created_at >= $2 AND created_at < $3",
      [userId, from, to],
    );
    const grant = await this.pool.query<{ amount: string; remaining: string }>(
      "SELECT amount, remaining FROM credit_grants WHERE user_id = $1 AND source_key = $2",
      [userId, grantSourceKey],
    );
    return {
      creditsUsed: num(used.rows[0]?.credits),
      grantAmount: grant.rows[0] ? num(grant.rows[0].amount) : null,
      grantRemaining: grant.rows[0] ? num(grant.rows[0].remaining) : null,
    };
  }

  async history(userId: string, limit = 50, before?: Date) {
    const result = await this.pool.query<{ request_id: string; model: string; feature: string; credits: string; input_tokens: number; cached_input_tokens: number; output_tokens: number; created_at: Date }>(
      `SELECT request_id, model, feature, credits, input_tokens, cached_input_tokens, output_tokens, created_at FROM usage_ledger
       WHERE user_id = $1 AND ($2::timestamptz IS NULL OR created_at < $2) ORDER BY created_at DESC LIMIT $3`,
      [userId, before ?? null, Math.min(Math.max(limit, 1), 200)],
    );
    return result.rows.map((row) => ({
      requestId: row.request_id, model: row.model, feature: row.feature, credits: num(row.credits),
      inputTokens: row.input_tokens, cachedInputTokens: row.cached_input_tokens, outputTokens: row.output_tokens,
      createdAt: row.created_at.toISOString(),
    }));
  }
}
