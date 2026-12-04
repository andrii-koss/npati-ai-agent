import { describe, expect, it } from "vitest";
import type { AIEngine, OmniRouteMarketplace } from "@npati/omniroute-adapter";
import { InMemoryWorkspaceStore, type AuthContext } from "@npati/workspace";
import { buildApp } from "../apps/agent-api/src/app";
import { saveChatProjectCard } from "../apps/agent-api/src/project-chat-cards";
import { MESSAGING_TURN_HEADER, consumeMessagingTurn, projectLinkFromResult, runMessagingChatTurn } from "../apps/agent-api/src/messaging-chat-bridge";
import { AuthenticationError } from "../apps/agent-api/src/auth";

const owner: AuthContext = { userId: "tg-owner", workspaceId: "tg-owner-ws", permissions: ["workspace:read", "workspace:write", "business:manage", "tools:execute"] };
const marketplace = { marketplace: async () => ({ overview: { connectedProviders: 1 } }) } as unknown as OmniRouteMarketplace;
// The network path: every request without a valid session is refused.
const refuseEveryone = { authenticate: async () => { throw new AuthenticationError("Bearer token is required"); } };

describe("messaging chat turns use the web chat route", () => {
  it("runs a Telegram message through /chat/stream: the website path of the chat answers, as the connection's account", async () => {
    const store = new InMemoryWorkspaceStore();
    const company = await store.createCompany(owner, { name: "TG Bakery Co" }, "c");
    const { project } = await store.createProject(owner, company.id, { name: "TG Bakery Site", type: "code_project", kind: "website" } as never, "p");
    const conversation = await store.createNeutralConversation(owner, "telegram: npati_ai_bot");
    const message = "Створи сайт «TG Bakery Site» — сторінка пекарні.";
    const first = await store.appendNeutralMessage(owner, conversation.id, "user", message);
    await saveChatProjectCard(store, owner, conversation.id, first.id, { id: project.id, projectId: project.id, companyId: company.id, name: project.name, status: "ready", kind: "code_project" } as never);
    await store.appendNeutralMessage(owner, conversation.id, "assistant", "Створено сайт.");
    const ai = { supportsNativeTools: () => true, chat: async () => ({ content: '{"intent":"CREATE_WEBSITE","confidence":0.95}' }), async *stream() { yield "ok"; } } as unknown as AIEngine;
    const app = buildApp({ workspaceStore: store, authProvider: refuseEveryone as never, aiEngine: ai, marketplace });
    try {
      const turn = await runMessagingChatTurn(app, owner, { message, conversationId: conversation.id, contextType: "company", companyId: company.id });
      expect(turn.error).toBeNull();
      // The chat's own create-website handling answered (here: this site was already made in this conversation).
      expect(String(turn.result?.message)).toContain("уже створено в цьому чаті");
      expect((await store.listProjects(owner, company.id)).length).toBe(1);
    } finally { await app.close(); }
  });

  it("streams the answer text as it is written", async () => {
    const store = new InMemoryWorkspaceStore();
    const ai = { supportsNativeTools: () => true, chat: async () => ({ content: '{"intent":"GENERAL_CHAT","confidence":0.9}' }), async *stream() { yield "Hello "; yield "from the chat"; } } as unknown as AIEngine;
    const app = buildApp({ workspaceStore: store, authProvider: refuseEveryone as never, aiEngine: ai, marketplace });
    try {
      const conversation = await store.createNeutralConversation(owner, "telegram: bot");
      const deltas: string[] = [];
      const turn = await runMessagingChatTurn(app, owner, { message: "hi", conversationId: conversation.id, contextType: "none" }, { onDelta: (chunk) => deltas.push(chunk) });
      expect(turn.error, JSON.stringify(turn.error)).toBeNull();
      expect(turn.result).not.toBeNull();
      expect(typeof turn.result?.message).toBe("string");
      // The answer arrives in parts while it is written, and the parts make up the final answer.
      expect(deltas.length).toBeGreaterThan(0);
      expect(String(turn.result?.message)).toContain(deltas.join("").trim().slice(0, 20));
      expect(turn.error).toBeNull();
    } finally { await app.close(); }
  });

  it("a request from the network cannot use the messaging key: an unknown key falls back to normal sign-in (401)", async () => {
    const app = buildApp({ workspaceStore: new InMemoryWorkspaceStore(), authProvider: refuseEveryone as never, aiEngine: { supportsNativeTools: () => true, chat: async () => ({ content: "" }), async *stream() {} } as unknown as AIEngine, marketplace });
    try {
      const forged = await app.inject({ method: "POST", url: "/chat/stream", headers: { [MESSAGING_TURN_HEADER]: "A".repeat(43) }, payload: { message: "hi" } });
      expect(forged.statusCode).toBe(401);
    } finally { await app.close(); }
  });

  it("a messaging key works once, only in-process, and only for its turn", async () => {
    let captured: Record<string, string> = {};
    const fakeApp = {
      inject: async (options: { headers: Record<string, string> }) => {
        captured = options.headers;
        // Inside the turn: the route sees the account, once.
        const inside = consumeMessagingTurn({ headers: captured, raw: { socket: { remoteAddress: "127.0.0.1" } } } as never);
        expect(inside?.userId).toBe(owner.userId);
        expect(consumeMessagingTurn({ headers: captured, raw: { socket: { remoteAddress: "127.0.0.1" } } } as never)).toBeNull();
        return { statusCode: 401, headers: { "content-type": "application/json" }, stream: () => [Buffer.from('{"error":{"code":"x","message":"x"}}')] };
      },
    };
    await runMessagingChatTurn(fakeApp as never, owner, { message: "hi" });
    expect(captured[MESSAGING_TURN_HEADER]).toMatch(/^[A-Za-z0-9_-]{43}$/);
    // After the turn the key is gone.
    expect(consumeMessagingTurn({ headers: captured, raw: { socket: { remoteAddress: "127.0.0.1" } } } as never)).toBeNull();

    // A key presented from another address is refused even while it is still pending.
    const fromNetwork = { inject: async (options: { headers: Record<string, string> }) => {
      expect(consumeMessagingTurn({ headers: options.headers, raw: { socket: { remoteAddress: "172.18.0.5" } } } as never)).toBeNull();
      return { statusCode: 401, headers: { "content-type": "application/json" }, stream: () => [Buffer.from("{}")] };
    } };
    await runMessagingChatTurn(fromNetwork as never, owner, { message: "hi" });
  });

  it("links the project a turn created or changed, and nothing else", () => {
    const origin = "https://ai.npati.com/";
    const active = { contextType: "project", companyId: "c 1", projectId: "p1" };
    expect(projectLinkFromResult({ routed: "code_runner", activeContext: active }, origin)).toBe("https://ai.npati.com/projects/c%201/p1");
    expect(projectLinkFromResult({ projectCard: {}, activeContext: active }, origin)).toBe("https://ai.npati.com/projects/c%201/p1");
    expect(projectLinkFromResult({ message: "hi", activeContext: active }, origin)).toBeNull();
    expect(projectLinkFromResult({ routed: "code_runner", activeContext: { contextType: "company", companyId: "c" } }, origin)).toBeNull();
    expect(projectLinkFromResult({ routed: "code_runner", activeContext: active }, undefined)).toBeNull();
  });
});

describe("plan limits in a messaging chat", () => {
  it("shows the same localized limit notice as the web chat", async () => {
    const { BillingPolicyError } = await import("../apps/agent-api/src/billing/billing-service");
    const { publicChatError } = await import("../apps/agent-api/src/chat-public-errors");
    const refusal = new BillingPolicyError("Plan quota reached", 429, "PLAN_DAILY_LIMIT", 3600);
    const store = new InMemoryWorkspaceStore();
    const ai = { supportsNativeTools: () => true, chat: async () => { throw refusal; }, async *stream() { throw refusal; } } as unknown as AIEngine;
    const app = buildApp({ workspaceStore: store, authProvider: refuseEveryone as never, aiEngine: ai, marketplace });
    try {
      const conversation = await store.createNeutralConversation(owner, "telegram: bot");
      const message = "Привіт, напиши план на тиждень";
      const turn = await runMessagingChatTurn(app, owner, { message, conversationId: conversation.id, contextType: "none" });
      const shown = String(turn.result?.message ?? turn.error?.message ?? "");
      expect(shown).toContain("Денний ліміт AI-запитів вичерпано");
      expect(shown).not.toMatch(/Plan quota reached|could not complete the request/);
      // A failure thrown outside the chat route is told the same way.
      expect(publicChatError(refusal, undefined, message)).toContain("Денний ліміт AI-запитів вичерпано");
    } finally { await app.close(); }
  });
});

describe("AI access of a messaging turn", () => {
  it("runs with the connection account's own AI access, like a signed-in web chat (no 'Connect an AI provider')", async () => {
    const { currentOmniRouteCredential } = await import("@npati/omniroute-adapter");
    // Hosted isolation: the marketplace only sees the providers of the account the request runs as.
    const isolated = { marketplace: async () => ({ overview: { connectedProviders: (currentOmniRouteCredential() as { account?: AuthContext } | null)?.account?.userId === owner.userId ? 1 : 0 } }) } as unknown as OmniRouteMarketplace;
    const store = new InMemoryWorkspaceStore();
    const ai = { supportsNativeTools: () => true, chat: async () => ({ content: "Ready." }), async *stream() { yield "Ready."; } } as unknown as AIEngine;
    // The hosted setting of ai.npati.com: every request runs in its own account scope.
    const previous = process.env.NPATI_AI_PROVIDER_ISOLATION;
    process.env.NPATI_AI_PROVIDER_ISOLATION = "per_user";
    const app = buildApp({ workspaceStore: store, authProvider: refuseEveryone as never, aiEngine: ai, marketplace: isolated });
    try {
      const conversation = await store.createNeutralConversation(owner, "telegram: bot");
      const turn = await runMessagingChatTurn(app, owner, { message: "Створи мені сайт для кав'ярні", conversationId: conversation.id, contextType: "none" });
      expect(turn.error?.code).not.toBe("AI_PROVIDER_REQUIRED");
      expect(String(turn.error?.message ?? "")).not.toContain("Connect an AI provider");
    } finally {
      if (previous === undefined) delete process.env.NPATI_AI_PROVIDER_ISOLATION; else process.env.NPATI_AI_PROVIDER_ISOLATION = previous;
      await app.close();
    }
  });
});
