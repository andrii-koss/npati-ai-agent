import type { ChatProgressEvent } from "./ResearchProgress";
import { reportBillingError } from "./billing/billing-api";
import type { ChatAttachmentInput } from "./ChatAttachments";
import type { CodeChatSession } from "./code-inbox-client";
import { publishStreamedDevelopment } from "./chat-development-progress-events";
import { spreadsheetProgressStatuses, spreadsheetProgressSteps } from "@npati/shared";

const progressTypes = new Set(["search_started", "search_results_received", "source_discovered", "page_fetch_started", "page_fetch_completed", "page_fetch_failed", "action_started", "action_completed", "project_progress", "research_completed", "final_generation_started", "final_generation_completed", "final_generation_failed"]);
/** Routing metadata uses the same wire channel but is not a presentation event. */
export function isChatProgressEvent(value: unknown): value is ChatProgressEvent {
  if (!value || typeof value !== "object") return false;
  const event = value as Record<string, unknown>;
  if (event.type === "spreadsheet_progress") {
    return typeof event.timestamp === "string" && typeof event.title === "string"
      && spreadsheetProgressSteps.some(step => step === event.step)
      && spreadsheetProgressStatuses.some(status => status === event.status);
  }
  if (typeof event.type !== "string" || !progressTypes.has(event.type)) return false;
  return ["timestamp", "query", "url", "domain", "title", "error", "stage", "status", "framework"].every(key => event[key] === undefined || typeof event[key] === "string")
    && ["resultCount", "sourceCount", "pageCount"].every(key => event[key] === undefined || typeof event[key] === "number" && Number.isFinite(event[key]));
}
type StreamEnvelope<T> =
  | { event: "progress"; data: ChatProgressEvent }
  | { event: "delta"; data: { delta: string } }
  | { event: "code_session"; data: CodeChatSession }
  | { event: "code_inbox"; data: { sessionId: string; revision: number } }
  | { event: "result"; data: T }
  | { event: "error"; data: { error?: { code?: string; message?: string } } };

function parseBlock<T>(block: string): StreamEnvelope<T> | null {
  let event = "";
  const data: string[] = [];
  for (const line of block.split("\n")) {
    if (line.startsWith("event:")) event = line.slice(6).trim();
    if (line.startsWith("data:")) data.push(line.slice(5).trimStart());
  }
  if (!event || data.length === 0) return null;
  try {
    const payload = JSON.parse(data.join("\n"));
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;
    if (event === "delta" && typeof payload.delta !== "string") return null;
    if (event === "code_session" && !["companyId", "projectId", "sessionId"].every(key => typeof payload[key] === "string")) return null;
    if (event === "code_inbox" && (typeof payload.sessionId !== "string" || !Number.isFinite(payload.revision))) return null;
    return { event, data: payload } as StreamEnvelope<T>;
  } catch { return null; }
}

export async function streamChat<T>(
  body: {
    message: string;
    conversationId?: string;
    attachments?: ChatAttachmentInput[];
    contextType?: "none" | "business" | "company" | "project";
    businessId?: string;
    companyId?: string;
    projectId?: string;
    noMemory?: boolean;
    ephemeral?: boolean;
    streamId?:string;
    mode?: "chat" | "code";
  },
  onProgress: (event: ChatProgressEvent) => void,
  options: { onDelta?: (delta:string)=>void; signal?:AbortSignal;
    onCodeSession?: (session: CodeChatSession) => void;
    onCodeInbox?: (sessionId: string, revision: number) => void;
    onCompanyCreated?: (company: { id: string; name: string }) => void;
    /** The server created a new conversation for this message; sent before any reply text. */
    onConversation?: (conversationId: string) => void } = {},
): Promise<T> {
  const token = localStorage.getItem("npati_agent_access_token");
  const headers: Record<string, string> = {
    "content-type": "application/json",
    accept: "text/event-stream",
    ...(token ? { authorization: `Bearer ${token}` } : {}),
  };
  const response = await fetch("/api/chat/stream", {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    signal: options.signal,
  });
  if (response.status === 401) {
    window.dispatchEvent(new Event("npati:unauthorized"));
  }
  if (!response.ok) {
    const payload = await response.json().catch(() => null) as { error?: { code?: string; message?: string } } | null;
    reportBillingError(payload); // credits used up / plan limit: opens the Credits dialog
    const error = new Error(payload?.error?.message ?? `Request failed with HTTP ${response.status}`);
    Object.assign(error, { code: payload?.error?.code, status: response.status });
    throw error;
  }
  if (!response.body) throw new Error("The server did not provide a chat event stream.");

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let result: T | undefined;
  const emitProgress = (data: unknown) => {
    const event = data as { type?: unknown; conversationId?: unknown; companyId?: unknown; companyName?: unknown } | null;
    if (event?.type === "conversation_started" && typeof event.conversationId === "string") { options.onConversation?.(event.conversationId); return; }
    if (event?.type === "company_created" && typeof event.companyId === "string" && typeof event.companyName === "string") {
      options.onCompanyCreated?.({ id: event.companyId, name: event.companyName });
      return;
    }
    if (isChatProgressEvent(data)) { onProgress(data); return; }
    publishStreamedDevelopment(data, body.conversationId ?? null);
  };
  while (true) {
    const { value, done } = await reader.read();
    buffer += decoder.decode(value, { stream: !done }).replace(/\r\n/g, "\n");
    const blocks = buffer.split("\n\n");
    buffer = blocks.pop() ?? "";
    for (const block of blocks) {
      const envelope = parseBlock<T>(block);
      if (!envelope) continue;
      if (envelope.event === "progress") emitProgress(envelope.data);
      if (envelope.event === "delta") options.onDelta?.(envelope.data.delta);
      if (envelope.event === "code_session") options.onCodeSession?.(envelope.data);
      if (envelope.event === "code_inbox") options.onCodeInbox?.(envelope.data.sessionId, envelope.data.revision);
      if (envelope.event === "result") result = envelope.data;
      if (envelope.event === "error") {
        reportBillingError(envelope.data);
        const error = new Error(envelope.data.error?.message ?? "The agent stream failed.");
        Object.assign(error, { code: envelope.data.error?.code });
        throw error;
      }
    }
    if (done) break;
  }
  if(buffer.trim()){
    const envelope=parseBlock<T>(buffer);
    if(envelope?.event==="progress")emitProgress(envelope.data);
    if(envelope?.event==="delta")options.onDelta?.(envelope.data.delta);
    if(envelope?.event==="code_session")options.onCodeSession?.(envelope.data);
    if(envelope?.event==="code_inbox")options.onCodeInbox?.(envelope.data.sessionId,envelope.data.revision);
    if(envelope?.event==="result")result=envelope.data;
    if(envelope?.event==="error")throw new Error(envelope.data.error?.message??"The agent stream failed.");
  }
  if (result === undefined) throw new Error("The agent stream ended before returning a response.");
  return result;
}

export async function cancelChatStream(streamId:string){
  const token=localStorage.getItem("npati_agent_access_token");
  try{
    const response=await fetch("/api/chat/streams/"+encodeURIComponent(streamId)+"/cancel",{method:"POST",headers:{...(token?{authorization:`Bearer ${token}`}:{})},keepalive:true});
    const payload=await response.json().catch(()=>null) as {cancelled?:boolean}|null;
    return response.ok&&payload?.cancelled===true;
  }catch{return false;}
}
