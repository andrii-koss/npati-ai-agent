import type { PoolClient } from "pg";

/**
 * NPATI Auto models are added from an administrator's own library (Settings → AI → My Models → "Automatic"): the
 * platform then uses that administrator's provider connection. `account_owned` marks such rows, so removing a model
 * from Automatic never deletes the administrator's own provider connection.
 */
export async function runMigration104(client: PoolClient) {
  await client.query(`ALTER TABLE platform_connections ADD COLUMN IF NOT EXISTS account_owned BOOLEAN NOT NULL DEFAULT false`);
}
