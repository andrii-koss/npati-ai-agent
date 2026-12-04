import type { PoolClient } from "pg";

/** One admitted request can make several separately metered model calls. */
export async function runMigration106(client: PoolClient) {
  await client.query(`CREATE TABLE IF NOT EXISTS billing_plan_requests (
    id text PRIMARY KEY,
    user_id text NOT NULL,
    created_at timestamptz NOT NULL
  )`);
  await client.query("CREATE INDEX IF NOT EXISTS billing_plan_requests_user_time_idx ON billing_plan_requests (user_id, created_at DESC)");
}
