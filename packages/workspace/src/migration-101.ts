import type { PoolClient } from "pg";

/**
 * Sandbox audit 2026-11-24, stage 2: where each project sandbox runs. With several runner nodes the API must know which
 * node holds a sandbox, and the per-Company limit of parallel sandboxes must hold across nodes and restarts, which an
 * in-memory counter inside one runner could not do.
 *
 * A row is reserved before the node creates the sandbox (`sandbox_id` still empty) and bound to the sandbox id after,
 * so two concurrent creations cannot both pass the limit.
 */
export async function runMigration101(client: PoolClient) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS sandbox_placements (
      id UUID PRIMARY KEY,
      sandbox_id TEXT UNIQUE,
      node_id TEXT NOT NULL,
      driver TEXT NOT NULL,
      workspace_id TEXT NOT NULL,
      user_id TEXT,
      company_id TEXT NOT NULL,
      project_id TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    -- A development database that ran the first version of this migration gets the column too.
    ALTER TABLE sandbox_placements ADD COLUMN IF NOT EXISTS user_id TEXT;
    CREATE INDEX IF NOT EXISTS sandbox_placements_company_idx ON sandbox_placements(company_id);
    CREATE INDEX IF NOT EXISTS sandbox_placements_node_idx ON sandbox_placements(node_id);
  `);
}
