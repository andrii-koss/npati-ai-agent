import type { Pool } from "pg";
import { CryptoVault } from "@npati/workspace";
import type { OmniRouteMarketplace } from "@npati/omniroute-adapter";
import { DEFAULT_PLATFORM_PRICES, type ModelCreditPrice, type ModelTier } from "./credit-pricing";

/**
 * The NPATI platform model pool (docs/billing-plans-credits-platform-models.md, section 7).
 *
 * Administrators with `platform.models.manage` connect provider keys and choose which models AI mode "NPATI Auto"
 * uses, in which order, at which credit price and within which budget. Provider keys go straight to OmniRoute as
 * platform-owned connections; the Agent keeps only a mask. Inference uses one scoped OmniRoute key that sees only the
 * platform connections; it is encrypted at rest and never leaves the agent-api process (not in responses, not in
 * sandbox environments).
 */

export interface PlatformModel {
  id: string;
  providerId: string;
  model: string;
  displayName: string;
  tier: ModelTier;
  priceInputPerM: number;
  priceCachedPerM: number;
  priceOutputPerM: number;
  multiplier: number;
  priority: number;
  weight: number;
  capabilities: string[];
  monthlyBudgetUsd: number | null;
  enabled: boolean;
  updatedBy: string | null;
  updatedAt: string;
}

export interface PlatformSettings {
  globalMonthlyBudgetUsd: number | null;
  killSwitch: boolean;
  hasScopedKey: boolean;
  updatedBy: string | null;
  updatedAt: string;
}

export interface PlatformConnection { providerId: string; keyMask: string; createdBy: string; createdAt: string }

export class PlatformPoolError extends Error {
  constructor(message: string, readonly status: 400 | 404 | 409 | 503, readonly code: string) { super(message); }
}

const MODEL_COLUMNS = `id, provider_id, model, display_name, tier, price_input_per_m, price_cached_per_m, price_output_per_m,
  multiplier, priority, weight, capabilities, monthly_budget_usd, enabled, updated_by, updated_at`;

function rowToModel(row: Record<string, any>): PlatformModel {
  return {
    id: row.id, providerId: row.provider_id, model: row.model, displayName: row.display_name, tier: row.tier,
    priceInputPerM: row.price_input_per_m, priceCachedPerM: row.price_cached_per_m, priceOutputPerM: row.price_output_per_m,
    multiplier: Number(row.multiplier), priority: row.priority, weight: row.weight, capabilities: row.capabilities ?? [],
    monthlyBudgetUsd: row.monthly_budget_usd === null ? null : Number(row.monthly_budget_usd), enabled: row.enabled,
    updatedBy: row.updated_by, updatedAt: row.updated_at.toISOString(),
  };
}

export function maskKey(key: string): string {
  const trimmed = key.trim();
  return trimmed.length <= 8 ? "••••" : `${trimmed.slice(0, 3)}…${trimmed.slice(-4)}`;
}

/** Pure: Auto's models in order — priority first; equal priority shares load by weight (random per request). */
export function orderCandidates(models: readonly PlatformModel[], random: () => number = Math.random): PlatformModel[] {
  const groups = new Map<number, PlatformModel[]>();
  for (const model of models) groups.set(model.priority, [...(groups.get(model.priority) ?? []), model]);
  return [...groups.keys()].sort((a, b) => a - b).flatMap((priority) => {
    const group = [...groups.get(priority)!];
    const ordered: PlatformModel[] = [];
    while (group.length) {
      const total = group.reduce((sum, model) => sum + model.weight, 0);
      let pick = random() * total;
      const index = group.findIndex((model) => (pick -= model.weight) < 0);
      ordered.push(...group.splice(index < 0 ? group.length - 1 : index, 1));
    }
    return ordered;
  });
}

/** The same canonical DeepSeek Flash id the OmniRoute engine sends (retired V4/V4.1 Flash names → deepseek-flash). */
export function canonicalModelId(model: string): string {
  return /^deepseek\/(?:DeepSeek-V4\.1-Flash|deepseek-v4\.1-flash|deepseek-v4-flash)$/i.test(model) ? "deepseek/deepseek-flash" : model;
}

const KNOWN_PRICES: Record<string, ModelCreditPrice> = DEFAULT_PLATFORM_PRICES as Record<string, ModelCreditPrice>;
/** Unknown models: V4-Pro-level credits and paid plans only, so a model without a known price never loses money. */
const FALLBACK_PRICE: ModelCreditPrice = { inputPerM: 1320, cachedPerM: 44, outputPerM: 3960, multiplier: 1, tier: "standard" };

export function priceOf(model: PlatformModel): ModelCreditPrice {
  return { inputPerM: model.priceInputPerM, cachedPerM: model.priceCachedPerM, outputPerM: model.priceOutputPerM, multiplier: model.multiplier, tier: model.tier };
}

export class PlatformPool {
  private readonly vault = new CryptoVault();
  private keyCache?: { key?: string; at: number };
  private modelsCache?: { models: PlatformModel[]; at: number };
  private spendCache?: { byModel: Map<string, number>; total: number; at: number };

  constructor(private readonly pool: Pool, private readonly marketplace?: OmniRouteMarketplace, private readonly now: () => Date = () => new Date()) {}

  private invalidate() { this.keyCache = undefined; this.modelsCache = undefined; }

  async audit(actor: string, action: string, details: Record<string, unknown>) {
    await this.pool.query("INSERT INTO platform_audit (actor, action, details) VALUES ($1, $2, $3)", [actor, action, JSON.stringify(details)]);
  }

  async auditLog(limit = 100) {
    const result = await this.pool.query("SELECT actor, action, details, at FROM platform_audit ORDER BY at DESC LIMIT $1", [Math.min(Math.max(limit, 1), 500)]);
    return result.rows.map((row) => ({ actor: row.actor, action: row.action, details: row.details, at: row.at.toISOString() }));
  }

  // ------------------------------------------------------------ models

  async listModels(): Promise<PlatformModel[]> {
    if (this.modelsCache && Date.now() - this.modelsCache.at < 30_000) return this.modelsCache.models;
    const result = await this.pool.query(`SELECT ${MODEL_COLUMNS} FROM platform_models ORDER BY priority, model`);
    const models = result.rows.map(rowToModel);
    this.modelsCache = { models, at: Date.now() };
    return models;
  }

  async findModel(model: string): Promise<PlatformModel | undefined> {
    return (await this.listModels()).find((entry) => entry.model === model);
  }

  async saveModel(input: Omit<PlatformModel, "id" | "updatedBy" | "updatedAt"> & { id?: string }, actor: string): Promise<PlatformModel> {
    const before = input.id ? (await this.listModels()).find((model) => model.id === input.id) : undefined;
    const values = [input.providerId, input.model, input.displayName, input.tier, input.priceInputPerM, input.priceCachedPerM,
      input.priceOutputPerM, input.multiplier, input.priority, input.weight, input.capabilities, input.monthlyBudgetUsd, input.enabled, actor];
    const result = input.id
      ? await this.pool.query(`UPDATE platform_models SET provider_id=$1, model=$2, display_name=$3, tier=$4, price_input_per_m=$5,
          price_cached_per_m=$6, price_output_per_m=$7, multiplier=$8, priority=$9, weight=$10, capabilities=$11, monthly_budget_usd=$12,
          enabled=$13, updated_by=$14, updated_at=now() WHERE id=$15 RETURNING ${MODEL_COLUMNS}`, [...values, input.id])
      : await this.pool.query(`INSERT INTO platform_models (provider_id, model, display_name, tier, price_input_per_m, price_cached_per_m,
          price_output_per_m, multiplier, priority, weight, capabilities, monthly_budget_usd, enabled, updated_by)
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING ${MODEL_COLUMNS}`, values);
    if (!result.rows[0]) throw new PlatformPoolError("Model not found.", 404, "MODEL_NOT_FOUND");
    this.invalidate();
    const saved = rowToModel(result.rows[0]);
    await this.audit(actor, input.id ? "model.updated" : "model.created", { model: saved.model, before: before ?? null, after: saved });
    return saved;
  }

  async deleteModel(id: string, actor: string) {
    const result = await this.pool.query("DELETE FROM platform_models WHERE id = $1 RETURNING model", [id]);
    if (!result.rowCount) throw new PlatformPoolError("Model not found.", 404, "MODEL_NOT_FOUND");
    this.invalidate();
    await this.audit(actor, "model.deleted", { model: result.rows[0].model });
  }

  // ------------------------------------------------------------ settings and budgets

  async settings(): Promise<PlatformSettings> {
    const result = await this.pool.query("SELECT * FROM platform_settings WHERE id = 1");
    const row = result.rows[0] ?? {};
    return {
      globalMonthlyBudgetUsd: row.global_monthly_budget_usd == null ? null : Number(row.global_monthly_budget_usd),
      killSwitch: Boolean(row.kill_switch),
      hasScopedKey: Boolean(row.scoped_key_encrypted),
      updatedBy: row.updated_by ?? null,
      updatedAt: row.updated_at ? row.updated_at.toISOString() : new Date(0).toISOString(),
    };
  }

  async updateSettings(input: { globalMonthlyBudgetUsd: number | null; killSwitch: boolean }, actor: string) {
    const before = await this.settings();
    await this.pool.query("UPDATE platform_settings SET global_monthly_budget_usd=$1, kill_switch=$2, updated_by=$3, updated_at=now() WHERE id=1",
      [input.globalMonthlyBudgetUsd, input.killSwitch, actor]);
    this.invalidate();
    await this.audit(actor, input.killSwitch !== before.killSwitch ? (input.killSwitch ? "kill_switch.on" : "kill_switch.off") : "settings.updated",
      { before: { globalMonthlyBudgetUsd: before.globalMonthlyBudgetUsd, killSwitch: before.killSwitch }, after: input });
    return this.settings();
  }

  /** Provider cost this calendar month (peak-price basis, from usage_ledger), per pool model and in total. */
  async monthSpend(): Promise<{ byModel: Map<string, number>; total: number }> {
    if (this.spendCache && Date.now() - this.spendCache.at < 60_000) return this.spendCache;
    const now = this.now();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const result = await this.pool.query<{ model_pool_id: string | null; micros: string }>(
      `SELECT model_pool_id, COALESCE(SUM(cost_usd_micros), 0) AS micros FROM usage_ledger
       WHERE created_at >= $1 AND model_pool_id IS NOT NULL GROUP BY model_pool_id`, [monthStart]);
    const byModel = new Map(result.rows.map((row) => [row.model_pool_id!, Number(row.micros) / 1_000_000]));
    const total = [...byModel.values()].reduce((sum, value) => sum + value, 0);
    this.spendCache = { byModel, total, at: Date.now() };
    return this.spendCache;
  }

  /**
   * Auto's models for a plan: enabled, in the plan's tiers, with budget left; none at all while the kill switch is on
   * or the global budget is spent.
   */
  async candidates(allowedTiers: readonly string[], random?: () => number): Promise<PlatformModel[]> {
    const [settings, models, spend] = await Promise.all([this.settings(), this.listModels(), this.monthSpend()]);
    if (settings.killSwitch) return [];
    if (settings.globalMonthlyBudgetUsd != null && spend.total >= settings.globalMonthlyBudgetUsd) return [];
    const eligible = models.filter((model) => model.enabled
      && allowedTiers.includes(model.tier)
      && (model.monthlyBudgetUsd == null || (spend.byModel.get(model.id) ?? 0) < model.monthlyBudgetUsd));
    return orderCandidates(eligible, random);
  }

  // ------------------------------------------------------------ provider connections and the scoped key

  async listConnections(): Promise<PlatformConnection[]> {
    const result = await this.pool.query("SELECT provider_id, key_mask, created_by, created_at FROM platform_connections ORDER BY provider_id");
    return result.rows.map((row) => ({ providerId: row.provider_id, keyMask: row.key_mask, createdBy: row.created_by, createdAt: row.created_at.toISOString() }));
  }

  private async syncScopedKey() {
    if (!this.marketplace) throw new PlatformPoolError("OmniRoute is not configured.", 503, "OMNIROUTE_UNAVAILABLE");
    const ids = (await this.pool.query<{ connection_id: string }>("SELECT connection_id FROM platform_connections")).rows.map((row) => row.connection_id);
    const settings = (await this.pool.query("SELECT scoped_key_id, scoped_key_encrypted FROM platform_settings WHERE id = 1")).rows[0];
    if (settings?.scoped_key_id && settings.scoped_key_encrypted) {
      await this.marketplace.setApiKeyConnections(settings.scoped_key_id, ids);
    } else if (ids.length) {
      const created = await this.marketplace.createScopedApiKey("NPATI platform · Auto", ids);
      await this.pool.query("UPDATE platform_settings SET scoped_key_id=$1, scoped_key_encrypted=$2, updated_at=now() WHERE id=1",
        [created.id, this.vault.encrypt(created.key)]);
    }
    this.keyCache = undefined;
  }

  /** Connects a provider for the platform. The key goes to OmniRoute only; the Agent stores its mask. */
  async connect(providerId: string, apiKey: string, actor: string) {
    if (!this.marketplace) throw new PlatformPoolError("OmniRoute is not configured.", 503, "OMNIROUTE_UNAVAILABLE");
    const existing = await this.pool.query("SELECT connection_id FROM platform_connections WHERE provider_id = $1", [providerId]);
    if (existing.rowCount) throw new PlatformPoolError("This provider is already connected for the platform. Disconnect it first to replace the key.", 409, "ALREADY_CONNECTED");
    const result = await this.marketplace.connect(providerId, { apiKey }, { ownedBy: "npati-platform" });
    try {
      await this.pool.query("INSERT INTO platform_connections (provider_id, connection_id, key_mask, created_by) VALUES ($1, $2, $3, $4)",
        [providerId, result.connectionId, maskKey(apiKey), actor]);
      await this.syncScopedKey();
    } catch (error) {
      await this.pool.query("DELETE FROM platform_connections WHERE provider_id = $1", [providerId]).catch(() => undefined);
      await this.marketplace.deleteConnection(result.connectionId).catch(() => undefined);
      throw error;
    }
    await this.audit(actor, "connection.created", { providerId, keyMask: maskKey(apiKey) });
    return { providerId, keyMask: maskKey(apiKey) };
  }

  async disconnect(providerId: string, actor: string) {
    const existing = await this.pool.query<{ connection_id: string; key_mask: string; account_owned: boolean }>("DELETE FROM platform_connections WHERE provider_id = $1 RETURNING connection_id, key_mask, account_owned", [providerId]);
    if (!existing.rows[0]) throw new PlatformPoolError("This provider is not connected for the platform.", 404, "NOT_CONNECTED");
    // Narrow the scoped key first, so the connection is unusable even if deleting it fails.
    await this.syncScopedKey().catch(() => undefined);
    // An administrator's own connection (added from My Models) stays theirs; only platform-owned ones are deleted.
    if (!existing.rows[0].account_owned) await this.marketplace?.deleteConnection(existing.rows[0].connection_id).catch(() => undefined);
    await this.audit(actor, "connection.deleted", { providerId, keyMask: existing.rows[0].key_mask });
  }

  async testConnection(providerId: string) {
    const row = (await this.pool.query<{ connection_id: string }>("SELECT connection_id FROM platform_connections WHERE provider_id = $1", [providerId])).rows[0];
    if (!row) throw new PlatformPoolError("This provider is not connected for the platform.", 404, "NOT_CONNECTED");
    if (!this.marketplace) throw new PlatformPoolError("OmniRoute is not configured.", 503, "OMNIROUTE_UNAVAILABLE");
    return this.marketplace.testConnection(row.connection_id);
  }

  // ------------------------------------------------------------ Automatic from an administrator's library

  /**
   * Settings → AI → My Models → "Automatic": an administrator offers a model from their own library to every account.
   * The platform uses the administrator's existing provider connection (their key stays where it is); the credit price
   * comes from the plan document for known models and is conservative (V4-Pro level, paid plans only) for others.
   */
  async addFromLibrary(input: { providerId: string; connectionId: string; model: string; displayName: string; capabilities: string[] }, actor: string) {
    const model = canonicalModelId(input.model);
    await this.pool.query(
      `INSERT INTO platform_connections (provider_id, connection_id, key_mask, created_by, account_owned) VALUES ($1, $2, $3, $4, true)
       ON CONFLICT (provider_id) DO UPDATE SET connection_id = EXCLUDED.connection_id, key_mask = EXCLUDED.key_mask, created_by = EXCLUDED.created_by, account_owned = true`,
      [input.providerId, input.connectionId, "admin account key", actor],
    );
    await this.syncScopedKey();
    const known = KNOWN_PRICES[model];
    const price = known ?? FALLBACK_PRICE;
    const existing = await this.findModelFresh(model);
    const maxPriority = (await this.pool.query<{ max: number | null }>("SELECT max(priority) AS max FROM platform_models WHERE enabled")).rows[0]?.max ?? 0;
    const capabilities = input.capabilities.filter((item) => ["chat", "tools", "vision", "code"].includes(item));
    const saved = await this.saveModel({
      ...(existing ? { id: existing.id } : {}),
      providerId: input.providerId,
      model,
      displayName: existing?.displayName ?? input.displayName,
      tier: existing?.tier ?? price.tier,
      priceInputPerM: existing?.priceInputPerM ?? price.inputPerM,
      priceCachedPerM: existing?.priceCachedPerM ?? price.cachedPerM,
      priceOutputPerM: existing?.priceOutputPerM ?? price.outputPerM,
      multiplier: existing?.multiplier ?? 1,
      priority: existing?.enabled ? existing.priority : Number(maxPriority) + 10,
      weight: existing?.weight ?? 1,
      capabilities: capabilities.length ? capabilities : ["chat", "tools"],
      monthlyBudgetUsd: existing?.monthlyBudgetUsd ?? null,
      enabled: true,
    }, actor);
    return saved;
  }

  /** Takes a model out of Automatic. An administrator's own connection is only detached, never deleted. */
  async removeFromAutomatic(modelId: string, actor: string) {
    const model = canonicalModelId(modelId);
    const entry = await this.findModelFresh(model);
    if (!entry) throw new PlatformPoolError("This model is not in Automatic.", 404, "MODEL_NOT_FOUND");
    await this.pool.query("UPDATE platform_models SET enabled = false, updated_by = $2, updated_at = now() WHERE id = $1", [entry.id, actor]);
    this.invalidate();
    await this.audit(actor, "model.removed_from_automatic", { model });
    const stillUsed = await this.pool.query("SELECT 1 FROM platform_models WHERE provider_id = $1 AND enabled LIMIT 1", [entry.providerId]);
    if (!stillUsed.rowCount) {
      const detached = await this.pool.query("DELETE FROM platform_connections WHERE provider_id = $1 AND account_owned RETURNING provider_id", [entry.providerId]);
      if (detached.rowCount) await this.syncScopedKey().catch(() => undefined);
    }
  }

  private async findModelFresh(model: string) {
    this.modelsCache = undefined;
    return (await this.listModels()).find((entry) => entry.model === model);
  }

  /** Usage of NPATI Auto by account for the admin statistics page. */
  async stats(days: number) {
    const since = new Date(this.now().getTime() - Math.min(Math.max(days, 1), 366) * 86_400_000);
    const totals = await this.pool.query<{ users: string; credits: string; calls: string; micros: string }>(
      `SELECT count(DISTINCT user_id) AS users, COALESCE(sum(credits), 0) AS credits, count(*) AS calls, COALESCE(sum(cost_usd_micros), 0) AS micros
       FROM usage_ledger WHERE created_at >= $1 AND model_pool_id IS NOT NULL`, [since]);
    const byUser = await this.pool.query<{ user_id: string; name: string | null; plan: string | null; credits: string; calls: string; micros: string; last_at: Date }>(
      `SELECT l.user_id, u.display_name AS name, e.plan_code AS plan, sum(l.credits) AS credits, count(*) AS calls,
              sum(l.cost_usd_micros) AS micros, max(l.created_at) AS last_at
       FROM usage_ledger l
       LEFT JOIN users u ON u.id = l.user_id
       LEFT JOIN billing_entitlements e ON e.user_id = l.user_id
       WHERE l.created_at >= $1 AND l.model_pool_id IS NOT NULL
       GROUP BY l.user_id, u.display_name, e.plan_code ORDER BY sum(l.credits) DESC LIMIT 200`, [since]);
    const byModel = await this.pool.query<{ model: string; credits: string; calls: string; micros: string }>(
      `SELECT model, sum(credits) AS credits, count(*) AS calls, sum(cost_usd_micros) AS micros
       FROM usage_ledger WHERE created_at >= $1 AND model_pool_id IS NOT NULL GROUP BY model ORDER BY 2 DESC`, [since]);
    const byFeature = await this.pool.query<{ feature: string; credits: string; calls: string }>(
      `SELECT feature, sum(credits) AS credits, count(*) AS calls
       FROM usage_ledger WHERE created_at >= $1 AND model_pool_id IS NOT NULL GROUP BY feature ORDER BY 2 DESC`, [since]);
    const usd = (micros: string | number) => Number(micros) / 1_000_000;
    return {
      since: since.toISOString(),
      totals: { users: Number(totals.rows[0]?.users ?? 0), credits: Number(totals.rows[0]?.credits ?? 0), calls: Number(totals.rows[0]?.calls ?? 0), costUsd: usd(totals.rows[0]?.micros ?? 0) },
      byUser: byUser.rows.map((row) => ({ userId: row.user_id, name: row.name, plan: row.plan, credits: Number(row.credits), calls: Number(row.calls), costUsd: usd(row.micros), lastAt: row.last_at.toISOString() })),
      byModel: byModel.rows.map((row) => ({ model: row.model, credits: Number(row.credits), calls: Number(row.calls), costUsd: usd(row.micros) })),
      byFeature: byFeature.rows.map((row) => ({ feature: row.feature, credits: Number(row.credits), calls: Number(row.calls) })),
    };
  }

  /** The platform's scoped OmniRoute key, decrypted for inference only (cached for a minute). */
  async scopedKey(): Promise<string | undefined> {
    if (this.keyCache && Date.now() - this.keyCache.at < 60_000) return this.keyCache.key;
    const row = (await this.pool.query("SELECT scoped_key_encrypted FROM platform_settings WHERE id = 1")).rows[0];
    const key = row?.scoped_key_encrypted ? this.vault.decrypt(row.scoped_key_encrypted) : undefined;
    this.keyCache = { key, at: Date.now() };
    return key;
  }
}
