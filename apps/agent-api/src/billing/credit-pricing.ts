/**
 * Credit prices of platform models (docs/billing-plans-credits-platform-models.md, section 12).
 * 1 credit = $0.001 of provider cost at the PEAK price; users are always charged the peak rate, so off-peak
 * savings are margin. Platform-pool rows (stage 4) carry their own prices; these are the launch defaults.
 */

export type ModelTier = "basic" | "standard" | "premium";

export interface ModelCreditPrice {
  /** Credits per 1M input tokens that missed the provider cache. */
  inputPerM: number;
  /** Credits per 1M input tokens served from the provider cache. */
  cachedPerM: number;
  /** Credits per 1M output tokens (reasoning tokens included). */
  outputPerM: number;
  multiplier: number;
  tier: ModelTier;
}

/** DeepSeek official prices, peak, checked 2026-11-26 (api-docs.deepseek.com/quick_start/pricing). */
export const DEFAULT_PLATFORM_PRICES: Readonly<Record<string, ModelCreditPrice>> = Object.freeze({
  "deepseek/deepseek-flash": { inputPerM: 300, cachedPerM: 6, outputPerM: 1200, multiplier: 1, tier: "basic" },
  "deepseek/deepseek-v4-pro": { inputPerM: 1320, cachedPerM: 44, outputPerM: 3960, multiplier: 1, tier: "standard" },
});

export interface TokenUsage {
  /** Input tokens that missed the cache. */
  inputTokens: number;
  /** Input tokens served from the cache. */
  cachedInputTokens: number;
  outputTokens: number;
}

const nonNegative = (value: number) => (Number.isFinite(value) && value > 0 ? Math.floor(value) : 0);

/**
 * Credits for a finished call: rounded to the nearest credit, at least 1 when any token was used.
 * Rounding up every call would overcharge a 25-call Npati Code task by ~13%; rounding to nearest is neutral.
 */
export function creditsForUsage(price: ModelCreditPrice, usage: TokenUsage): number {
  const input = nonNegative(usage.inputTokens);
  const cached = nonNegative(usage.cachedInputTokens);
  const output = nonNegative(usage.outputTokens);
  if (input + cached + output === 0) return 0;
  const raw = (input * price.inputPerM + cached * price.cachedPerM + output * price.outputPerM) / 1_000_000;
  return Math.max(1, Math.round(raw * Math.max(price.multiplier, 0)));
}

/** Provider cost at the peak price in micro-USD (1 credit at multiplier 1 = 1000 µUSD). */
export function peakCostUsdMicros(price: ModelCreditPrice, usage: TokenUsage): number {
  const raw = (nonNegative(usage.inputTokens) * price.inputPerM
    + nonNegative(usage.cachedInputTokens) * price.cachedPerM
    + nonNegative(usage.outputTokens) * price.outputPerM) / 1_000_000;
  return Math.round(raw * 1000);
}

/** Upper bound reserved before a call: the whole prompt as cache misses plus the maximum output. */
export function estimateCredits(price: ModelCreditPrice, promptTokens: number, maxOutputTokens: number): number {
  return creditsForUsage(price, { inputTokens: promptTokens, cachedInputTokens: 0, outputTokens: maxOutputTokens });
}

export function tierAllowed(allowed: readonly string[] | undefined, tier: ModelTier): boolean {
  return Array.isArray(allowed) && allowed.includes(tier);
}
