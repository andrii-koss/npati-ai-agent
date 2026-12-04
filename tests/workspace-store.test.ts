import { ContextBuilder } from "@npati/agent";
import type { HubClient } from "@npati/hub-connector";
import { defaultSkillRegistry } from "@npati/skills";
import { decodeGoalPageCursor, decodeMemoryPageCursor, InMemoryWorkspaceStore, WorkspaceAccessError, type AuthContext } from "@npati/workspace";
import { describe, expect, it } from "vitest";

const owner: AuthContext = { userId: "user-a", workspaceId: "workspace-a", permissions: ["owner"] };
const outsider: AuthContext = { userId: "user-b", workspaceId: "workspace-b", permissions: ["owner"] };
const hub: HubClient = {
  getConnections: async () => [{ provider: "wordpress", connected: false, status: "not_configured" }],
  getCapabilities: async () => [],
  createSocialDraft: async () => undefined,
  scheduleSocialPost: async () => undefined,
  createListing: async () => undefined,
  createWordPressDraft: async () => undefined,
  publishWordPressPost: async () => undefined,
  healthCheck: async () => ({ status: "not_configured" }),
};

describe("business workspace repository", () => {
  it("creates goals and memory through a company without changing the current business", async () => {
    const store = new InMemoryWorkspaceStore();
    const current = await store.createBusiness(owner, { name: "Current business" });
    const company = await store.createCompany(owner, { name: "Chat company" }, "chat-company-records");
    await expect(store.createCompanyGoal(owner, company.id, { title: " " })).rejects.toThrow("Goal title is required");
    expect((await store.getCompany(owner, company.id)).businessId).toBeUndefined();
    expect(await store.listBusinesses(owner)).toHaveLength(1);
    await expect(store.createCompanyGoal(outsider, company.id, { title: "Wrong company" })).rejects.toBeInstanceOf(WorkspaceAccessError);

    const [goal, memory] = await Promise.all([
      store.createCompanyGoal(owner, company.id, { title: "Reach 20 leads" }),
      store.createCompanyMemory(owner, company.id, { type: "business_fact", title: "Hours", content: "Open weekdays" }),
    ]);
    const linked = (await store.getCompany(owner, company.id)).businessId!;
    expect(goal.businessId).toBe(linked);
    expect(memory.businessId).toBe(linked);
    expect(await store.listBusinesses(owner)).toHaveLength(2);
    expect((await store.overview(owner)).currentBusiness?.id).toBe(current.id);
  });
  it("supports business CRUD and current business selection", async () => {
    const store = new InMemoryWorkspaceStore();
    const first = await store.createBusiness(owner, { name: "First", businessStage: "starting" });
    const second = await store.createBusiness(owner, { name: "Second", businessStage: "growing" });
    expect((await store.overview(owner)).currentBusiness?.id).toBe(second.id);
    await store.setCurrentBusiness(owner, second.id);
    expect((await store.overview(owner)).currentBusiness?.id).toBe(second.id);
    expect((await store.updateBusiness(owner, second.id, { niche: "Sustainable retail" })).niche).toBe("Sustainable retail");
    await store.deleteBusiness(owner, first.id);
    expect(await store.listBusinesses(owner)).toHaveLength(1);
  });

  it("keeps Business and Company separate with idempotent company creation", async () => {
    const store = new InMemoryWorkspaceStore();
    const business = await store.createBusiness(owner, { name: "Business idea" });
    const duplicate = await Promise.all(Array.from({ length: 20 }, () => store.createCompany(owner, {
      name: "AI Company", businessId: business.id, languages: ["uk"],
    }, "company-request-0001")));
    expect(new Set(duplicate.map((company) => company.id)).size).toBe(1);
    expect((await store.listCompanies(owner)).items).toHaveLength(1);
    expect(await store.listBusinesses(owner)).toEqual([business]);
    expect(duplicate[0]).toMatchObject({ businessId: business.id, revision: 1 });

    const manager = await store.createCompanyAgent(owner, duplicate[0]!.id, {
      name: "Manager", role: "Coordinator", modelId: "openai/test", fallbackModelId: "auto", tools: ["Web Search"],
    }, "agent-request-0001");
    const writer = await store.createCompanyAgent(owner, duplicate[0]!.id, { name: "Writer", role: "Writing" }, "agent-request-0002");
    await store.setCompanyAgentParent(owner, duplicate[0]!.id, writer.id, manager.id);
    await expect(store.setCompanyAgentParent(owner, duplicate[0]!.id, manager.id, writer.id)).rejects.toThrow("Circular");
    await expect(store.setCompanyAgentParent(owner, duplicate[0]!.id, writer.id, writer.id)).rejects.toThrow("own parent");
    const selected = await store.setCompanyMainAgent(owner, duplicate[0]!.id, manager.id, 1);
    expect(selected.mainAgentId).toBe(manager.id);
    expect(await store.listCompanyAgentEdges(owner, duplicate[0]!.id)).toHaveLength(1);
    await expect(store.getCompany(outsider, duplicate[0]!.id)).rejects.toBeInstanceOf(WorkspaceAccessError);
    await expect(store.updateCompany(owner, duplicate[0]!.id, { name: "Stale" }, 1)).rejects.toThrow("changed by another");
  });

  it("isolates business data by workspace and conversations by user", async () => {
    const store = new InMemoryWorkspaceStore();
    const business = await store.createBusiness(owner, { name: "Private business" });
    await expect(store.getBusiness(outsider, business.id)).rejects.toBeInstanceOf(WorkspaceAccessError);
    await expect(store.listGoals(outsider, business.id)).rejects.toBeInstanceOf(WorkspaceAccessError);
    await expect(store.listMemory(outsider, business.id)).rejects.toBeInstanceOf(WorkspaceAccessError);
    const conversation = await store.createConversation(owner, business.id, "Owner thread");
    await store.appendMessage(owner, business.id, conversation.id, "user", "Private message");
    // Business Profiles belong to their owner, like companies: a colleague in the same workspace cannot open them at all.
    const colleague = { ...owner, userId: "user-c" };
    await expect(store.getBusiness(colleague, business.id)).rejects.toBeInstanceOf(WorkspaceAccessError);
    await expect(store.listConversations(colleague, business.id)).rejects.toBeInstanceOf(WorkspaceAccessError);
    await expect(store.getConversation(colleague, business.id, conversation.id)).rejects.toBeInstanceOf(WorkspaceAccessError);
  });

  it("renames and deletes only the owner's conversation", async () => {
    const store = new InMemoryWorkspaceStore();
    const business = await store.createBusiness(owner, { name: "Conversation workspace" });
    const conversation = await store.createConversation(owner, business.id, "First title");
    await store.appendMessage(owner, business.id, conversation.id, "user", "Keep this private");
    expect((await store.updateConversation(owner, business.id, conversation.id, "Planning")).title).toBe("Planning");
    await expect(store.updateConversation({ ...owner, userId: "user-c" }, business.id, conversation.id, "No access")).rejects.toBeInstanceOf(WorkspaceAccessError);
    expect(await store.deleteConversation(owner, business.id, conversation.id)).toBe(true);
    expect(await store.listConversations(owner, business.id)).toEqual([]);
  });

  it("paginates newest goals across owned businesses and keeps counts independent of the filters", async () => {
    const store = new InMemoryWorkspaceStore();
    const first = await store.createBusiness(owner, { name: "First business" });
    const second = await store.createBusiness(owner, { name: "Second business" });
    const colleague = { ...owner, userId: "user-c" };
    const privateBusiness = await store.createBusiness(colleague, { name: "Colleague's business" });
    await store.createGoal(colleague, privateBusiness.id, { title: "Private goal" });
    const goals = await Promise.all(Array.from({ length: 13 }, (_, index) => store.createGoal(owner,
      index % 2 ? first.id : second.id,
      { title: `Goal ${index}`, status: index === 0 ? "paused" : "active", priority: index === 0 ? 1 : 2 },
    )));
    const ordered = [...goals].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
    const start = await store.listGoalPage(owner, {});
    expect(start.goals).toEqual(ordered.slice(0, 10));
    expect(start.counts).toEqual({ total: 13, active: 12, paused: 1, completed: 0, highPriority: 1 });
    const next = await store.listGoalPage(owner, { after: decodeGoalPageCursor(start.nextCursor!) });
    expect(next).toEqual({ goals: ordered.slice(10), counts: null, nextCursor: null });
    const filtered = await store.listGoalPage(owner, { status: "paused", priority: 1, search: "GOAL 0" });
    expect(filtered.goals).toEqual([goals[0]]);
    expect(filtered.counts).toEqual(start.counts);
    await expect(store.listGoalPage(owner, { businessId: privateBusiness.id })).rejects.toBeInstanceOf(WorkspaceAccessError);
  });

  it("paginates memory across owned businesses and counts all records in each tab", async () => {
    const store = new InMemoryWorkspaceStore();
    const first = await store.createBusiness(owner, { name: "First business" });
    const second = await store.createBusiness(owner, { name: "Second business" });
    const colleague = { ...owner, userId: "user-c" };
    const privateBusiness = await store.createBusiness(colleague, { name: "Colleague's business" });
    await store.createMemory(colleague, privateBusiness.id, { type: "brand", title: "Private", content: "Private note" });
    const items = await Promise.all(Array.from({ length: 13 }, (_, index) => store.createMemory(owner,
      index % 2 ? first.id : second.id,
      { type: index === 0 ? "channel" : "business_fact", title: `Memory ${index}`, content: "Note" },
    )));
    const ordered = [...items].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || b.id.localeCompare(a.id));
    const page = await store.listMemoryPage(owner, {});
    expect(page.items).toEqual(ordered.slice(0, 10));
    expect(page.counts).toEqual({ all: 13, facts: 12, audience: 1, brand: 0, decisions: 0, product: 0, other: 0 });
    const next = await store.listMemoryPage(owner, { after: decodeMemoryPageCursor(page.nextCursor!) });
    expect(next).toEqual({ items: ordered.slice(10), counts: null, nextCursor: null });
    const filtered = await store.listMemoryPage(owner, { category: "audience", search: "localized label", searchTypes: ["channel"] });
    expect(filtered.items).toEqual([items[0]]);
    expect(filtered.counts).toEqual(page.counts);
    await expect(store.listMemoryPage(owner, { businessId: privateBusiness.id })).rejects.toBeInstanceOf(WorkspaceAccessError);
  });

  it("persists goals and memory while rejecting secrets", async () => {
    const store = new InMemoryWorkspaceStore();
    const business = await store.createBusiness(owner, { name: "Commerce Lab" });
    const goal = await store.createGoal(owner, business.id, { title: "Reach 20 qualified leads", priority: 1 });
    expect((await store.updateGoal(owner, business.id, goal.id, { status: "completed" })).status).toBe("completed");
    const memory = await store.createMemory(owner, business.id, { type: "audience", title: "Primary audience", content: "Independent retailers" });
    expect(await store.listMemory(owner, business.id, "retail")).toMatchObject([{ id: memory.id }]);
    await expect(store.createMemory(owner, business.id, { type: "other", title: "Credential", content: "sk-1234567890abcdefghijkl" })).rejects.toThrow(/Secrets/);
    await store.deleteMemory(owner, business.id, memory.id);
    expect(await store.listMemory(owner, business.id)).toEqual([]);
  });

  it("builds bounded business context", async () => {
    const store = new InMemoryWorkspaceStore();
    const business = await store.createBusiness(owner, { name: "Growth Shop", businessStage: "growing" });
    for (let index = 0; index < 7; index += 1) await store.createGoal(owner, business.id, { title: "Goal " + index, status: "active", priority: index });
    await store.createGoal(owner, business.id, { title: "Old goal", status: "completed" });
    await store.createMemory(owner, business.id, { type: "audience", title: "Audience", content: "Local makers and creators" });
    const builder = new ContextBuilder({ store, hub, skills: defaultSkillRegistry, getAIContext: async () => ({ mode: "automatic", model: "auto" }) });
    const context = await builder.build(owner, business.id, "How do I grow with local creators?");
    expect(context.business?.id).toBe(business.id);
    expect(context.goals).toHaveLength(5);
    expect(context.goals.every((goal) => goal.status === "active")).toBe(true);
    expect(context.memory[0]?.content).toContain("creators");
    expect(context.selectedSkill?.id).toBe("business-growth");
    expect(context.connections[0]).toMatchObject({ provider: "wordpress", connected: false });
    expect(context.ai).toEqual({ mode: "automatic", model: "auto" });
  });

  it("persists draft onboarding progress and activates only after confirmation", async () => {
    const store = new InMemoryWorkspaceStore();
    let session = await store.startOnboarding(owner, "seller");
    expect((await store.overview(owner)).currentBusiness).toBeNull();
    expect(await store.listBusinesses(owner)).toEqual([]);
    session = await store.advanceOnboarding(owner, session.id, { value: "A handmade oak chair", businessPatch: { productsServicesSummary: "A handmade oak chair", audienceSummary: "Home owners" } });
    expect(session.business.productsServicesSummary).toBe("A handmade oak chair");
    session = await store.setOnboardingStatus(owner, session.id, "paused");
    expect((await store.getOnboarding(owner))?.status).toBe("paused");
    session = await store.setOnboardingStatus(owner, session.id, "active");
    session = await store.advanceOnboarding(owner, session.id, { value: "Make the first 100 sales." });
    expect(session.status).toBe("awaiting_confirmation");
    await store.completeOnboarding(owner, session.id);
    expect((await store.overview(owner)).currentBusiness).toMatchObject({ activationStatus: "active", productsServicesSummary: "A handmade oak chair" });
    expect(await store.getOnboarding(owner)).toBeNull();
  });

  it("isolates onboarding sessions between workspaces", async () => {
    const store = new InMemoryWorkspaceStore();
    const session = await store.startOnboarding(owner, "starting");
    expect(await store.getOnboarding(outsider)).toBeNull();
    await expect(store.advanceOnboarding(outsider, session.id, { value: "Foreign answer" })).rejects.toBeInstanceOf(WorkspaceAccessError);
  });
  it("paginates large Company agent sets without duplicate records", async () => {
    const store = new InMemoryWorkspaceStore();
    const company = await store.createCompany(owner, { name: "Large Company" }, "large-company-001");
    await Promise.all(Array.from({ length: 75 }, (_, index) => store.createCompanyAgent(owner, company.id,
      { name: `Agent ${index}`, role: "Worker", sortOrder: index }, `large-agent-${String(index).padStart(4, "0")}`)));
    const ids = new Set<string>();
    let cursor: string | undefined;
    do {
      const page = await store.listCompanyAgentsPage(owner, company.id, 20, cursor);
      page.items.forEach((agent) => ids.add(agent.id));
      cursor = page.nextCursor ?? undefined;
    } while (cursor);
    expect(ids.size).toBe(75);
  });

});

describe("skill registry", () => {
  it("selects startup, growth, and selling skills", () => {
    expect(defaultSkillRegistry.list().map((skill) => skill.id)).toEqual(["competitor-analysis", "web-research", "business-startup", "business-growth", "sell-product"]);
    expect(defaultSkillRegistry.select({ userMessage: "Analyze my competitors" })?.id).toBe("competitor-analysis");
    expect(defaultSkillRegistry.select({ userMessage: "Analyze https://example.com" })?.id).toBe("web-research");
    expect(defaultSkillRegistry.select({ userMessage: "help me start a business" })?.id).toBe("business-startup");
    expect(defaultSkillRegistry.select({ userMessage: "grow my customer base", businessStage: "growing" })?.id).toBe("business-growth");
    expect(defaultSkillRegistry.select({ userMessage: "I want to sell this product" })?.id).toBe("sell-product");
  });
});
