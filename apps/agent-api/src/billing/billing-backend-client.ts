/**
 * Internal calls from the Agent to the NPATI main backend billing API (/api/v1/internal/agent/*),
 * authenticated by AGENT_BILLING_INTERNAL_KEY in `x-npati-agent-key`.
 */

import type { PlanResourceLimits } from "@npati/shared";
import type { VisitDevice, VisitLocation } from "../visitor-context";

export interface PlanLimits extends PlanResourceLimits {
  monthly_credits: number;
  requests_per_minute: number;
  requests_per_day: number;
  max_concurrent_runs: number;
  max_context_tokens: number;
  allowed_model_tiers: string[];
  can_buy_credits: boolean;
  can_auto_reload: boolean;
  /** Npati Code runs on NPATI's servers per credit month; missing on older plans (a per-plan default applies). */
  code_runs_per_month?: number;
}

export interface BackendEntitlements {
  userId: string;
  planCode: string;
  planName: string;
  limits: PlanLimits;
  status: "active" | "past_due";
  billingInterval: "month" | "year" | null;
  periodStart: string | null;
  periodEnd: string | null;
  creditCycleStart: string;
  creditCycleEnd: string;
  cancelAtPeriodEnd: boolean;
  autoReloadThreshold?: number | null;
  /** Present on subscription_changed events: plan credits are granted again for this cycle. */
  resetPlanCredits?: boolean;
}

export interface BackendBillingEvent {
  id: string;
  seq: number;
  userId: string;
  type: "subscription_changed" | "credits_granted" | "credits_revoked";
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface BackendAccountProfile {
  id: string;
  firstName: string | null;
  lastName: string | null;
  displayName: string | null;
  username: string;
  avatar: string | null;
}

export interface AgentVisit {
  path: "/" | "/terms" | "/privacy" | "/creators";
  clientId: string;
  sessionId: number;
  referrer?: string;
  source?: string;
  medium?: string;
  campaign?: string;
  /** Added by agent-api from Cloudflare geo headers and the User-Agent, never sent by the browser. */
  location?: VisitLocation;
  device?: VisitDevice;
}

export interface FeaturedCreatorVideo {
  /** video, short or post (missing on older backends: a YouTube video). */
  format?: "video" | "short" | "post";
  platform?: string;
  /** YouTube video id; null on other platforms. */
  videoId: string | null;
  url: string;
  title: string | null;
  channelTitle: string | null;
  channelId?: string | null;
  channelUrl?: string | null;
  publishedAt: string | null;
  featuredAt: string | null;
  /** Preview picture of a post or short stored by the backend, by its random key (missing on older backends). */
  image?: { key: string; width: number; height: number } | null;
}

export interface FeaturedCreatorImage {
  contentType: string;
  width: number;
  height: number;
  /** base64 */
  data: string;
}

export interface BillingBackendClient {
  getEntitlements(userId: string): Promise<BackendEntitlements>;
  getUserProfiles?(userIds: string[]): Promise<BackendAccountProfile[]>;
  isVisitAnalyticsEnabled?(): Promise<boolean>;
  recordVisit?(visit: AgentVisit): Promise<void>;
  recordReferralClick?(code: string): Promise<{ counted: boolean }>;
  /** Creator Program: approved public videos whose authors allowed featuring them (public /creators page). */
  featuredCreatorVideos?(): Promise<FeaturedCreatorVideo[]>;
  /** Creator Program: the stored preview picture of a featured post or short. */
  featuredCreatorImage?(key: string): Promise<FeaturedCreatorImage>;
  listEvents(afterSeq: number, limit?: number): Promise<BackendBillingEvent[]>;
  triggerAutoReload(userId: string, availableCredits: number): Promise<{ charged: boolean; reason?: string }>;
  /** Creator Program application form (/creators/apply) on behalf of the signed-in user; status and body pass through. */
  creatorAction?(userId: string, action: CreatorUserAction, body?: unknown): Promise<{ status: number; body: unknown }>;
  /** Self-service purchases on behalf of the signed-in user (proxied for the Agent UI). */
  userAction?(userId: string, action: BillingUserAction, body?: unknown, query?: Record<string, string>): Promise<{ status: number; body: unknown }>;
}

export type BillingUserAction = "billing" | "checkout" | "charge-saved-card" | "cancel" | "resume" | "downgrade" | "auto-reload";
const USER_ACTION_METHOD: Record<BillingUserAction, "GET" | "POST" | "PUT"> = {
  billing: "GET", checkout: "POST", "charge-saved-card": "POST", cancel: "POST", resume: "POST", downgrade: "POST", "auto-reload": "PUT",
};

export type CreatorUserAction = "status" | "apply" | "youtube-connect" | "cabinet" | "publish" | "remove-publication" | "withdraw";
const CREATOR_ACTION: Record<CreatorUserAction, { method: "GET" | "POST"; path: string }> = {
  status: { method: "GET", path: "creator" },
  apply: { method: "POST", path: "creator/applications" },
  "youtube-connect": { method: "POST", path: "creator/youtube/connect" },
  cabinet: { method: "GET", path: "creator/cabinet" },
  publish: { method: "POST", path: "creator/publications" },
  "remove-publication": { method: "POST", path: "creator/publications/remove" },
  withdraw: { method: "POST", path: "creator/applications/withdraw" },
};

export class HttpBillingBackendClient implements BillingBackendClient {
  private readonly base: string;
  constructor(private readonly backendUrl: string, private readonly internalKey: string, private readonly timeoutMs = 10_000) {
    this.base = `${backendUrl.replace(/\/$/, "")}/api/v1/internal/agent`;
  }

  private async call<T>(path: string, init: RequestInit = {}): Promise<T> {
    const response = await fetch(`${this.base}${path}`, {
      ...init,
      headers: { "content-type": "application/json", "x-npati-agent-key": this.internalKey, ...(init.headers ?? {}) },
      signal: init.signal ?? AbortSignal.timeout(this.timeoutMs),
    });
    const body = await response.json().catch(() => null) as { success?: boolean; data?: T; error?: { code?: string } } | null;
    if (!response.ok || !body?.success) {
      throw Object.assign(new Error(`Billing backend ${path} failed: ${response.status} ${body?.error?.code ?? ""}`.trim()), { status: 503, code: "BILLING_BACKEND_UNAVAILABLE" });
    }
    return body.data as T;
  }

  getEntitlements(userId: string) {
    return this.call<BackendEntitlements>(`/entitlements/${encodeURIComponent(userId)}`, { cache: "no-store" });
  }

  async isVisitAnalyticsEnabled() {
    const config = await this.call<{ enabled: boolean }>("/analytics/visit", { cache: "no-store", signal: AbortSignal.timeout(1500) });
    return config.enabled === true;
  }

  async recordVisit(visit: AgentVisit) {
    await this.call("/analytics/visit", { method: "POST", body: JSON.stringify(visit), signal: AbortSignal.timeout(5000) });
  }

  /** Creator Program: a visitor opened the Agent with a creator link. The backend counts it for an active creator only. */
  async recordReferralClick(code: string) {
    return this.call<{ counted: boolean }>("/referrals/click", { method: "POST", body: JSON.stringify({ code }), signal: AbortSignal.timeout(3000) });
  }

  /** Creator Program: featured creator videos for the public /creators page. */
  async featuredCreatorVideos() {
    return this.call<FeaturedCreatorVideo[]>("/creators/featured", { cache: "no-store", signal: AbortSignal.timeout(3000) });
  }

  async featuredCreatorImage(key: string) {
    return this.call<FeaturedCreatorImage>(`/creators/featured/images/${encodeURIComponent(key)}`, { cache: "no-store", signal: AbortSignal.timeout(5000) });
  }

  async getUserProfiles(userIds: string[]) {
    const profiles = await this.call<BackendAccountProfile[]>("/profiles", { method: "POST", body: JSON.stringify({ userIds }) });
    return profiles.map(profile => ({ ...profile, avatar: this.profileAvatarUrl(profile.avatar) }));
  }

  private profileAvatarUrl(value: string | null): string | null {
    if (!value) return null;
    try {
      const url = new URL(value, this.backendUrl);
      if ((url.protocol === "http:" || url.protocol === "https:") && !url.username && !url.password) return url.href;
    } catch { /* An invalid profile photo falls back to initials. */ }
    return null;
  }

  listEvents(afterSeq: number, limit = 200) {
    return this.call<BackendBillingEvent[]>(`/events?after=${Math.max(0, Math.floor(afterSeq))}&limit=${limit}`);
  }

  triggerAutoReload(userId: string, availableCredits: number) {
    return this.call<{ charged: boolean; reason?: string }>("/auto-reload", {
      method: "POST",
      body: JSON.stringify({ userId, availableCredits }),
    });
  }

  async creatorAction(userId: string, action: CreatorUserAction, body?: unknown) {
    const { method, path } = CREATOR_ACTION[action];
    const response = await fetch(`${this.base}/users/${encodeURIComponent(userId)}/${path}`, {
      method,
      cache: "no-store",
      headers: { "content-type": "application/json", "x-npati-agent-key": this.internalKey },
      body: method === "GET" ? undefined : JSON.stringify(body ?? {}),
      signal: AbortSignal.timeout(15_000),
    });
    return { status: response.status, body: await response.json().catch(() => ({ success: false, error: { code: "CREATOR_PROGRAM_UNAVAILABLE" } })) };
  }

  /** Passes the backend's status and body through, so the UI sees its error codes (ALREADY_SUBSCRIBED, …). */
  async userAction(userId: string, action: BillingUserAction, body?: unknown, query: Record<string, string> = {}) {
    const method = USER_ACTION_METHOD[action];
    const search = new URLSearchParams(query).toString();
    const response = await fetch(`${this.base}/users/${encodeURIComponent(userId)}/${action}${search ? `?${search}` : ""}`, {
      method,
      cache: method === "GET" ? "no-store" : undefined,
      headers: { "content-type": "application/json", "x-npati-agent-key": this.internalKey },
      body: method === "GET" ? undefined : JSON.stringify(body ?? {}),
      signal: AbortSignal.timeout(action === "charge-saved-card" ? 45_000 : 15_000),
    });
    return { status: response.status, body: await response.json().catch(() => ({ success: false, error: { code: "BILLING_BACKEND_UNAVAILABLE" } })) };
  }
}

export function billingBackendClientFromEnv(env: NodeJS.ProcessEnv = process.env): BillingBackendClient | undefined {
  const url = env.NPATI_BACKEND_URL ?? env.NPATI_HUB_BASE_URL;
  const key = env.AGENT_BILLING_INTERNAL_KEY;
  return url && key && key.length >= 32 ? new HttpBillingBackendClient(url, key) : undefined;
}
