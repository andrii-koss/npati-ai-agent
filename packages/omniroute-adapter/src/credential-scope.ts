import { AsyncLocalStorage } from "node:async_hooks";

/**
 * The OmniRoute API key an inference request is made with.
 *
 * On a hosted (SaaS) installation every account has its own OmniRoute key whose `allowedConnections` lists only that
 * account's provider connections, so OmniRoute itself refuses any other account's credentials — for named models,
 * `auto` routing, combos and fallbacks alike. The key is carried through the async call chain instead of through every
 * `ChatRequest`, so no call site can forget it: an inference made outside a scope is refused when the engine requires
 * one (see `OmniRouteConfig.requireScopedCredential`).
 */
export interface OmniRouteCredential {
  /** The account's OmniRoute key; set once the account is known (a request scope starts before authentication). */
  apiKey?: string;
  /** The account's own model for a request that names none or asks for `auto` (the shared catalog is never used). */
  resolveAutoModel?: () => Promise<string | undefined>;
  /**
   * NPATI platform models (AI mode "NPATI Auto"): the ordered models an `auto` request may use. The engine tries them
   * in order and moves to the next on a retryable provider error, so one provider being down does not stop Auto.
   * Takes precedence over `resolveAutoModel`.
   */
  resolveAutoCandidates?: (requirements?: { vision?: boolean }) => Promise<string[]>;
  /** Credits metering of platform models: every provider attempt is reserved before and settled after. */
  meter?: InferenceMeter;
}

export interface InferenceUsage {
  /** All input tokens, cache hits included. */
  promptTokens: number;
  completionTokens: number;
  /** Input tokens served from the provider cache. */
  cachedTokens?: number;
}

/**
 * Metering hook of a credential scope (docs/billing-plans-credits-platform-models.md, section 6). `begin` may throw to
 * refuse the call (no credits, model not in plan); its error reaches the caller unchanged.
 */
export interface InferenceMeter {
  begin(input: { model: string; promptTokens: number; maxOutputTokens: number }): Promise<string | { handle: string; maxOutputTokens: number }>;
  /** The provider answered: charge what it reported (`usage`), or the estimate when it reported nothing. */
  finish(handle: string, input: { model: string; usage?: InferenceUsage; estimate: InferenceUsage }): Promise<void>;
  /** The attempt failed before the provider charged anything. */
  abort(handle: string): Promise<void>;
}

const scope = new AsyncLocalStorage<OmniRouteCredential | null>();

/** Runs `fn` with `credential` as the OmniRoute key for every inference request made inside it. */
export function withOmniRouteCredential<T>(credential: OmniRouteCredential | null, fn: () => T): T {
  return scope.run(credential, fn);
}

/** The key set by the innermost `withOmniRouteCredential`, `null` when it set none, `undefined` outside any scope. */
export function currentOmniRouteCredential(): OmniRouteCredential | null | undefined {
  return scope.getStore();
}
