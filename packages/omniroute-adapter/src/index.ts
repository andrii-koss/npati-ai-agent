export { OmniRouteEngine } from "./omniroute-engine";
export { withOmniRouteCredential, currentOmniRouteCredential, type OmniRouteCredential, type InferenceMeter, type InferenceUsage } from "./credential-scope";
export { observeProviderAttempt } from "./provider-attempt";
export { retainProviderContinuation, providerContinuationFor } from "./provider-continuation";
export { OmniRouteMarketplace, OmniRouteError } from "./marketplace-client";
export { normalizeCatalog, filterProviders, normalizeModels, isEmbeddingModel, isNonChatSpecialtyModel, isChatCapableModel, RECOMMENDED_PROVIDER_IDS, RECOMMENDED_CODING_AGENT_IDS, KNOWN_CODING_AGENT_PROVIDER_IDS, EXCLUDED_GENERAL_AI_PROVIDER_IDS, isCodingAgentProvider, PINNED_PROVIDER_CATALOG } from "./normalization";
export type * from "./types";
