import type { ChatStreamSend } from "./chat-stream-route-types";
import { conversationTitle } from "./chat-intent-helpers";
import type { ChatStreamRouteDeps } from "./chat-stream-route-types";
import type { FastifyReply } from "fastify";
import type { AuthContext } from "@npati/workspace";
import type { ChatStreamBody } from "./chat-stream-route-types";
import type { NoMemoryEvaluationResult } from "./ephemeral-no-memory-and-rtk";
import { chatStreamResponse } from "./chat-stream-response";
/** Persist clarification as the actual conversation turn before ending its SSE response. */
export function chatStreamClarification(workspaceStore: ChatStreamRouteDeps["workspaceStore"], auth: AuthContext, reply: FastifyReply, body: ChatStreamBody, message: () => string, memoryPolicy: NoMemoryEvaluationResult) {
    return async (question: string, send?: ChatStreamSend) => {
        let write = send;
        if (!write) {
            const stream = chatStreamResponse(reply);
            stream.open();
            write = stream.send;
        }
        let conversationId: string | undefined;
        if (memoryPolicy.writeAllowed) {
            const conversation = body.conversationId
                ? (await workspaceStore.getNeutralConversation(auth, body.conversationId)).conversation
                : await workspaceStore.createNeutralConversation(auth, conversationTitle(message()));
            if (!body.conversationId)
                await write("progress", { type: "conversation_started", conversationId: conversation.id });
            await workspaceStore.appendNeutralMessage(auth, conversation.id, "user", message());
            await workspaceStore.appendNeutralMessage(auth, conversation.id, "assistant", question);
            conversationId = conversation.id;
        }
        await write("delta", { delta: question });
        await write("result", { message: question, suggestedActions: [], conversationId });
        reply.raw.end();
    };
}
/** Resolve the same conversation for every consumer of this turn. */
export async function chatStreamConversation(workspaceStore: ChatStreamRouteDeps["workspaceStore"], auth: AuthContext, body: ChatStreamBody, message: string, writeAllowed: boolean, send: ChatStreamSend) {
    if (!writeAllowed)
        return undefined;
    if (body.conversationId)
        return (await workspaceStore.getNeutralConversation(auth, body.conversationId)).conversation;
    const created = await workspaceStore.createNeutralConversation(auth, conversationTitle(message));
    await send("progress", { type: "conversation_started", conversationId: created.id });
    return created;
}
