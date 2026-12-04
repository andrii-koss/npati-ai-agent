import type { AIEngine, OmniRouteMarketplace } from "@npati/omniroute-adapter";
import type { WebResearchService } from "@npati/web-research";
import type { ServiceHealth } from "@npati/shared";
import type { WorkspaceStore } from "@npati/workspace";
import type { NpatiAuthClient } from "@npati/hub-connector";
import type { AuthProvider } from "./auth";
import type { ProjectSandboxService } from "./project-sandbox-service";
import type { CodeAgentLimits } from "./code-agent-config";
import type { AuditLogService } from "./audit-log";
import type { ObjectStorage } from "./object-storage";
import type { FileMetadataRepository } from "./file-metadata";
import type { StorageProtection } from "./storage-protection";
import type { StorageReconcilerOptions } from "./storage-reconciler";
import type { ActiveSessionRegistry } from "./distributed-session-registry";

/** Configuration of the agent API (buildApp in app.ts). */
export interface AppConfig {
  webDistDirectory?: string;
  webOrigin?: string;
  omnirouteBaseUrl?: string;
  omnirouteApiKey?: string;
  omnirouteManagementPassword?: string;
  omnirouteTranscriptionModel?: string;
  omnirouteTtsModel?: string;
  omnirouteEmbeddingModel?: string;
  omnirouteRerankModel?: string;
  omnirouteVisionModel?: string;
  dataDirectory?: string;
  projectWorkspaceRoot?: string;

  codeAgentLimits?: Partial<CodeAgentLimits>;
  hubBaseUrl?: string;
  hubApiKey?: string;
  databaseUrl?: string;
  workspaceStore?: WorkspaceStore;
  auditLogService?: AuditLogService;
  authProvider?: AuthProvider;
  authClient?: NpatiAuthClient;
  npatiBackendUrl?: string;
  npatiJwtSecret?: string;
  strictAuth?: boolean;
  agentPublicDomain?: string;
  messagingWebhookBaseUrl?: string;
  agentVersion?: string;
  deploymentType?: "self_hosted" | "npati_hosted";
  hostedRegistrationToken?: string;
  allowLegacyPasswordAuth?: boolean;
  aiEngine?: AIEngine;
  marketplace?: OmniRouteMarketplace;
  crawlerBaseUrl?: string;
  webResearch?: WebResearchService;
  companyRunTimeoutMs?: number;
  redisUrl?: string;
  redisHealthCheck?: () => Promise<ServiceHealth>;
  coreBackendHealthCheck?: () => Promise<ServiceHealth>;
  browserUseWorkerUrl?: string;
  browserUseInternalToken?: string;
  objectStorage?: ObjectStorage;
  fileMetadataRepository?: FileMetadataRepository;
  storageProtection?: StorageProtection;
  storageReconcilerOptions?: StorageReconcilerOptions;
  activeSessionRegistry?: ActiveSessionRegistry;
  projectSandbox?: ProjectSandboxService;
}

/**
 * Audit L2: which reverse proxies may set X-Forwarded-For. Unset = none (the socket address is the client), a number =
 * that many proxy hops, otherwise a comma-separated list of proxy addresses/CIDRs. Never "trust everyone" by default:
 * a directly exposed API would let any client choose its own IP for remote-token IP allowlists.
 */
export function resolveTrustProxy(value: string | undefined): boolean | string[] | ((address: string, hop: number) => boolean) {
  const raw = value?.trim();
  if (!raw || raw === "false" || raw === "0") return false;
  if (/^\d+$/.test(raw)) { const hops = Number(raw); return (_address: string, hop: number) => hop < hops; }
  if (raw === "true") return true;
  return raw.split(",").map((entry) => entry.trim()).filter(Boolean);
}
