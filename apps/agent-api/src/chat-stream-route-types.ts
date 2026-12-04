import type { FastifyBaseLogger } from "fastify";
import type { AppConfig } from "./app";
import type { ChatAttachmentInput } from "./chat-attachments";
import type { CodeBackgroundRunRegistry } from "./code-background-run-registry";
import type { createCodeRunAdmission } from "./code-run-admission";
import type { resolveCodeRunQueueLimits } from "./code-run-queue";
import type { CodeService } from "./code-service";
import type { CodeSessionInboxService } from "./code-session-inbox";
import type { CompanyDelegationRuntime } from "./company-runtime";
import type { createCoreServices } from "./core-services";
import type { ActiveSessionRegistry } from "./distributed-session-registry";
import type { NoMemoryEvaluationResult } from "./ephemeral-no-memory-and-rtk";
import type { FeatureFlagService } from "./feature-flags";
import type { ProjectOrchestrator } from "./project-orchestrator";
import type { ProjectPreviewService } from "./project-preview-service";
import type { ProjectSandboxService } from "./project-sandbox-service";
import type { ProjectService } from "./project-service";
import type { ResearchProgressListener } from "@npati/web-research";
import type { ChatTurnProgressListener } from "./chat-spreadsheet-progress";
import type { AuthContext } from "@npati/workspace";
import type { CodeRunCancellationRegistry } from "./code-run-cancellation";
import type { CodeSessionRunExecutor } from "./code-session-run-executor";

export interface ChatStreamRouteDeps {
  aiEngine: import("@npati/omniroute-adapter").AIEngine;
  projectMediaService?: import("./project-media-service").ProjectMediaService;
  mediaWorkspace?: import("./website-chat-media").ProjectChatMediaWorkspace;
  chatFiles?: ReturnType<typeof createCoreServices>["chatFiles"];
  browserTool?: import("./browser-tool").BrowserUseClient;
  resolveProjectIntent?: import("./chat-project-intent").ChatProjectIntentResolver;
  config: AppConfig;
  log: FastifyBaseLogger;
  activeChatStreams: Map<string,{controller:AbortController;workspaceId:string;userId:string;onUserStop?:()=>void}>;
  activeContextResolver: ReturnType<typeof createCoreServices>["activeContextResolver"];
  activeSessionRegistry: ActiveSessionRegistry;
  agent: ReturnType<typeof createCoreServices>["agent"];
  aiPreferences: ReturnType<typeof createCoreServices>["aiPreferences"];
  codePreferences?: ReturnType<typeof createCoreServices>["codePreferences"];
  authProvider: ReturnType<typeof createCoreServices>["authProvider"];
  codeBackgroundRuns: CodeBackgroundRunRegistry;
  codeRunAdmission: ReturnType<typeof createCodeRunAdmission>;
  codeRunCancellation: CodeRunCancellationRegistry;
  codeRunQueueLimits: ReturnType<typeof resolveCodeRunQueueLimits>;
  codeService: CodeService;
  codeSessionInbox: CodeSessionInboxService;
  codeSessionRunExecutor: CodeSessionRunExecutor;
  companyRuntime: CompanyDelegationRuntime;
  featureFlagService: FeatureFlagService;
  getAIContext: (auth: AuthContext) => Promise<{ model: string }>;
  marketplace: ReturnType<typeof createCoreServices>["marketplace"];
  notifyMessagingConnections: (input: { workspaceId: string; userId: string; companyId: string; agentId?: string | null; kind: "automation" | "background_run" | "approval"; title: string; detail: string }) => Promise<void>;
  persistAutomaticCompanyMemory: (auth: AuthContext, companyId: string, runId: string, prompt: string, runStatus: string, noMemory: boolean) => Promise<unknown>;
  projectOrchestrator: ProjectOrchestrator;
  projectPreviewService: ProjectPreviewService;
  projectSandbox: ProjectSandboxService | undefined;
  projectService: ProjectService;
  runBusinessMessage: (auth: AuthContext, businessId: string, message: string, conversationId: string | undefined, log: { warn(value: unknown, message?: string): void }, progress?: ResearchProgressListener, attachments?: ChatAttachmentInput[], memoryPolicy?: NoMemoryEvaluationResult, signal?: AbortSignal, coreRoute?: import("./chat-project-intent").CoreChatRoute) => Promise<{ message: string; companyAction?: { companyId: string; action: string } }>;
  runNeutralMessage: (auth: AuthContext, message: string, conversationId: string | undefined, attachments?: ChatAttachmentInput[], progress?: ChatTurnProgressListener, memoryPolicy?: NoMemoryEvaluationResult, onDelta?: (chunk: string) => void, signal?: AbortSignal, managementCompany?: { id: string; name: string }, projectContext?: Pick<import("@npati/workspace").Project, "id" | "name" | "description" | "framework"> & { capabilityIds?: string[] }, coreRoute?: import("./chat-project-intent").CoreChatRoute) => Promise<{ message: string; companyAction?: { companyId: string; action: string } }>;
  chatDevelopment?: import("./chat-development-service").ChatDevelopmentService;
  workspaceStore: ReturnType<typeof createCoreServices>["workspaceStore"];
  boundedResponseChunks: (value: string, maxCharacters?: number) => Iterable<string>;
}

export interface ChatStreamBody {
    message?: string;
    streamId?:string;
    conversationId?: string;
    attachments?: ChatAttachmentInput[];
    contextType?: "none" | "business" | "company" | "project";
    businessId?: string;
    companyId?: string;
    projectId?: string;
    noMemory?: boolean;
    ephemeral?: boolean;
    /** "code": the user chose project work on the selected project, so no classifier call is made. */
    mode?: "chat" | "code";
  }

export type ChatStreamSend = (event: "progress" | "delta" | "result" | "error" | "code_session" | "code_inbox", data: unknown) => Promise<void>;
