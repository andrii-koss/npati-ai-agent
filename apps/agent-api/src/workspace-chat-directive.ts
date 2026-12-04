import type { CompanyRunMode, MemoryInput } from "@npati/workspace";
import type { BrowserCampaignTargetInput } from "./browser-credentials-repository";
import type { WebhookDirective } from "./workspace-webhook-actions";

/** The action a chat reply asks the workspace to carry out (workspace-chat-actions.ts). */
export type WorkspaceActionKind = "activity.run" | "activity.cancel" | "activity.list" | "automation.list" | "automation.create" | "automation.update" | "automation.delete" | "automation.run" | "automation.history" | "website.list" | "website.create" | "website.seed_demo" | "website.update" | "website.delete" | "content.create" | "content.update" | "content.delete" | "memory.create" | "memory.update" | "memory.delete" | "webhook.list" | "webhook.create" | "webhook.update" | "webhook.delete";
export type ContentType = "article" | "seo_blueprint" | "social_post" | "brief" | "strategy" | "other";

export type WorkspaceDirective = {
  action: WorkspaceActionKind;
  companyId?: string;
  companyName?: string;
  projectId?: string;
  businessId?: string;
  businessName?: string;
  automationId?: string;
  automationName?: string;
  websiteId?: string;
  websiteName?: string;
  emailAccountId?: string;
  emailAddress?: string;
  startAt?: string;
  historyLimit?: number;
  contentId?: string;
  contentTitle?: string;
  memoryId?: string;
  memoryTitle?: string;
  intro?: string;
  followUp?: string;
  activity?: { runId?: string; title?: string; task?: string; mode?: CompanyRunMode };
  automation?: { name?: string; description?: string; prompt?: string; cronExpression?: string; timezone?: string; agentId?: string | null; status?: "active" | "paused" };
  website?: BrowserCampaignTargetInput;
  websites?: BrowserCampaignTargetInput[];
  content?: { title?: string; type?: ContentType; content?: string; task?: string; mode?: CompanyRunMode };
  memory?: { type?: MemoryInput["type"]; title?: string; content?: string; confidence?: number };
} & Omit<WebhookDirective, "action">;
