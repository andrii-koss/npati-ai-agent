import type { PoolClient } from "pg";

/**
 * NPATI Agent billing (docs/billing-plans-credits-platform-models.md, section 4.2).
 * The main backend owns money and plans; the Agent owns credit balances and usage.
 * - billing_entitlements: the plan, limits and credit cycle of a user, as the backend last reported them;
 * - credit_grants: wallets (plan / bonus / purchased), one row per portion of credits with its own expiry;
 * - credit_debts: a small allowed overdraft (a running task is finished, then paid from the next grant);
 * - credit_reservations: credits held while a platform-model call runs;
 * - usage_ledger: one immutable row per settled call;
 * - billing_processed_events / billing_event_cursor: idempotent processing and catch-up of backend events.
 * user_id is the NPATI account id (AuthContext.userId), not a workspace.
 */
export async function runMigration102(client: PoolClient) {
  await client.query(`CREATE TABLE IF NOT EXISTS billing_entitlements (
    user_id TEXT PRIMARY KEY,
    plan_code TEXT NOT NULL,
    plan_name TEXT NOT NULL,
    limits JSONB NOT NULL,
    status TEXT NOT NULL,
    billing_interval TEXT,
    period_start TIMESTAMPTZ,
    period_end TIMESTAMPTZ,
    credit_cycle_start TIMESTAMPTZ NOT NULL,
    credit_cycle_end TIMESTAMPTZ NOT NULL,
    cancel_at_period_end BOOLEAN NOT NULL DEFAULT false,
    auto_reload_threshold BIGINT,
    source_event_seq BIGINT NOT NULL DEFAULT 0,
    fetched_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`);
  await client.query(`CREATE TABLE IF NOT EXISTS credit_grants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL,
    wallet TEXT NOT NULL CHECK (wallet IN ('plan', 'bonus', 'purchased')),
    amount BIGINT NOT NULL CHECK (amount >= 0),
    remaining BIGINT NOT NULL CHECK (remaining >= 0),
    expires_at TIMESTAMPTZ,
    source_key TEXT NOT NULL UNIQUE,
    reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`);
  await client.query(`CREATE INDEX IF NOT EXISTS credit_grants_live_idx ON credit_grants (user_id, expires_at) WHERE remaining > 0`);
  await client.query(`CREATE TABLE IF NOT EXISTS credit_debts (
    user_id TEXT PRIMARY KEY,
    amount BIGINT NOT NULL CHECK (amount >= 0),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`);
  await client.query(`CREATE TABLE IF NOT EXISTS credit_reservations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL,
    request_id TEXT NOT NULL UNIQUE,
    amount BIGINT NOT NULL CHECK (amount >= 0),
    status TEXT NOT NULL CHECK (status IN ('held', 'settled', 'released')),
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`);
  await client.query(`CREATE INDEX IF NOT EXISTS credit_reservations_held_idx ON credit_reservations (user_id) WHERE status = 'held'`);
  await client.query(`CREATE INDEX IF NOT EXISTS credit_reservations_expiry_idx ON credit_reservations (expires_at) WHERE status = 'held'`);
  await client.query(`CREATE INDEX IF NOT EXISTS credit_reservations_user_time_idx ON credit_reservations (user_id, created_at DESC)`);
  await client.query(`CREATE TABLE IF NOT EXISTS usage_ledger (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL,
    request_id TEXT NOT NULL UNIQUE,
    provider TEXT NOT NULL,
    model TEXT NOT NULL,
    model_pool_id TEXT,
    input_tokens INTEGER NOT NULL DEFAULT 0,
    cached_input_tokens INTEGER NOT NULL DEFAULT 0,
    output_tokens INTEGER NOT NULL DEFAULT 0,
    credits BIGINT NOT NULL,
    cost_usd_micros BIGINT NOT NULL DEFAULT 0,
    feature TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`);
  await client.query(`CREATE INDEX IF NOT EXISTS usage_ledger_user_time_idx ON usage_ledger (user_id, created_at DESC)`);
  await client.query(`CREATE TABLE IF NOT EXISTS billing_processed_events (
    event_id TEXT PRIMARY KEY,
    seq BIGINT NOT NULL,
    type TEXT NOT NULL,
    processed_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`);
  await client.query(`CREATE TABLE IF NOT EXISTS billing_event_cursor (
    id SMALLINT PRIMARY KEY CHECK (id = 1),
    last_seq BIGINT NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`);
  await client.query(`INSERT INTO billing_event_cursor (id, last_seq) VALUES (1, 0) ON CONFLICT DO NOTHING`);
}
