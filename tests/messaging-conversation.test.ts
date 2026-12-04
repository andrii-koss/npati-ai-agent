import { describe, expect, it, vi } from "vitest";
import { InMemoryWorkspaceStore, WorkspaceAccessError, type AuthContext } from "@npati/workspace";
import { ensureMessagingConversation } from "../apps/agent-api/src/messaging-conversation";
import type { MessagingSession } from "../apps/agent-api/src/messaging-integrations-repository";

const context: AuthContext = { workspaceId: "ws-telegram", userId: "user-telegram", permissions: ["workspace:read", "workspace:write"] };
const connection = { channel: "telegram", displayName: "Iris" } as const;
const session = (runtimeConversationId: string | null): MessagingSession => ({
  id: "session-1", connectionId: "connection-1", externalChatId: "100", externalThreadId: "", runtimeConversationId,
  activeCompanyId: null, activeAgentId: null, createdAt: "2026-12-01T00:00:00Z", updatedAt: "2026-12-01T00:00:00Z",
} as MessagingSession);
const repo = () => ({ setSessionConversation: vi.fn(async (item: MessagingSession, id: string | null) => { item.runtimeConversationId = id; }) });

describe("messaging chat conversation", () => {
  it("creates a conversation for a chat that has none yet", async () => {
    const store = new InMemoryWorkspaceStore();
    const sessions = repo(); const chat = session(null);
    const result = await ensureMessagingConversation({ store, repo: sessions, context, connection, session: chat });
    expect(result.created).toBe(true);
    expect(chat.runtimeConversationId).toBe(result.conversationId);
    expect((await store.getNeutralConversation(context, result.conversationId)).conversation.title).toBe("telegram: Iris");
  });

  it("keeps using an existing conversation", async () => {
    const store = new InMemoryWorkspaceStore();
    const existing = await store.createNeutralConversation(context, "telegram: Iris");
    const sessions = repo();
    const result = await ensureMessagingConversation({ store, repo: sessions, context, connection, session: session(existing.id), conversationId: existing.id });
    expect(result).toEqual({ conversationId: existing.id, created: false });
    expect(sessions.setSessionConversation).not.toHaveBeenCalled();
  });

  it("starts a new conversation when the chat's conversation was deleted in the app, and the next message uses it", async () => {
    const store = new InMemoryWorkspaceStore();
    const deleted = await store.createNeutralConversation(context, "telegram: Iris");
    await store.deleteNeutralConversation(context, deleted.id);
    const sessions = repo(); const chat = session(deleted.id);
    const first = await ensureMessagingConversation({ store, repo: sessions, context, connection, session: chat, conversationId: deleted.id });
    expect(first.created).toBe(true);
    expect(first.conversationId).not.toBe(deleted.id);
    expect(chat.runtimeConversationId).toBe(first.conversationId);
    const next = await ensureMessagingConversation({ store, repo: sessions, context, connection, session: chat, conversationId: chat.runtimeConversationId });
    expect(next).toEqual({ conversationId: first.conversationId, created: false });
  });

  it("does not reuse another account's conversation", async () => {
    const store = new InMemoryWorkspaceStore();
    const foreign = await store.createNeutralConversation({ ...context, workspaceId: "ws-other", userId: "user-other" }, "other");
    const result = await ensureMessagingConversation({ store, repo: repo(), context, connection, session: session(foreign.id), conversationId: foreign.id });
    expect(result.created).toBe(true);
    expect(result.conversationId).not.toBe(foreign.id);
  });

  it("reports storage failures instead of silently starting over", async () => {
    const store = {
      createNeutralConversation: vi.fn(),
      getNeutralConversation: vi.fn(async () => { throw new Error("database unavailable"); }),
    };
    await expect(ensureMessagingConversation({ store: store as never, repo: repo(), context, connection, session: session("c1"), conversationId: "c1" }))
      .rejects.toThrow("database unavailable");
    expect(store.createNeutralConversation).not.toHaveBeenCalled();
    expect(new WorkspaceAccessError("x")).toBeInstanceOf(Error);
  });
});
