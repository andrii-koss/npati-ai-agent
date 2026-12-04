import type { FastifyReply } from "fastify";
import type { ChatStreamSend } from "./chat-stream-route-types";

export function chatStreamResponse(reply: FastifyReply) {
  let sequence = 0;
  const send: ChatStreamSend = async (event, data) => {
    if (reply.raw.destroyed) return;
    sequence += 1;
    reply.raw.write(`id: ${sequence}\nevent: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  function open(onDisconnect?: () => void) {
    if (reply.sent) return;
    reply.hijack();
    reply.raw.writeHead(200, {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-cache, no-transform",
      "connection": "keep-alive",
      "x-accel-buffering": "no",
    });
    reply.raw.flushHeaders();
    const heartbeat = setInterval(() => {
      if (!reply.raw.destroyed) reply.raw.write(": heartbeat\n\n");
    }, 15_000);
    reply.raw.once("finish", () => clearInterval(heartbeat));
    reply.raw.once("close", () => {
      clearInterval(heartbeat);
      if (!reply.raw.writableEnded) onDisconnect?.();
    });
  }

  return { open, send };
}
