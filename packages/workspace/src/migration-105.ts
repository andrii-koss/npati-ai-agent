import type { PoolClient } from "pg";

/**
 * Npati Code runs on NPATI's servers, counted per account against the plan's `code_runs_per_month`
 * (docs/billing-plans-credits-platform-models.md). Runs with the account's own model still use NPATI's sandboxes,
 * so they are limited too; a future desktop app that runs on the user's computer does not pass through here.
 */
export async function runMigration105(client: PoolClient) {
  await client.query(`CREATE TABLE IF NOT EXISTS code_run_usage (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL,
    company_id TEXT,
    session_id TEXT,
    started_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`);
  await client.query(`CREATE INDEX IF NOT EXISTS code_run_usage_user_time_idx ON code_run_usage (user_id, started_at DESC)`);
}
