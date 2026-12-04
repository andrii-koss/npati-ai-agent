import { randomBytes } from "node:crypto";
import type { FastifyInstance, FastifyRequest } from "fastify";
import type { AuthContext } from "@npati/workspace";
import type { ChatStreamBody } from "./chat-stream-route-types";

/**
 * Messaging channels (Telegram, WhatsApp, Slack, Discord, email) run a chat turn through the same /chat/stream route as
 * the web chat, so a bot can do everything the chat does (create and edit websites, apps and games, research, company
 * work) and shows the same limit notices.
 *
 * The turn is an in-process request (app.inject). Its account is the one the messaging route already authorized for
 * the connection: a single-use random key, kept only in this process for a few seconds, names it. The key never leaves
 * the process, a request from the network cannot present one that exists, and an unknown key changes nothing: the
 * route then authenticates the request as usual.
 */
export const MESSAGING_TURN_HEADER = "x-npati-messaging-turn";
const TURN_TTL_MS = 30_000;
const pendingTurns = new Map<string, { context: AuthContext; expiresAt: number }>();

function sweep(now: number) {
  for (const [key, turn] of pendingTurns) if (turn.expiresAt <= now) pendingTurns.delete(key);
}

/** The account of an in-process messaging turn, consumed once; null for every other request. */
export function consumeMessagingTurn(request: Pick<FastifyRequest, "headers" | "raw">): AuthContext | null {
  const key = request.headers[MESSAGING_TURN_HEADER];
  if (typeof key !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(key)) return null;
  const turn = pendingTurns.get(key);
  if (!turn) return null;
  pendingTurns.delete(key);
  // app.inject requests come from the loopback address; anything else never carries a valid key anyway.
  if (request.raw.socket?.remoteAddress !== "127.0.0.1") return null;
  return turn.expiresAt > Date.now() ? turn.context : null;
}

export interface ChatTurnOutcome {
  /** The `result` event of the chat stream (the same object the web chat renders). */
  result: Record<string, unknown> | null;
  /** The `error` event, or the JSON error of a request the route refused before streaming. */
  error: { code?: string; message?: string; status?: number } | null;
}

function parseEvent(block: string): { event: string; data: unknown } | null {
  let event = "message";
  const data: string[] = [];
  for (const line of block.split("\n")) {
    if (line.startsWith(":")) continue;
    if (line.startsWith("event:")) event = line.slice(6).trim();
    else if (line.startsWith("data:")) data.push(line.slice(5).trimStart());
  }
  if (!data.length) return null;
  try { return { event, data: JSON.parse(data.join("\n")) }; } catch { return null; }
}

async function readAll(stream: AsyncIterable<Buffer | string>): Promise<string> {
  let text = "";
  for await (const chunk of stream) text += typeof chunk === "string" ? chunk : chunk.toString("utf8");
  return text;
}

/** Runs one chat turn for an authorized messaging account and collects what the web chat would show. */
export async function runMessagingChatTurn(
  app: Pick<FastifyInstance, "inject">,
  context: AuthContext,
  body: ChatStreamBody,
  options: { signal?: AbortSignal; onDelta?: (chunk: string) => void; onEvent?: (event: string, data: unknown) => void } = {},
): Promise<ChatTurnOutcome> {
  const now = Date.now();
  sweep(now);
  const key = randomBytes(32).toString("base64url");
  pendingTurns.set(key, { context, expiresAt: now + TURN_TTL_MS });
  try {
    const response = await app.inject({
      method: "POST",
      url: "/chat/stream",
      headers: { "content-type": "application/json", [MESSAGING_TURN_HEADER]: key },
      payload: JSON.stringify(body),
      payloadAsStream: true,
      ...(options.signal ? { signal: options.signal } : {}),
    });
    const stream = response.stream() as AsyncIterable<Buffer | string>;
    if (!String(response.headers["content-type"] ?? "").includes("text/event-stream")) {
      const text = await readAll(stream);
      let parsed: { error?: { code?: string; message?: string } } | null = null;
      try { parsed = JSON.parse(text); } catch { /* not JSON */ }
      return { result: null, error: { status: response.statusCode, code: parsed?.error?.code, message: parsed?.error?.message ?? text.slice(0, 500) } };
    }
    let buffer = "";
    const outcome: ChatTurnOutcome = { result: null, error: null };
    const handle = (block: string) => {
      const parsed = parseEvent(block);
      if (!parsed) return;
      const data = parsed.data as Record<string, unknown>;
      if (parsed.event === "delta" && typeof data?.delta === "string") options.onDelta?.(data.delta);
      else if (parsed.event === "result") outcome.result = data;
      else if (parsed.event === "error") outcome.error = (data?.error as ChatTurnOutcome["error"]) ?? { message: "The request failed." };
      // Other events ("code_session": development started, "progress") let a channel tell the person what happens.
      else options.onEvent?.(parsed.event, data);
    };
    for await (const chunk of stream) {
      buffer += (typeof chunk === "string" ? chunk : chunk.toString("utf8")).replace(/\r\n/g, "\n");
      let end: number;
      while ((end = buffer.indexOf("\n\n")) >= 0) {
        handle(buffer.slice(0, end));
        buffer = buffer.slice(end + 2);
      }
    }
    if (buffer.trim()) handle(buffer);
    return outcome;
  } finally {
    pendingTurns.delete(key);
  }
}

/** A link to the project a turn created or changed, for channels that cannot show the chat's project card. */
export function projectLinkFromResult(result: Record<string, unknown> | null, webOrigin: string | undefined): string | null {
  if (!result || !webOrigin) return null;
  const active = result.activeContext as { contextType?: string; companyId?: string | null; projectId?: string | null } | undefined;
  const workedOnProject = Boolean(result.projectCard || result.projectAction || result.routed === "code_runner" || result.routed === "code_project_batch");
  if (!workedOnProject || active?.contextType !== "project" || !active.companyId || !active.projectId) return null;
  const base = webOrigin.replace(/\/+$/, "");
  return `${base}/projects/${encodeURIComponent(active.companyId)}/${encodeURIComponent(active.projectId)}`;
}
