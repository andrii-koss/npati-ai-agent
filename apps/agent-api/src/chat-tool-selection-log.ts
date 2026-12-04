import type { FastifyBaseLogger } from "fastify";
import type { AIEngine, ChatRequest, ChatToolDefinition } from "@npati/omniroute-adapter";

/**
 * Diagnostics of the chat's tool selection: the configuration and each model step are logged only with
 * NPATI_TOOL_SELECTION_DIAGNOSTICS=true; the trace of each selected tool is always logged.
 */
export function createToolSelectionLog(log: FastifyBaseLogger) {
  function logToolSelectionConfiguration(request: ChatRequest, tools: ChatToolDefinition[], context: Record<string, unknown>) {
    if (process.env.NPATI_TOOL_SELECTION_DIAGNOSTICS !== "true") return;
    log.info({
      ...context,
      model: request.model,
      temperature: request.temperature,
      toolChoice: request.toolChoice ?? (tools.length ? "auto" : "none"),
      tools,
      systemMessages: request.messages.filter((message) => message.role === "system").map((message) => message.content),
    }, "Chat tool-selection diagnostic configuration");
  }

  function logToolModelStep(event: {
    step: number;
    tools: ChatToolDefinition[];
    toolChoice: NonNullable<ChatRequest["toolChoice"]>;
    result: Awaited<ReturnType<AIEngine["chat"]>>;
  }, context: Record<string, unknown>) {
    if (process.env.NPATI_TOOL_SELECTION_DIAGNOSTICS !== "true") return;
    log.info({
      ...context,
      agentLoopStep: event.step,
      toolsPassedToModel: event.tools,
      toolChoice: event.toolChoice,
      rawModelToolCalls: event.result.toolCalls ?? [],
      rawModelContent: event.result.content,
      finishReason: event.result.finishReason,
    }, "Chat tool-selection model step");
  }

  function logToolSelectionTrace(trace: { step: number; toolName: string; callId: string; status: string; error?: string }, context: Record<string, unknown>, message: string) {
    log.info({ ...context, toolSelection: trace }, message);
  }

  return { logToolSelectionConfiguration, logToolModelStep, logToolSelectionTrace };
}
