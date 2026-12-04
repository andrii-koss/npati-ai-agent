import { getChatMessagesWithProjectCards } from "./project-chat-cards";
import { registerConversationImportRoute } from "./conversation-import-route";
import { bulkDeleteSchema, collectBulkRecords, deleteBulkRecords, type BulkDeleteBody } from "./bulk-records";
import type { BusinessInput, BusinessToCompanyInput, CompanyAgentInput, CompanyInput, GoalInput, MemoryInput, OnboardingScenario, WorkspaceStore } from "@npati/workspace";
import { decodeGoalPageCursor, decodeMemoryPageCursor, MEMORY_CATEGORIES, type MemoryCategory, WorkspaceAccessError, WorkspaceNotFoundError } from "@npati/workspace";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { AuthenticationError, type AuthProvider } from "./auth";
import { isChatCapableModel } from "@npati/omniroute-adapter";
import type { AIPreferencesStore } from "./ai-preferences";
import { billingErrorBody, findBillingError } from "./billing/billing-service";

export function errorReply(reply: FastifyReply, error: unknown) {
  const billing = findBillingError(error);
  if (billing) return reply.code(billing.status).send({ error: billingErrorBody(billing) });
  if (error instanceof AuthenticationError) return reply.code(error.status).send({ error: { code: error.code, message: error.message } });
  if (error instanceof WorkspaceAccessError) return reply.code(403).send({ error: { code: error.code, message: error.message } });
  if (error instanceof WorkspaceNotFoundError) return reply.code(404).send({ error: { code: error.code, message: error.message } });
  const message = error instanceof Error ? error.message : "Workspace request failed";
  const status = /changed by another request/i.test(message) ? 409 : /required|invalid|must|circular|cannot be/i.test(message) ? 400 : 500;
  return reply.code(status).send({ error: { code: status === 409 ? "REVISION_CONFLICT" : status === 400 ? "INVALID_INPUT" : "WORKSPACE_ERROR", message } });
}

async function authorize(auth: AuthProvider, request: FastifyRequest, permission: 'workspace:read' | 'business:manage') {
  const context = await auth.authenticate(request);
  if (!context.permissions.includes(permission)) throw new WorkspaceAccessError(`Missing permission: ${permission}`);
  return context;
}

function revision(value: unknown) {
  if (!Number.isInteger(value) || Number(value) < 1) throw new Error("A valid expectedRevision is required");
  return Number(value);
}

function idempotencyKey(request: FastifyRequest) {
  const value = request.headers['idempotency-key'];
  if (typeof value !== 'string' || !/^[A-Za-z0-9._:-]{8,200}$/.test(value)) throw new Error('A valid Idempotency-Key header is required');
  return value;
}

export function registerWorkspaceRoutes(app: FastifyInstance, store: WorkspaceStore, auth: AuthProvider, aiPreferences?: AIPreferencesStore, lifecycle?: {
  beforeDeleteBusiness?(context: Awaited<ReturnType<AuthProvider["authenticate"]>>, businessId: string): Promise<void>;
  beforeDeleteCompany?(context: Awaited<ReturnType<AuthProvider["authenticate"]>>, companyId: string): Promise<void>;
  beforeDeleteConversation?(context: Awaited<ReturnType<AuthProvider["authenticate"]>>, businessId: string, conversationId: string): Promise<void>;
}) {
  registerConversationImportRoute(app, store, auth);
  async function validateAgentModels(context: Awaited<ReturnType<AuthProvider["authenticate"]>>, input: Partial<CompanyAgentInput>) {
    if (!aiPreferences) return;
    const requested = [input.modelId, input.fallbackModelId].filter((id): id is string => Boolean(id));
    if (!requested.length) return;
    const addedModels = (await aiPreferences.get(context)).addedModels;
    const allowed = new Set(addedModels.filter((model) => isChatCapableModel(model)).map((model) => model.id));
    const invalid = requested.find((id) => !allowed.has(id));
    if (invalid) {
      const nonChat = addedModels.find((m) => m.id === invalid);
      if (nonChat) {
        throw new Error(`Model ${invalid} does not support chat/coding inference interface`);
      }
      throw new Error("Agent model must come from the configured NPATI My Models library");
    }
  }
  app.get("/workspace/context", async (request, reply) => {
    try { return await store.overview(await authorize(auth, request, 'workspace:read')); } catch (error) { return errorReply(reply, error); }
  });
  app.put<{ Body: { businessId: string } }>("/workspace/current-business", async (request, reply) => {
    try { return await store.setCurrentBusiness(await authorize(auth, request, 'business:manage'), request.body.businessId); } catch (error) { return errorReply(reply, error); }
  });

  app.post<{ Body: { scenario?: OnboardingScenario } }>("/business-onboarding", async (request, reply) => {
    try {
      const context = await authorize(auth, request, "business:manage");
      const session = await store.startOnboarding(context, request.body?.scenario ?? "starting", { forceNew: true });
      return reply.code(201).send(session);
    } catch (error) { return errorReply(reply, error); }
  });

  app.get("/businesses", async (request, reply) => {
    try { return await store.listBusinesses(await authorize(auth, request, 'workspace:read')); } catch (error) { return errorReply(reply, error); }
  });
  app.post<{ Body: BusinessInput }>("/businesses", async (request, reply) => {
    try { return reply.code(201).send(await store.createBusiness(await authorize(auth, request, 'business:manage'), request.body)); } catch (error) { return errorReply(reply, error); }
  });
  app.get<{ Params: { businessId: string } }>("/businesses/:businessId", async (request, reply) => {
    try { return await store.getBusiness(await authorize(auth, request, 'workspace:read'), request.params.businessId); } catch (error) { return errorReply(reply, error); }
  });
  app.patch<{ Params: { businessId: string }; Body: Partial<BusinessInput> }>("/businesses/:businessId", async (request, reply) => {
    try { return await store.updateBusiness(await authorize(auth, request, 'business:manage'), request.params.businessId, request.body); } catch (error) { return errorReply(reply, error); }
  });
  app.delete<{ Params: { businessId: string } }>("/businesses/:businessId", async (request, reply) => {
    try {
      const context = await authorize(auth, request, "business:manage");
      await store.getBusiness(context, request.params.businessId);
      await lifecycle?.beforeDeleteBusiness?.(context, request.params.businessId);
      await store.deleteBusiness(context, request.params.businessId);
      return reply.code(204).send();
    } catch (error) { return errorReply(reply, error); }
  });

  app.post<{ Params: { businessId: string }; Body: BusinessToCompanyInput }>("/businesses/:businessId/convert-to-company", async (request, reply) => {
    try {
      const context = await authorize(auth, request, "business:manage");
      const key = idempotencyKey(request);
      const result = await store.convertBusinessToCompany(context, request.params.businessId, request.body ?? {}, key);
      return reply.code(result.created ? 201 : 200).send(result.company);
    } catch (error) { return errorReply(reply, error); }
  });


  app.get<{ Querystring: { limit?: string; cursor?: string } }>("/companies", async (request, reply) => {
    try {
      const limit = Number(request.query.limit ?? 20);
      const page = await store.listCompanies(await authorize(auth, request, "workspace:read"), limit, request.query.cursor);
      return { companies: page.items, pagination: { limit, nextCursor: page.nextCursor } };
    } catch (error) { return errorReply(reply, error); }
  });
  app.post<{ Body: CompanyInput }>("/companies", async (request, reply) => {
    try {
      return reply.code(201).send(await store.createCompany(await authorize(auth, request, "business:manage"), request.body, idempotencyKey(request)));
    } catch (error) { return errorReply(reply, error); }
  });
  app.get<{ Params: { companyId: string } }>("/companies/:companyId", async (request, reply) => {
    try { return await store.getCompany(await authorize(auth, request, "workspace:read"), request.params.companyId); }
    catch (error) { return errorReply(reply, error); }
  });
  app.patch<{ Params: { companyId: string }; Body: Partial<CompanyInput> & { expectedRevision: number } }>("/companies/:companyId", async (request, reply) => {
    try {
      const { expectedRevision, ...input } = request.body;
      return await store.updateCompany(await authorize(auth, request, "business:manage"), request.params.companyId, input, revision(expectedRevision));
    } catch (error) { return errorReply(reply, error); }
  });
  app.delete<{ Params: { companyId: string } }>("/companies/:companyId", async (request, reply) => {
    try {
      const context=await authorize(auth, request, "business:manage");
      await store.getCompany(context,request.params.companyId);
      await lifecycle?.beforeDeleteCompany?.(context,request.params.companyId);
      await store.deleteCompany(context, request.params.companyId);
      return reply.code(204).send();
    } catch (error) { return errorReply(reply, error); }
  });
  app.put<{ Params: { companyId: string }; Body: { agentId: string | null; expectedRevision: number } }>("/companies/:companyId/main-agent", async (request, reply) => {
    try {
      return await store.setCompanyMainAgent(await authorize(auth, request, "business:manage"), request.params.companyId, request.body.agentId, revision(request.body.expectedRevision));
    } catch (error) { return errorReply(reply, error); }
  });

  app.get<{ Params: { companyId: string }; Querystring: { limit?: string; cursor?: string } }>("/companies/:companyId/agents", async (request, reply) => {
    try {
      const limit = Number(request.query.limit ?? 50);
      const page = await store.listCompanyAgentsPage(await authorize(auth, request, "workspace:read"), request.params.companyId, limit, request.query.cursor);
      return { agents: page.items, pagination: { limit, nextCursor: page.nextCursor } };
    } catch (error) { return errorReply(reply, error); }
  });
  app.post<{ Params: { companyId: string }; Body: CompanyAgentInput }>("/companies/:companyId/agents", async (request, reply) => {
    try {
      const context = await authorize(auth, request, "business:manage");
      await validateAgentModels(context, request.body);
      return reply.code(201).send(await store.createCompanyAgent(context, request.params.companyId, request.body, idempotencyKey(request)));
    } catch (error) { return errorReply(reply, error); }
  });
  app.get<{ Params: { companyId: string; agentId: string } }>("/companies/:companyId/agents/:agentId", async (request, reply) => {
    try { return await store.getCompanyAgent(await authorize(auth, request, "workspace:read"), request.params.companyId, request.params.agentId); }
    catch (error) { return errorReply(reply, error); }
  });
  app.patch<{ Params: { companyId: string; agentId: string }; Body: Partial<CompanyAgentInput> & { expectedRevision: number } }>("/companies/:companyId/agents/:agentId", async (request, reply) => {
    try {
      const { expectedRevision, ...input } = request.body;
      const context = await authorize(auth, request, "business:manage");
      await validateAgentModels(context, input);
      return await store.updateCompanyAgent(context, request.params.companyId, request.params.agentId, input, revision(expectedRevision));
    } catch (error) { return errorReply(reply, error); }
  });
  app.delete<{ Params: { companyId: string; agentId: string }; Querystring: { expectedRevision?: string } }>("/companies/:companyId/agents/:agentId", async (request, reply) => {
    try {
      await store.deleteCompanyAgent(await authorize(auth, request, "business:manage"), request.params.companyId, request.params.agentId, revision(Number(request.query.expectedRevision)));
      return reply.code(204).send();
    } catch (error) { return errorReply(reply, error); }
  });

  app.get<{ Params: { companyId: string }; Querystring: { agentIds?: string } }>("/companies/:companyId/agent-edges", async (request, reply) => {
    try {
      const agentIds = request.query.agentIds?.split(",").filter(Boolean);
      if (agentIds && agentIds.length > 100) {
        return reply.code(400).send({
          error: {
            code: "AGENT_EDGE_LIMIT_EXCEEDED",
            message: "At most 100 agent IDs may be requested",
          },
        });
      }
      return await store.listCompanyAgentEdges(await authorize(auth, request, "workspace:read"), request.params.companyId, agentIds);
    } catch (error) { return errorReply(reply, error); }
  });
  app.put<{ Params: { companyId: string; agentId: string }; Body: { parentAgentId: string | null } }>("/companies/:companyId/agents/:agentId/parent", async (request, reply) => {
    try {
      return await store.setCompanyAgentParent(await authorize(auth, request, "business:manage"), request.params.companyId, request.params.agentId, request.body.parentAgentId);
    } catch (error) { return errorReply(reply, error); }
  });

  app.get("/goals", async (request, reply) => {
    try { return await store.listUserGoals(await auth.authenticate(request)); } catch (error) { return errorReply(reply, error); }
  });
  app.get<{ Querystring: Record<string, string | undefined> }>("/goals/page", async (request, reply) => {
    try {
      const context = await authorize(auth, request, "workspace:read");
      const { businessId, companyId, status, priority, search, cursor, workspace, select } = request.query;
      if (status !== undefined && status !== "active" && status !== "paused" && status !== "completed" && status !== "cancelled") {
        throw new Error("Invalid goal status filter");
      }
      if (priority && priority !== "1" && priority !== "2" && priority !== "3") throw new Error("Invalid goal priority filter");
      const filters: import("@npati/workspace").GoalPageQuery = {
        businessId, status, priority: priority ? Number(priority) : undefined, search: search?.trim(),
      };
      if (companyId) await store.getCompany(context, companyId);
      const scope = companyId ? { ...context, companyId } : context;
      const load = (after?: string, limit?: number) => store.listGoalPage(scope, {
        ...filters, limit, after: after ? decodeGoalPageCursor(after) : undefined,
      });
      if (select === "1") return await collectBulkRecords(async after => {
        const { goals, nextCursor } = await load(after, 100);
        return { records: goals.map(goal => ({ id: goal.id, ownerId: goal.businessId })), nextCursor };
      });
      const page = load(cursor);
      if (workspace !== "1" || cursor) return await page;
      const [data, overview] = await Promise.all([page, store.overview(context)]);
      return { ...data, overview };
    } catch (error) { return errorReply(reply, error); }
  });
  app.post<{ Body: BulkDeleteBody }>("/goals/bulk-delete", { schema: bulkDeleteSchema }, async (request, reply) => {
    try {
      const context = await authorize(auth, request, "business:manage");
      return await deleteBulkRecords(request.body.records, ({ id, ownerId }) => store.deleteGoal(context, ownerId, id));
    } catch (error) { return errorReply(reply, error); }
  });
  app.get<{ Params: { businessId: string } }>("/businesses/:businessId/goals", async (request, reply) => {
    try { return await store.listGoals(await auth.authenticate(request), request.params.businessId); } catch (error) { return errorReply(reply, error); }
  });
  app.post<{ Params: { businessId: string }; Body: GoalInput }>("/businesses/:businessId/goals", async (request, reply) => {
    try { return reply.code(201).send(await store.createGoal(await auth.authenticate(request), request.params.businessId, request.body)); } catch (error) { return errorReply(reply, error); }
  });
  app.post<{ Params: { companyId: string }; Body: GoalInput }>("/companies/:companyId/goals", async (request, reply) => {
    try {
      const context = await authorize(auth, request, "business:manage");
      if (typeof request.body?.title !== "string" || !request.body.title.trim()) throw new Error("Goal title is required");
      return reply.code(201).send(await store.createCompanyGoal(context, request.params.companyId, request.body));
    } catch (error) { return errorReply(reply, error); }
  });
  app.post<{ Params: { businessId: string; goalId: string } }>("/businesses/:businessId/goals/:goalId/link", async (request, reply) => {
    try { return await store.linkGoal(await auth.authenticate(request), request.params.businessId, request.params.goalId); } catch (error) { return errorReply(reply, error); }
  });
  app.patch<{ Params: { businessId: string; goalId: string }; Body: Partial<GoalInput> }>("/businesses/:businessId/goals/:goalId", async (request, reply) => {
    try { return await store.updateGoal(await auth.authenticate(request), request.params.businessId, request.params.goalId, request.body); } catch (error) { return errorReply(reply, error); }
  });
  app.delete<{ Params: { businessId: string; goalId: string } }>("/businesses/:businessId/goals/:goalId", async (request, reply) => {
    try { await store.deleteGoal(await auth.authenticate(request), request.params.businessId, request.params.goalId); return reply.code(204).send(); } catch (error) { return errorReply(reply, error); }
  });

  app.get<{ Querystring: { search?: string; limit?: string } }>("/memory", async (request, reply) => {
    try { return await store.listUserMemories(await auth.authenticate(request), request.query.search, Number(request.query.limit ?? 100)); } catch (error) { return errorReply(reply, error); }
  });
  app.get<{ Querystring: Record<string, string | undefined> }>("/memory/page", {
    schema: { querystring: { type: "object", properties: {
      businessId: { type: "string", minLength: 1 },
      companyId: { type: "string", minLength: 1 },
      category: { type: "string", enum: Object.keys(MEMORY_CATEGORIES) },
      search: { type: "string" },
      searchTypes: { type: "string", maxLength: 200 },
      cursor: { type: "string", maxLength: 512 },
      workspace: { type: "string" },
      select: { type: "string", enum: ["1"] },
    } } },
  }, async (request, reply) => {
    try {
      const context = await authorize(auth, request, "workspace:read");
      const { businessId, companyId, category, search, searchTypes, cursor, workspace, select } = request.query;
      if (companyId) await store.getCompany(context, companyId);
      const scope = companyId ? { ...context, companyId } : context;
      const load = (after?: string, limit?: number) => store.listMemoryPage(scope, {
        businessId, category: category as MemoryCategory | undefined, search: search?.trim(),
        searchTypes: searchTypes?.split(","), limit, after: after ? decodeMemoryPageCursor(after) : undefined,
      });
      if (select === "1") return await collectBulkRecords(async after => {
        const { items, nextCursor } = await load(after, 100);
        return { records: items.map(item => ({ id: item.id, ownerId: item.businessId })), nextCursor };
      });
      const page = load(cursor);
      if (workspace !== "1" || cursor) return await page;
      const [data, overview] = await Promise.all([page, store.overview(context)]);
      return { ...data, overview };
    } catch (error) { return errorReply(reply, error); }
  });
  app.post<{ Body: BulkDeleteBody }>("/memory/bulk-delete", { schema: bulkDeleteSchema }, async (request, reply) => {
    try {
      const context = await authorize(auth, request, "business:manage");
      return await deleteBulkRecords(request.body.records, ({ id, ownerId }) => store.deleteMemory(context, ownerId, id));
    } catch (error) { return errorReply(reply, error); }
  });
  app.get<{ Params: { businessId: string }; Querystring: { search?: string; limit?: string } }>("/businesses/:businessId/memory", async (request, reply) => {
    try { return await store.listMemory(await auth.authenticate(request), request.params.businessId, request.query.search, Number(request.query.limit ?? 100)); } catch (error) { return errorReply(reply, error); }
  });
  app.post<{ Params: { businessId: string }; Body: MemoryInput }>("/businesses/:businessId/memory", async (request, reply) => {
    try { return reply.code(201).send(await store.createMemory(await auth.authenticate(request), request.params.businessId, request.body)); } catch (error) { return errorReply(reply, error); }
  });
  app.post<{ Params: { companyId: string }; Body: MemoryInput }>("/companies/:companyId/memory", async (request, reply) => {
    try {
      const context = await authorize(auth, request, "business:manage");
      const { title, content, type } = request.body ?? {};
      if (typeof title !== "string" || !title.trim() || typeof content !== "string" || !content.trim() || typeof type !== "string" || !type.trim()) {
        throw new Error("Memory type, title and content are required");
      }
      return reply.code(201).send(await store.createCompanyMemory(context, request.params.companyId, request.body));
    } catch (error) { return errorReply(reply, error); }
  });
  app.post<{ Params: { businessId: string; memoryId: string } }>("/businesses/:businessId/memory/:memoryId/link", async (request, reply) => {
    try { return await store.linkMemory(await auth.authenticate(request), request.params.businessId, request.params.memoryId); } catch (error) { return errorReply(reply, error); }
  });
  app.patch<{ Params: { businessId: string; memoryId: string }; Body: Partial<MemoryInput> }>("/businesses/:businessId/memory/:memoryId", async (request, reply) => {
    try { return await store.updateMemory(await auth.authenticate(request), request.params.businessId, request.params.memoryId, request.body); } catch (error) { return errorReply(reply, error); }
  });
  app.delete<{ Params: { businessId: string; memoryId: string } }>("/businesses/:businessId/memory/:memoryId", async (request, reply) => {
    try { await store.deleteMemory(await auth.authenticate(request), request.params.businessId, request.params.memoryId); return reply.code(204).send(); } catch (error) { return errorReply(reply, error); }
  });

  app.get("/conversations", async (request, reply) => {
    try { reply.header("cache-control", "private, no-store"); return await store.listNeutralConversations(await auth.authenticate(request)); } catch (error) { return errorReply(reply, error); }
  });
  app.post<{ Body: { title?: string } }>("/conversations", async (request, reply) => {
    try { return reply.code(201).send(await store.createNeutralConversation(await auth.authenticate(request), request.body?.title ?? "New conversation")); } catch (error) { return errorReply(reply, error); }
  });
  app.get<{ Params: { conversationId: string } }>("/conversations/:conversationId", async (request, reply) => {
    try {
      reply.header("cache-control", "private, no-store");
      const context = await auth.authenticate(request);
      const conversation = await store.getNeutralConversation(context, request.params.conversationId);
      return {
        ...conversation,
        messages: await getChatMessagesWithProjectCards(store, context, request.params.conversationId, conversation.messages),
      };
    } catch (error) { return errorReply(reply, error); }
  });
  app.patch<{ Params: { conversationId: string }; Body: { title?: string } }>("/conversations/:conversationId", async (request, reply) => {
    try { return await store.updateNeutralConversation(await auth.authenticate(request), request.params.conversationId, request.body.title ?? "New conversation"); } catch (error) { return errorReply(reply, error); }
  });
  app.delete<{ Params: { conversationId: string } }>("/conversations/:conversationId", async (request, reply) => {
    try {
      const context = await auth.authenticate(request);
      await store.getNeutralConversation(context, request.params.conversationId);
      await lifecycle?.beforeDeleteConversation?.(context, "", request.params.conversationId);
      await store.deleteNeutralConversation(context, request.params.conversationId);
      return reply.code(204).send();
    } catch (error) {
      return errorReply(reply, error);
    }
  });

  // The sidebar lists every Business conversation; one request replaces one HTTP request per Business.
  app.get("/business-conversations", async (request, reply) => {
    try {
      reply.header("cache-control", "private, no-store");
      const context = await auth.authenticate(request);
      const businesses = await store.listUserBusinesses(context);
      const rows = await Promise.all(businesses.map(async (business) => (await store.listConversations(context, business.id))
        .map((conversation) => ({ ...conversation, businessId: business.id, businessName: business.name }))));
      return rows.flat();
    } catch (error) { return errorReply(reply, error); }
  });
  app.get<{ Params: { businessId: string } }>("/businesses/:businessId/conversations", async (request, reply) => {
    try { reply.header("cache-control", "private, no-store"); return await store.listConversations(await auth.authenticate(request), request.params.businessId); } catch (error) { return errorReply(reply, error); }
  });
  app.post<{ Params: { businessId: string }; Body: { title?: string } }>("/businesses/:businessId/conversations", async (request, reply) => {
    try { return reply.code(201).send(await store.createConversation(await auth.authenticate(request), request.params.businessId, request.body.title ?? "New conversation")); } catch (error) { return errorReply(reply, error); }
  });
  app.get<{ Params: { businessId: string; conversationId: string } }>("/businesses/:businessId/conversations/:conversationId", async (request, reply) => {
    try { reply.header("cache-control", "private, no-store"); return await store.getConversation(await auth.authenticate(request), request.params.businessId, request.params.conversationId); } catch (error) { return errorReply(reply, error); }
  });
  app.patch<{ Params: { businessId: string; conversationId: string }; Body: { title?: string } }>("/businesses/:businessId/conversations/:conversationId", async (request, reply) => {
    try { return await store.updateConversation(await auth.authenticate(request), request.params.businessId, request.params.conversationId, request.body.title ?? "New conversation"); } catch (error) { return errorReply(reply, error); }
  });
  app.delete<{ Params: { businessId: string; conversationId: string } }>("/businesses/:businessId/conversations/:conversationId", async (request, reply) => {
    try { const context=await auth.authenticate(request); await store.getConversation(context,request.params.businessId,request.params.conversationId); await lifecycle?.beforeDeleteConversation?.(context,request.params.businessId,request.params.conversationId); await store.deleteConversation(context, request.params.businessId, request.params.conversationId); return reply.code(204).send(); } catch (error) { return errorReply(reply, error); }
  });
}
