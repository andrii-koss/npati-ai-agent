/**
 * Query keys. Every key starts with the signed-in user's id, so two accounts in one browser never share an entry even
 * for a moment; the cache is also cleared whenever the user changes (QueryProvider). Company data carries the
 * company id. Keep all keys here, so invalidation can address a whole group (`queryKeys.company(user, id)`).
 */
export const queryKeys = {
  ai: (user: string) => ["user", user, "ai"] as const,
  billingSummary: (user: string) => ["user", user, "billing", "summary"] as const,
  aiSource: (user: string) => ["user", user, "ai", "source"] as const,
  aiUsage: (user: string) => ["user", user, "ai", "usage"] as const,
  aiModelHealth: (user: string) => ["user", user, "ai", "model-health"] as const,

  company: (user: string, companyId: string) => ["user", user, "company", companyId] as const,
  companyProjects: (user: string, companyId: string) => ["user", user, "company", companyId, "projects"] as const,
  companyPendingApprovals: (user: string, companyId: string) => ["user", user, "company", companyId, "approvals", "pending"] as const,
  companyDataAutoAllow: (user: string, companyId: string) => ["user", user, "company", companyId, "data-auto-allow"] as const,
  companyWorkingAgents: (user: string, companyId: string) => ["user", user, "company", companyId, "working-agents"] as const,
  companyAgents: (user: string, companyId: string) => ["user", user, "company", companyId, "agents"] as const,
  projectTerminalEvents: (user: string, companyId: string, projectId: string) => ["user", user, "company", companyId, "project", projectId, "terminal-events"] as const,

  integrationsCatalog: (user: string) => ["user", user, "integrations", "catalog"] as const,
};
