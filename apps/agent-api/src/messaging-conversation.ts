import { WorkspaceAccessError, type AuthContext, type WorkspaceStore } from "@npati/workspace";
import type { MessagingConnection, MessagingSession } from "./messaging-integrations-repository";

type ConversationStore = Pick<WorkspaceStore, "createNeutralConversation" | "getNeutralConversation" | "getNeutralConversationPage">;
type SessionRepo = { setSessionConversation(session: MessagingSession, conversationId: string | null): Promise<void> };

/** Reads at most one message: enough to know the conversation exists and belongs to this account. */
async function conversationAvailable(store: ConversationStore, context: AuthContext, conversationId: string): Promise<boolean> {
  try {
    if (store.getNeutralConversationPage) await store.getNeutralConversationPage(context, conversationId, undefined, 1);
    else await store.getNeutralConversation(context, conversationId);
    return true;
  } catch (error) {
    if (error instanceof WorkspaceAccessError) return false;
    throw error;
  }
}

/**
 * The conversation a messaging chat (Telegram, WhatsApp, Slack, Discord, email) talks in. When the chat has none yet,
 * or its conversation was deleted in the app, a new one is created and bound to the chat, so the bot keeps answering
 * instead of failing every message with "Conversation is not available to this user".
 */
export async function ensureMessagingConversation(input: {
  store: ConversationStore;
  repo: SessionRepo;
  context: AuthContext;
  connection: Pick<MessagingConnection, "channel" | "displayName">;
  session: MessagingSession;
  conversationId?: string | null;
}): Promise<{ conversationId: string; created: boolean }> {
  if (input.conversationId && await conversationAvailable(input.store, input.context, input.conversationId)) {
    return { conversationId: input.conversationId, created: false };
  }
  const created = await input.store.createNeutralConversation(input.context, `${input.connection.channel}: ${input.connection.displayName}`);
  await input.repo.setSessionConversation(input.session, created.id);
  return { conversationId: created.id, created: true };
}
