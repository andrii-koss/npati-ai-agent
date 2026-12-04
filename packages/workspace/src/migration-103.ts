import type { PoolClient } from "pg";

/**
 * NPATI platform model pool (docs/billing-plans-credits-platform-models.md, section 7): models the installation's
 * administrators connect and offer to every account in AI mode "NPATI Auto", paid with plan credits.
 * - platform_connections: one OmniRoute connection per provider, owned by the platform (the key is never stored here);
 * - platform_models: what Auto may use, in which order, at which credit price, for which plan tiers, within which budget;
 * - platform_settings: the platform's scoped OmniRoute key (encrypted), the global budget and the kill switch;
 * - platform_audit: who changed what.
 * The two DeepSeek rows from section 12 are seeded switched off; an administrator turns them on after connecting DeepSeek.
 */
export async function runMigration103(client: PoolClient) {
  await client.query(`CREATE TABLE IF NOT EXISTS platform_connections (
    provider_id TEXT PRIMARY KEY,
    connection_id TEXT NOT NULL,
    key_mask TEXT NOT NULL,
    created_by TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`);
  await client.query(`CREATE TABLE IF NOT EXISTS platform_models (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    provider_id TEXT NOT NULL,
    model TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL,
    tier TEXT NOT NULL CHECK (tier IN ('basic', 'standard', 'premium')),
    price_input_per_m INTEGER NOT NULL CHECK (price_input_per_m >= 0),
    price_cached_per_m INTEGER NOT NULL CHECK (price_cached_per_m >= 0),
    price_output_per_m INTEGER NOT NULL CHECK (price_output_per_m >= 0),
    multiplier NUMERIC(6, 3) NOT NULL DEFAULT 1 CHECK (multiplier > 0),
    priority INTEGER NOT NULL DEFAULT 100,
    weight INTEGER NOT NULL DEFAULT 1 CHECK (weight > 0),
    capabilities TEXT[] NOT NULL DEFAULT ARRAY['chat', 'tools']::text[],
    monthly_budget_usd NUMERIC(12, 2),
    enabled BOOLEAN NOT NULL DEFAULT false,
    updated_by TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`);
  await client.query(`CREATE TABLE IF NOT EXISTS platform_settings (
    id SMALLINT PRIMARY KEY CHECK (id = 1),
    global_monthly_budget_usd NUMERIC(12, 2),
    kill_switch BOOLEAN NOT NULL DEFAULT false,
    scoped_key_id TEXT,
    scoped_key_encrypted TEXT,
    updated_by TEXT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`);
  await client.query(`INSERT INTO platform_settings (id) VALUES (1) ON CONFLICT DO NOTHING`);
  await client.query(`CREATE TABLE IF NOT EXISTS platform_audit (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor TEXT NOT NULL,
    action TEXT NOT NULL,
    details JSONB NOT NULL DEFAULT '{}'::jsonb,
    at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`);
  await client.query(`CREATE INDEX IF NOT EXISTS platform_audit_at_idx ON platform_audit (at DESC)`);
  await client.query(`INSERT INTO platform_models (provider_id, model, display_name, tier, price_input_per_m, price_cached_per_m, price_output_per_m, priority, capabilities, enabled)
    VALUES
      ('deepseek', 'deepseek/deepseek-flash', 'NPATI Auto · Fast', 'basic', 300, 6, 1200, 10, ARRAY['chat','tools','vision','code']::text[], false),
      ('deepseek', 'deepseek/deepseek-v4-pro', 'NPATI Auto · Smart', 'standard', 1320, 44, 3960, 20, ARRAY['chat','tools','code']::text[], false)
    ON CONFLICT (model) DO NOTHING`);
}
