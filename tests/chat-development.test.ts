import Fastify from "fastify";
import { afterEach, describe, expect, it, vi } from "vitest";
import { InMemoryWorkspaceStore, WorkspaceNotFoundError, type AuthContext } from "@npati/workspace";
import { DEVELOPMENT_PROCESS_SETTINGS_KEY, planChatDevelopment, requestsDevelopmentRestore, type CompanyChatLanguage, type DevelopmentProcess } from "@npati/shared";
import { FeatureFlagService } from "../apps/agent-api/src/feature-flags";
import { ProjectService } from "../apps/agent-api/src/project-service";
import { CodeService } from "../apps/agent-api/src/code-service";
import { CodeSessionRunExecutor, type CodeSessionRunPort } from "../apps/agent-api/src/code-session-run-executor";
import { CodeRunCancellationRegistry } from "../apps/agent-api/src/code-run-cancellation";
import { CodeBackgroundRunRegistry } from "../apps/agent-api/src/code-background-run-registry";
import { CodeRunQueue } from "../apps/agent-api/src/code-run-queue";
import { CodeRunRateLimiter } from "../apps/agent-api/src/code-run-rate-limit";
import { createCodeRunAdmission, type CodeRunPlanLimit } from "../apps/agent-api/src/code-run-admission";
import { finishCodeChatWebsite } from "../apps/agent-api/src/code-chat-website";
import { ChatDevelopmentService } from "../apps/agent-api/src/chat-development-service";
import { registerChatDevelopmentRoutes } from "../apps/agent-api/src/chat-development-routes";
import { ProjectTerminalEventsRepository } from "../apps/agent-api/src/project-terminal-events";
import { getChatMessagesWithProjectCards, getLatestChatProjectCard } from "../apps/agent-api/src/project-chat-cards";
import { BillingPolicyError } from "../apps/agent-api/src/billing/billing-service";
import { billingPolicyCopy } from "../apps/agent-api/src/chat-billing-policy-i18n";
import { registerChatStreamRoutes } from "../apps/agent-api/src/chat-stream-routes";
import { registerProjectRoutes } from "../apps/agent-api/src/project-routes";
import { resolveCodeRunQueueLimits } from "../apps/agent-api/src/code-run-queue";
import { ActiveContextResolver } from "../apps/agent-api/src/active-context-resolver";
import { chatProjectCreationReply, runChatProjectCreation } from "../apps/agent-api/src/chat-project-creation";
const owner: AuthContext = { userId: "owner", workspaceId: "ws-owner", permissions: ["workspace:write", "business:manage"] };
const bulk = "Масово створи мені сайт для компанії, блог, мобільний додаток і CRM";
const shutdown: Array<() => Promise<unknown>> = [];
afterEach(async () => { await Promise.all(shutdown.splice(0).map(close => close())); });
async function fixture(maxConcurrentPerUser = 4, plan?: CodeRunPlanLimit) {
  const store = new InMemoryWorkspaceStore(); const company = await store.createCompany(owner, { name: "Company" }, "company");
  const projects = new ProjectService(store); const flags = new FeatureFlagService(store, { record: async () => ({}) } as never, { enabledByDefault: true });
  const code = new CodeService(store, projects, { readFile: async () => ({ content: JSON.stringify({ scripts: { build: "next build" } }) }) } as never, undefined, undefined, undefined, flags);
  const cancellation = new CodeRunCancellationRegistry(); const background = new CodeBackgroundRunRegistry();
  const queue = new CodeRunQueue({ maxConcurrentPerUser, maxConcurrentPerCompany: 5 });
  const controls = new Map<string, { input: Parameters<CodeSessionRunPort["run"]>[0]; finish(result: unknown): void }>();
  const starts: string[] = [];
  const runner: CodeSessionRunPort = { run: input => new Promise(resolve => {
    starts.push(input.session.projectId);
    controls.set(input.session.projectId, { input, finish: resolve });
    input.signal.addEventListener("abort", () => resolve({ status: "cancelled", runId: input.runId }), { once: true });
  }) };
  const executor = new CodeSessionRunExecutor({ runner, control: cancellation, resolveVerificationTools: async () => ["build"],
    afterRun: (input, result) => finishCodeChatWebsite(input, result, {
      getProject: (ctx, c, p) => projects.get(ctx, c, p),
      startPreview: async (ctx, c, p) => { await projects.updatePreview(ctx, c, p, { previewUrl: "https://preview.test/" + p, lastBuildStatus: "ready", status: "ready" }); return { status: "running", previewUrl: "https://preview.test/" + p }; },
      markFailed: (ctx, c, p) => projects.updatePreview(ctx, c, p, { lastBuildStatus: "failed", status: "failed" }),
    }),
  });
  const prepare = async (ctx: AuthContext, project: Awaited<ReturnType<ProjectService["get"]>>, framework: string) => projects.updatePreview(ctx, project.companyId, project.id, { framework });
  const previews = new Set<string>();
  const preview = {
    buildProject: vi.fn(async (_ctx: AuthContext, _companyId: string, _projectId: string, onStage?: (stage: "dependencies" | "build") => void, options?: {dependenciesOnly?:boolean}) => { onStage?.("dependencies"); if(!options?.dependenciesOnly)onStage?.("build"); }),
    startPreview: vi.fn(async (ctx: AuthContext, companyId: string, projectId: string) => { previews.add(projectId); await projects.updatePreview(ctx, companyId, projectId, { lastBuildStatus: "ready", previewUrl: "https://preview.test/" + projectId }); return { status: "running", previewUrl: "https://preview.test/" + projectId }; }),
    getSession: (projectId: string) => previews.has(projectId) ? { status: "running" } : undefined,
  };
  const ports = { terminalEvents: new ProjectTerminalEventsRepository(projects), store, projects, flags, code, executor, cancellation, background, preview: preview as never,
    admission: createCodeRunAdmission(queue, new CodeRunRateLimiter(), () => plan),
    preparer: { prepareCodingWebsite: (ctx: AuthContext, p: Awaited<ReturnType<ProjectService["get"]>>, _message: string, framework: string) => prepare(ctx, p, framework), prepareCodingMobile: (ctx: AuthContext, p: Awaited<ReturnType<ProjectService["get"]>>) => prepare(ctx, p, "Expo") }, log: { warn: vi.fn() } };
  const service = new ChatDevelopmentService(ports); shutdown.push(() => service.close());
  const start = (message = bulk, requestId = "request-1", conversationId?: string) => service.start(owner, { companyId: company.id, message, requestId, conversationId });
  const finish = (projectId: string, verified = true) => {
    const run = controls.get(projectId)!;
    run.finish({ runId: run.input.runId, status: "completed", summary: { verification: { status: verified ? "passed" : "failed", requestedTools: ["build"] } } });
  };
  return { store, company, projects, flags, code, controls, starts, service, start, finish, ports, preview, queue };
}

const monthlyRunLimit = "You have used all 30 Npati Code runs of your plan this month. Upgrade your plan or wait until 2026-12-01.";
const creationRequests = {
  en: "Create a simple personal blog for me with separate pages for the articles.",
  uk: "Створіть мені простий блог для мене, ще один.",
  ru: "Создайте для меня простой личный блог со страницами для отдельных статей.",
  de: "Erstelle mir bitte einen einfachen persönlichen Blog mit einer Seite für jeden Artikel.",
  fr: "Créez un blog personnel simple pour moi, avec une page distincte pour chaque article.",
  es: "Crea un blog personal sencillo para mí con una página distinta para cada artículo.",
  it: "Crea un blog personale semplice per me, con una pagina distinta per ogni articolo.",
  pl: "Stwórz dla mnie prosty blog osobisty z osobną stroną dla każdego artykułu.",
  pt: "Crie um blogue pessoal simples para mim com uma página diferente para cada artigo.",
  nl: "Maak voor mij een eenvoudige persoonlijke blog met een aparte pagina voor elk artikel.",
  tr: "Benim için her makaleye ayrı bir sayfa içeren basit bir kişisel blog oluştur.",
  zh: "请为我创建一个简单的个人博客，每篇文章都应有独立页面。",
  ja: "記事ごとに個別のページがある、シンプルな個人ブログを作ってください。",
  ko: "각 글에 별도 페이지가 있는 간단한 개인 블로그를 만들어 주세요.",
  ar: "أنشئ لي مدونة شخصية بسيطة تحتوي على صفحة مستقلة لكل مقال.",
  hi: "मेरे लिए एक सरल निजी ब्लॉग बनाएँ, जिसमें हर लेख का अलग पेज हो।",
} satisfies Record<CompanyChatLanguage, string>;

it.each(Object.keys(creationRequests) as CompanyChatLanguage[])("saves one monthly run-limit notice in the creation request's language (%s)", async language => {
  const f = await fixture();
  const create = vi.spyOn(f.projects, "create");
  vi.spyOn(f.ports.admission, "admit").mockRejectedValueOnce(new BillingPolicyError(monthlyRunLimit, 429, "CODE_RUN_PLAN_LIMIT"));
  const started = await f.service.start(owner, { companyId: f.company.id, message: creationRequests[language], requestId: "quota", serverTargets: [{ name: "Blog", kind: "blog", framework: "Astro" }] });
  await f.service.waitForCompletion(owner, [started.processes[0]!.id]);
  expect(f.starts).toHaveLength(0);
  expect(create).not.toHaveBeenCalled();
  expect((await f.projects.catalog(owner, {})).projects).toEqual([]);
  const { messages } = await f.store.getNeutralConversation(owner, started.conversationId!);
  const replies = messages.filter(message => message.role === "assistant");
  expect(replies).toHaveLength(1);
  const notice = replies[0]?.content ?? "";
  expect(notice).toContain(`**${billingPolicyCopy[language].CODE_RUN_PLAN_LIMIT[0]}**`);
  expect(notice).toContain(new Intl.NumberFormat(language).format(30));
  expect(notice).toContain(new Intl.DateTimeFormat(language, { dateStyle: "long", timeZone: "UTC" }).format(new Date("2026-12-01T00:00:00Z")));
  expect(notice).toContain("](/settings/billing)");
  expect(notice).not.toContain(monthlyRunLimit);
  const [process] = await f.service.list(owner);
  expect(process).toMatchObject({ status: "failed", responseLanguage: language, resultMessageId: replies[0]?.id });
  expect(process?.detail).toBeUndefined();
  expect(process?.projectId).toBeUndefined();
  expect(process?.sessionId).toBeUndefined();
  expect(process?.progress?.at(-1)).toMatchObject({ errorCode: "CODE_RUN_PLAN_LIMIT" });
});

it("creates only the admitted project when two chats compete for the last monthly run", async () => {
  const claimedSessions: string[] = [];
  const plan: CodeRunPlanLimit = {
    assert: vi.fn(async () => {}),
    claim: async ticket => {
      if (claimedSessions.length) throw new BillingPolicyError(monthlyRunLimit, 429, "CODE_RUN_PLAN_LIMIT");
      claimedSessions.push(ticket.sessionId);
    },
  };
  const f = await fixture(4, plan);
  const existing = await f.projects.create(owner, f.company.id, { name: "Existing site", type: "code_project" }, "existing");
  const create = vi.spyOn(f.projects, "create");
  const chats = await Promise.all([
    f.service.start(owner, { companyId: f.company.id, message: creationRequests.uk, requestId: "first-chat", serverTargets: [{ name: "Blog", kind: "blog", framework: "Astro" }] }),
    f.service.start(owner, { companyId: f.company.id, message: creationRequests.uk, requestId: "second-chat", serverTargets: [{ name: "New Site", kind: "website", framework: "HTML/CSS" }] }),
  ]);
  await vi.waitFor(() => expect(f.starts).toHaveLength(1));
  f.finish(f.starts[0]!);
  await f.service.waitForCompletion(owner, chats.flatMap(chat => chat.processes.map(process => process.id)));
  const chatStates = (await Promise.all(chats.map(chat => f.service.listForChat(owner, chat.conversationId)))).flat();
  const [complete] = chatStates.filter(process => process.status === "completed");
  const [denied] = chatStates.filter(process => process.status === "failed");
  expect(complete).toMatchObject({ sessionId: claimedSessions[0], projectId: f.starts[0] });
  expect(denied).toMatchObject({ status: "failed", resultMessageId: expect.any(String) });
  expect(denied?.projectId).toBeUndefined();
  expect(create).toHaveBeenCalledTimes(1);
  expect((await f.projects.catalog(owner, {})).projects.map(project => project.id).sort()).toEqual([existing.project.id, f.starts[0]].sort());
  expect(f.queue.canAdmit({ userId: owner.userId, companyId: f.company.id })).toBe(true);
});

it("keeps a refused creation batch out of the catalog and returns the saved limit notice", async () => {
  const f = await fixture();
  vi.spyOn(f.ports.admission, "admit").mockRejectedValue(new BillingPolicyError(monthlyRunLimit, 429, "CODE_RUN_PLAN_LIMIT"));
  const run = await runChatProjectCreation({ service: f.service, ctx: owner, companyId: f.company.id, message: bulk, requestId: "batch-limit",
    signal: new AbortController().signal, progress: async () => {} });
  const reply = await chatProjectCreationReply(f.store, owner, run, f.company.id);
  expect(reply.message).toContain(billingPolicyCopy.uk.CODE_RUN_PLAN_LIMIT[0]);
  expect(reply).toMatchObject({ activeContext: { contextType: "company", projectId: null } });
  expect(run.processes).toHaveLength(4);
  expect((await f.projects.catalog(owner, {})).projects).toEqual([]);
});

it.each([false, true])("creates a single-site chat stream project only with admission (allowed: %s)", async allowed => {
  const claim = vi.fn<CodeRunPlanLimit["claim"]>(async () => {});
  const f = await fixture(4, { claim, assert: async () => {
    if (!allowed) throw new BillingPolicyError(monthlyRunLimit, 429, "CODE_RUN_PLAN_LIMIT");
  } });
  const app = Fastify();
  shutdown.push(() => app.close());
  const authProvider = { authenticate: async () => ({ ...owner, permissions: [...owner.permissions, "workspace:read"] }) };
  const orchestrator = { prepareCodingWebsite: vi.fn(f.ports.preparer.prepareCodingWebsite) };
  const create = vi.spyOn(f.projects, "create");
  const execute = vi.fn(async () => ({ terminalStatus: "completed", result: { status: "completed", message: "**Сайт готовий.**" } }));
  registerChatStreamRoutes(app, {
    authProvider, codeRunAdmission: f.ports.admission, codeRunQueueLimits: resolveCodeRunQueueLimits(), codeService: f.code,
    workspaceStore: f.store, activeContextResolver: new ActiveContextResolver(f.store), activeChatStreams: new Map(), featureFlagService: f.flags,
    projectOrchestrator: orchestrator, projectService: f.projects, projectPreviewService: f.preview,
    codeBackgroundRuns: f.ports.background, codeRunCancellation: f.ports.cancellation,
    codeSessionInbox: { isEnabled: async () => false, settled: async () => {} }, codeSessionRunExecutor: { execute },
    marketplace: { marketplace: async () => ({ overview: { connectedProviders: 1 } }) },
  } as never);
  registerProjectRoutes(app, f.projects, authProvider as never);
  const conversation = await f.store.createNeutralConversation(owner, "Website");
  const response = await app.inject({ method: "POST", url: "/chat/stream", payload: { message: "Створи сайт для блогу на Astro", companyId: f.company.id, conversationId: conversation.id } });
  expect(response.statusCode).toBe(200);
  const notice = allowed ? "**Сайт готовий.**" : billingPolicyCopy.uk.CODE_RUN_PLAN_LIMIT[0];
  expect(response.body).toContain(notice);
  const { messages } = await f.store.getNeutralConversation(owner, conversation.id);
  expect(messages.filter(message => message.role === "assistant")).toEqual([expect.objectContaining({ content: expect.stringContaining(notice) })]);
  const expectedRuns = allowed ? 1 : 0;
  expect(create).toHaveBeenCalledTimes(expectedRuns);
  expect(orchestrator.prepareCodingWebsite).toHaveBeenCalledTimes(expectedRuns);
  expect(claim).toHaveBeenCalledTimes(expectedRuns);
  expect(execute).toHaveBeenCalledTimes(expectedRuns);
  if (allowed) expect(await f.code.getSession(owner, f.company.id, claim.mock.calls[0]![0].sessionId)).toBeDefined();
  const catalog = await app.inject({ method: "GET", url: "/projects/catalog" });
  expect(catalog.statusCode).toBe(200);
  expect(catalog.json().projects).toHaveLength(expectedRuns);
});

it("localizes an old English run-limit reply in the chat's history", async () => {
  const f = await fixture();
  const { id } = await f.store.createNeutralConversation(owner, "Blog");
  await f.store.appendNeutralMessage(owner, id, "user", creationRequests.uk);
  const reply = await f.store.appendNeutralMessage(owner, id, "assistant", monthlyRunLimit);
  await f.store.setUserSetting(owner, DEVELOPMENT_PROCESS_SETTINGS_KEY, [{ conversationId: id, status: "failed", resultMessageId: reply.id, responseLanguage: "uk" }], 0);
  const { messages } = await f.store.getNeutralConversation(owner, id);
  const history = await getChatMessagesWithProjectCards(f.store, owner, id, messages);
  expect(history[1]?.content).toContain("Місячний ліміт запусків Npati Code вичерпано.");
  expect(history[1]?.content).toContain("1 грудня 2026");
  expect(history[1]?.content).not.toContain(monthlyRunLimit);
});

it.each(["old", "direct", "purged"] as const)("shows the original project deletion date in chat when available (%s)", async deletion => {
  const f = await fixture();
  const { project } = await f.projects.create(owner, f.company.id, { name: "Simple Blog", type: "code_project" }, "blog");
  const { id } = await f.store.createNeutralConversation(owner, project.name);
  const createdAt = "2026-11-15T09:29:20.000Z";
  await f.store.setUserSetting(owner, DEVELOPMENT_PROCESS_SETTINGS_KEY, [{ id: "blog", companyId: f.company.id,
    projectId: deletion === "old" ? "previously-deleted" : project.id, parentConversationId: id, conversationId: id,
    name: project.name, framework: "Astro", status: "completed", hidden: false, createdAt, updatedAt: createdAt }], 0);
  const softDeletedAt = deletion === "purged" ? (await f.store.softDeleteProject(owner, f.company.id, project.id)).deletedAt : undefined;
  const start = Date.now();
  if (deletion !== "old") await f.projects.delete(owner, f.company.id, project.id);

  const [process] = await f.service.listForChat(owner, id);
  expect(process).toMatchObject({ projectDeleted: true });
  if (deletion === "direct") {
    const actual = Date.parse(process?.projectDeletedAt ?? "");
    expect(actual).toBeGreaterThanOrEqual(start);
    expect(actual).toBeLessThanOrEqual(Date.now());
  } else expect(process?.projectDeletedAt).toBe(softDeletedAt);
});

it("publishes a completed Astro project only when its reply and ready card are saved", async () => {
  const f = await fixture();
  const started = await f.start("Create a blog with Astro");
  const conversationId = started.conversationId!;
  const processId = started.processes[0]!.id;
  await vi.waitFor(() => expect(f.starts).toHaveLength(1));
  const append = f.store.appendNeutralMessage.bind(f.store);
  let releaseReply!: () => void;
  const savingReply = new Promise<void>(resolve => { releaseReply = resolve; });
  const appendMessage = vi.spyOn(f.store, "appendNeutralMessage").mockImplementation(async (...args) => {
    if (args[2] === "assistant") await savingReply;
    return append(...args);
  });
  const writes = vi.spyOn(f.store, "setUserSetting");
  f.finish(f.starts[0]!);
  try {
    await vi.waitFor(() => expect(appendMessage).toHaveBeenCalledWith(owner, conversationId, "assistant", expect.any(String)));
    expect((await f.service.listForChat(owner, conversationId))[0]?.status).toBe("running");
  } finally { releaseReply(); }
  await f.service.waitForCompletion(owner, [processId]);

  const { messages } = await f.store.getNeutralConversation(owner, conversationId);
  const reply = messages.find(message => message.role === "assistant");
  expect(reply).toBeDefined();
  const firstCompleted = writes.mock.calls.flatMap(([, key, value]) => key === DEVELOPMENT_PROCESS_SETTINGS_KEY ? value as DevelopmentProcess[] : [])
    .find(process => process.id === processId && process.status === "completed");
  expect(firstCompleted).toMatchObject({ resultMessageId: reply!.id, previewUrl: expect.stringContaining(f.starts[0]!),
    progress: expect.arrayContaining([expect.objectContaining({ stage: "completed", tool: "code.verification" })]) });
  expect(await getLatestChatProjectCard(f.store, owner, conversationId)).toMatchObject({ status: "completed", framework: "Astro", lastBuildStatus: "ready" });
});

it("carries an attached photo into the newly created site before the runner starts", async () => {
  const f = await fixture();
  const createFile = vi.fn(async () => ({}) as never);
  const persist = vi.fn(async () => [{ id: "image-id", kind: "image" as const, name: "hero.png" }]);
  const linkMessage = vi.fn(async () => undefined);
  const service = new ChatDevelopmentService({ ...f.ports, mediaWorkspace: { createFile, readFile: async () => ({}) as never }, chatFiles: { persist, linkMessage } });
  shutdown.push(() => service.close());
  const photo = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAAAElFTkSuQmCC";
  const started = await service.start(owner, { companyId: f.company.id, requestId: "create-with-photo", message: "Створи блог на Astro та додай це фото на фон.",
    serverTargets: [{ name: "Blog", kind: "blog", framework: "Astro" }], attachments: [{ kind: "image", name: "hero.png", mimeType: "image/png", dataBase64: photo }] });
  await vi.waitFor(() => expect(f.controls.size).toBe(1));
  const [projectId, run] = [...f.controls][0]!;
  expect(createFile).toHaveBeenCalledWith(owner, f.company.id, projectId, expect.stringMatching(/^public\/assets\/chat\/[^/]+\.png$/u), Buffer.from(photo, "base64"));
  expect(run.input.extraSystemPromptLines?.join("\n")).toContain("hero.png");
  expect(linkMessage).toHaveBeenCalledOnce();
  expect((await f.store.getNeutralConversation(owner, started.conversationId!)).messages[0]?.content).toContain("[[npati-attachment:image:image-id:hero.png]]");
  f.finish(projectId);
  await service.waitForCompletion(owner, [started.processes[0]!.id]);
});
describe("durable coding activity", () => {
  // V6 step 17: an edit asked in a chat where the site was not created recorded no steps, so the chat showed only the answer.
  it("gives a chat that edits a project made elsewhere its own process and records that run's steps there", async () => {
    const f = await fixture();
    const { project } = await f.projects.create(owner, f.company.id, { name: "Made elsewhere", type: "website" }, "made-elsewhere");
    const chat = (await f.store.createNeutralConversation(owner, "Edit chat")).id;
    const first = await f.service.ensureChatProcess(owner, { companyId: f.company.id, projectId: project.id, conversationId: chat, sessionId: "session-edit" });
    expect(await f.service.ensureChatProcess(owner, { companyId: f.company.id, projectId: project.id, conversationId: chat, sessionId: "session-edit" })).toBe(first);
    await f.service.recordActivity(owner, f.company.id, "session-edit", chat, { id: "step-1", runId: "code-run-edit-1", stage: "agent", title: "Read index.html", at: new Date().toISOString(), status: "completed" });
    const own = (await f.service.list(owner)).find(process => process.id === first)!;
    expect(own).toMatchObject({ conversationId: chat, projectId: project.id, sessionId: "session-edit" });
    expect(own.progress?.map(event => event.id)).toEqual(["step-1"]);
    expect((await f.service.listForChat(owner, chat)).some(process => process.id === first)).toBe(true);
  });

  // V6 step 18: the API was killed seconds after a chat edit started; no step was recorded, and the chat showed only the
  // request with no outcome. The run belongs to the chat from its start.
  it("shows a run the chat asked for even before any of its steps was recorded", async () => {
    const f = await fixture();
    const { project } = await f.projects.create(owner, f.company.id, { name: "Crash site", type: "website" }, "crash-site");
    const chat = (await f.store.createNeutralConversation(owner, "Crash chat")).id;
    const processId = await f.service.ensureChatProcess(owner, { companyId: f.company.id, projectId: project.id, conversationId: chat, sessionId: "session-crash" });
    await f.store.createCodeRunState({ runId: "code-run-crash-1", workspaceId: owner.workspaceId, companyId: f.company.id, projectId: project.id, sessionId: "session-crash", owner: "runner", leaseMs: 60_000, now: new Date() });
    const shown = (await f.service.listForChat(owner, chat)).find(process => process.id === processId)!;
    expect(shown.runId).toBe("code-run-crash-1");
    expect(shown.status).toBe("running");
  });

  it("discovers a live inbox run behind another chat's idle binding without reading its replay", async () => {
    const f = await fixture();
    await f.start("Create a Next.js website");
    await vi.waitFor(() => expect(f.controls.size).toBe(1));
    const process = (await f.service.list(owner))[0]!;
    f.finish(process.projectId!);
    await vi.waitFor(async () => expect((await f.service.list(owner))[0]?.status).toBe("completed"));
    const setting = await f.store.getUserSetting(owner, "chat-development-processes:v1");
    await f.store.setUserSetting(owner, "chat-development-processes:v1", [{ ...process, requestId: "binding", status: "idle", hidden: true }], setting!.revision);
    await f.store.createCodeRunState({ runId: "live-inbox", workspaceId: owner.workspaceId, companyId: f.company.id, projectId: process.projectId!, sessionId: process.sessionId!, owner: "worker", leaseMs: 60000, now: new Date() });
    const replay = vi.spyOn(f.store, "listReplayBundleSteps");
    const history = vi.spyOn(f.store, "getNeutralConversation");
    expect((await f.service.listForChat(owner, "another-chat")).find(p => p.id === process.id)).toMatchObject({ status: "running", runId: "live-inbox" });
    expect(replay).not.toHaveBeenCalled();
    expect(history).not.toHaveBeenCalled();
  });
  it("does not hydrate unrelated idle or approval histories when opening a chat", async () => {
    const f = await fixture();
    const now = new Date().toISOString();
    const entry = (id: string, conversationId: string, status: string) => ({
      id, requestId: id, companyId: f.company.id, conversationId, parentConversationId: conversationId,
      name: id, framework: "HTML/CSS", status, hidden: true, createdAt: now, updatedAt: now,
    });
    await f.store.setUserSetting(owner, "chat-development-processes:v1", [
      entry("own-idle", "opened-chat", "idle"),
      entry("own-approval", "opened-chat", "awaiting_approval"),
      ...Array.from({ length: 100 }, (_, i) => entry("other-idle-" + i, "other-chat-" + i, "idle")),
      entry("other-approval", "other-chat", "awaiting_approval"),
    ], 0);
    const projected = await f.service.listForChat(owner, "opened-chat");
    expect(projected.map(p => p.id).sort()).toEqual(["own-approval", "own-idle"]);
    expect(await f.service.listForChat(owner)).toEqual([]);
  });
  it("shares concurrent projections for the same owner without multiplying database reads", async () => {
    const f = await fixture();
    const reads = vi.spyOn(f.store,"getUserSetting");
    await Promise.all([f.service.list(owner),f.service.list(owner),f.service.list(owner)]);
    expect(reads.mock.calls.filter(([,key])=>key==="chat-development-processes:v1")).toHaveLength(1);
  });
  it("adds the original request language to the coding prompt rather than the English orchestration wrapper", async () => {
    const f=await fixture();await f.start("\u0421\u0442\u0432\u043e\u0440\u0438 \u0442\u0435\u0441\u0442\u043e\u0432\u0438\u0439 \u0441\u0430\u0439\u0442 \u043d\u0430 Next.js, \u0437\u0430\u043f\u0443\u0441\u0442\u0438 build \u0456 Live Preview");
    await vi.waitFor(()=>expect(f.controls.size).toBe(1));
    const process=(await f.service.list(owner))[0]!;expect(process.responseLanguage).toBe("uk");expect(f.controls.get(process.projectId!)!.input.prompt).toContain("Reply entirely in Ukrainian");expect(f.controls.get(process.projectId!)!.input.prompt).toContain("2-4 concise sentences");
  });
  it("shows a database created during the run with its block at once, not only after the final reply", async () => {
    const f = await fixture(); await f.start("Create a minimal website and a database"); await vi.waitFor(() => expect(f.controls.size).toBe(1));
    const process = (await f.service.list(owner))[0]!;
    const announced = await f.store.appendNeutralMessage(owner, process.conversationId!, "assistant", "Database created");
    const { saveChatDatabaseCard } = await import("../apps/agent-api/src/project-chat-cards");
    await saveChatDatabaseCard(f.store, owner, process.conversationId!, announced.id, { id: "db-1", name: "minimal-site-db", companyId: process.companyId, projectId: process.projectId, engine: "PostgreSQL", status: "ready" });
    const live = (await f.service.list(owner))[0]!;
    expect(["queued", "preparing", "running"]).toContain(live.status);
    expect(live.conversationMessages).toEqual(expect.arrayContaining([expect.objectContaining({ id: announced.id, role: "assistant", databaseCard: expect.objectContaining({ id: "db-1", name: "minimal-site-db" }) })]));
  });
  it("projects accepted queue messages and real replies from existing inbox and replay after refresh",async()=>{
    const f=await fixture();await f.start("Create a Next.js website");await vi.waitFor(()=>expect(f.controls.size).toBe(1));const process=(await f.service.list(owner))[0]!;
    const inbox={isEnabled:async()=>true,transact:async()=>({state:{messages:[{id:"queued",authorId:owner.userId,text:"Please change the footer to green",status:"admitted",runId:"queued-run",createdAt:new Date().toISOString()},{id:"foreign",authorId:"other",text:"foreign",status:"admitted",runId:"foreign-run",createdAt:new Date().toISOString()}]}})};
    vi.spyOn(f.store,"getReplayBundle").mockImplementation(async(_company,run)=>run==="queued-run" ? {id:"bundle"} as never : null);
    vi.spyOn(f.store,"listReplayBundleSteps").mockResolvedValue([{kind:"model_step",createdAt:new Date(),payload:{response:{content:"Changed the footer to green.",toolCalls:[]}}}] as never);
    const reader=new ChatDevelopmentService({...f.ports,inbox:inbox as never});
    const first=(await reader.list(owner))[0]!.conversationMessages!;expect(first.map(item=>item.role)).toEqual(["user","assistant"]);expect(first[1]?.content).toBe("Changed the footer to green.");
    expect((await reader.list(owner))[0]!.conversationMessages!.map(item=>item.id)).toEqual(first.map(item=>item.id));expect(JSON.stringify(first)).not.toContain("foreign");await reader.close();
  });
  it("stores the child user before execution, recovers operation updates and appends the true result", async () => {
    const f = await fixture(); const request = "Create a website on Next.js";
    const started = await f.start(request); await vi.waitFor(() => expect(f.controls.size).toBe(1));
    const process = (await f.service.list(owner))[0]!; const before = await f.store.getNeutralConversation(owner,process.conversationId!);
    expect(before.messages[0]).toMatchObject({role:"user",content:request});
    const callback = f.controls.get(process.projectId!)!.input.onActivity!;
    const event = {id: process.runId + ":build-call",runId:process.runId,stage:"tool",title:"Build",at:new Date().toISOString(),command:"npm run build token=secret",status:"running" as const};
    await callback(event); await callback({...event,status:"completed",result:JSON.stringify({stdout:"built password=p",exitCode:0,tests:{passed:24,failed:0,skipped:0,total:24}})});
    await new Promise(resolve => setTimeout(resolve, 1_100));
    const restored = new ChatDevelopmentService(f.ports);
    const progress = (await restored.list(owner))[0]!.progress!.filter(x=>x.id===event.id);
    expect(progress).toHaveLength(1);expect(progress[0]).toMatchObject({status:"completed",command:"npm run build token=[REDACTED]",exitCode:0,tests:{passed:24,total:24}});expect(progress[0]?.stdout).toContain("password=[REDACTED]");
    await f.service.recordActivity({...owner,userId:"other"},f.company.id,process.sessionId!,process.conversationId,event);
    expect((await f.service.list(owner))[0]!.progress!.filter(x=>x.id===event.id)).toHaveLength(1);
    f.controls.get(process.projectId!)!.finish({status:"completed",runId:process.runId,message:"Implemented the requested storefront.",summary:{verification:{status:"passed",requestedTools:["build"]}}});
    await vi.waitFor(async () => expect((await f.store.getNeutralConversation(owner,process.conversationId!)).messages.at(-1)?.content).toBe("Implemented the requested storefront.\n\n> **Assumptions for this brief request:** a basic working website. Generated names, copy and business details you did not provide are examples to replace with your own data."));
    expect((await f.store.getNeutralConversation(owner,started.conversationId)).messages[0]?.role).toBe("user");
    await restored.close();
  });
});
describe("development request planning", () => {
  it("uses the authorized server decision for planning and project execution in any language", async () => {
    const f = await fixture();
    const app = Fastify();
    shutdown.push(() => app.close());
    const message = "写真家のポートフォリオを作ってください。";
    const targets = [{ name: "写真", kind: "website" as const, framework: "HTML/CSS" as const }];
    const resolveProjectIntent = vi.fn(async () => ({
      source: "semantic" as const, targets,
      decision: { intent: "CREATE_WEBSITE" as const, confidence: 0.99, isExecutableInStep5: true, executable: true, isProjectIntent: true, needsClarification: false },
    }));
    registerChatDevelopmentRoutes(app, { ...f.ports, auth: { authenticate: async () => owner }, resolveProjectIntent });
    const planned = await app.inject({ method: "POST", url: "/chat/development/plan", payload: { message, companyId: f.company.id } });
    expect(planned.statusCode, planned.body).toBe(200);
    expect(planned.json()).toEqual({ targets });
    expect(resolveProjectIntent).toHaveBeenLastCalledWith(owner, expect.objectContaining({ message }));
    const edit = await app.inject({ method: "POST", url: "/chat/development/plan", payload: {
      message: "Зміни H1 на «NPATI FastAPI E2E». Не створюй новий проєкт — редагуй цей самий проєкт.",
      companyId: f.company.id,
    } });
    expect(edit.statusCode, edit.body).toBe(200);
    expect(edit.json()).toEqual({ targets: [] });
    expect(resolveProjectIntent).toHaveBeenCalledTimes(1);
    const denied = await app.inject({ method: "POST", url: "/chat/development/plan", payload: { message, companyId: "foreign-company" } });
    expect(denied.statusCode).not.toBe(200);
    expect(resolveProjectIntent).toHaveBeenCalledTimes(1);
    const started = await app.inject({ method: "POST", url: "/chat/development/processes", payload: { message, companyId: f.company.id, requestId: "semantic-ja" } });
    expect(started.statusCode, started.body).toBe(200);
    expect(started.json().processes).toMatchObject([{ name: "写真", framework: "HTML/CSS" }]);
    await vi.waitFor(() => expect(f.controls.size).toBe(1));
    expect([...f.controls.values()][0]!.input.prompt).toContain(message);
  });
  it("routes the user's four projects and keeps a shop as one project", () => {
    expect(planChatDevelopment(bulk).map(t => t.kind)).toEqual(["website", "blog", "mobile_app", "crm"]);
    expect(planChatDevelopment("Створи тестовий сайт інтернет магазин на Next.js, запусти build і Live Preview.")).toEqual([{ kind: "store", name: "Online store", framework: "Next.js" }]);
    expect(planChatDevelopment("Change the header of my website")).toEqual([]);
    expect(planChatDevelopment("Run build and Live Preview for my website")).toEqual([]);
    expect(planChatDevelopment("Create a page in my website")).toEqual([]);
    expect(planChatDevelopment("Create a contact form on this website", "existing")).toEqual([]);
    expect(planChatDevelopment("Create a new website with a contact form", "existing")).toHaveLength(1);
    expect(planChatDevelopment("Create 4 websites")).toHaveLength(4);
    expect(() => planChatDevelopment("Create 5 websites")).toThrow("four");
    expect(planChatDevelopment("Зміни H1 на «NPATI FastAPI E2E», додай секцію. Не створюй новий проєкт — редагуй цей самий проєкт.")).toEqual([]);
    expect(requestsDevelopmentRestore("відкрий усі процеси розробки")).toBe(true);
  });
});
describe("chat development lifecycle with the real store, queue and executor", () => {
  it("opens a linked project chat directly even with older history, and reuses its replacement after deletion", async () => {
    const f = await fixture();
    const { project } = await f.projects.create(owner, f.company.id, { name: "Older project", type: "website" }, "older-project");
    const original = await f.store.createNeutralConversation(owner, "Original project chat");
    await f.store.appendNeutralMessage(owner, original.id, "user", "Keep the original project history");
    await f.service.ensureChatProcess(owner, {
      companyId: f.company.id, projectId: project.id, conversationId: original.id, sessionId: "older-project-session",
    });
    for (let index = 0; index < 60; index++) await f.store.createNeutralConversation(owner, `Newer chat ${index}`);
    const listChats = vi.spyOn(f.store, "listNeutralConversations");
    const createChat = vi.spyOn(f.store, "createNeutralConversation");
    const app = Fastify();
    registerChatDevelopmentRoutes(app, { ...f.ports, auth: { authenticate: async () => owner } });
    try {
      const open = async () => {
        const response = await app.inject({
          method: "POST", url: "/chat/development/project", payload: { companyId: f.company.id, projectId: project.id },
        });
        expect(response.statusCode, response.body).toBe(200);
        return new URL(response.json().url, "http://localhost").pathname;
      };
      expect(await open()).toBe(`/c/${original.id}`);
      expect((await f.store.getNeutralConversation(owner, original.id)).messages.map(message => message.content))
        .toContain("Keep the original project history");
      expect(listChats).not.toHaveBeenCalled();
      expect(createChat).not.toHaveBeenCalled();

      await f.store.deleteNeutralConversation(owner, original.id);
      const terminal = vi.spyOn(f.ports.terminalEvents, "list");
      const replacement = await open();
      expect(replacement).not.toBe(`/c/${original.id}`);
      const count = createChat.mock.calls.length;
      expect(count).toBe(1);
      expect(await open()).toBe(replacement);
      expect(createChat).toHaveBeenCalledTimes(count);
      expect(listChats).not.toHaveBeenCalled();
      const replacementId = replacement.slice(3);
      const opened = (await app.inject({ method: "GET", url: "/chat/open?conversationId=" + replacementId })).json();
      expect(opened.conversation.messages).toEqual([expect.objectContaining({ content: project.name, projectCard: expect.objectContaining({ projectId: project.id, sessionId: "older-project-session" }) })]);
      expect(opened.processes).toEqual([expect.objectContaining({ conversationId: replacementId, progress: [] })]);
      expect(terminal).not.toHaveBeenCalled();
    } finally { await app.close(); }
  });

  it("acknowledges early, starts four distinct sessions and verifies build before Preview", async () => {
    const f = await fixture(); const result = await f.start(bulk + "; websites use Next.js");
    expect(result.processes).toHaveLength(4);
    await vi.waitFor(() => expect(f.controls.size).toBe(4));
    const live = await f.service.list(owner);
    expect(new Set(live.map(p => p.projectId)).size).toBe(4);
    expect(new Set(live.map(p => p.sessionId)).size).toBe(4);
    expect(live.every(p => p.status === "running")).toBe(true);
    const parent = await f.store.getNeutralConversation(owner, result.conversationId!);
    expect(parent.messages.map(m => m.role)).toEqual(["user"]);
    for (const run of f.controls.values()) { expect(run.input.verificationTools).toEqual(["build"]); expect(run.input.forceVerification).toBe(true); expect(run.input.prompt).toContain("ONLY this project"); }
    live.forEach((p, i) => f.finish(p.projectId!, i !== 1));
    await vi.waitFor(async () => expect((await f.service.list(owner)).map(p => p.status)).toEqual(["completed", "failed", "completed", "completed"]));
    const projects = await f.projects.list(owner, f.company.id);
    expect(projects.find(p => p.type === "mobile_app")?.framework).toBe("Expo");
    expect(projects.filter(p => p.previewUrl)).toHaveLength(2); // Native source completion does not require a web Preview.
    expect(projects.find(p => p.type === "mobile_app")?.previewUrl).toBeFalsy();
    expect((await getLatestChatProjectCard(f.store, owner, live[0]!.conversationId!))?.sessionId).toBe(live[0]!.sessionId);
  });
  it("isolates stop and hide, preserves projects, and restores their chats after deletion", async () => {
    const f = await fixture(); const result = await f.start();
    await vi.waitFor(() => expect(f.controls.size).toBe(4));
    const live = await f.service.list(owner); const first = live[0]!;
    await f.service.hide(owner, first.id);
    expect((await f.service.list(owner)).find(p => p.id === first.id)?.hidden).toBe(true);
    expect(await f.projects.get(owner, f.company.id, first.projectId!)).toBeTruthy();
    expect(f.controls.get(first.projectId!)!.input.signal.aborted).toBe(false);
    await f.service.stop(owner, first.id);
    await vi.waitFor(async () => expect((await f.service.list(owner)).find(p => p.id === first.id)?.status).toBe("cancelled"));
    expect(live.slice(1).every(p => !f.controls.get(p.projectId!)!.input.signal.aborted)).toBe(true);
    live.slice(1).forEach(p => f.finish(p.projectId!));
    await vi.waitFor(async () => expect((await f.service.list(owner)).filter(p => p.status === "completed")).toHaveLength(3));
    await f.store.deleteNeutralConversation(owner, first.conversationId!);
    if (result.conversationId !== first.conversationId) {
      await f.store.deleteNeutralConversation(owner, result.conversationId!);
    }
    const recovered = await f.service.openProject(owner, f.company.id, first.projectId!);
    expect(recovered.url).toContain("project=" + first.projectId);
    const next = await f.service.list(owner);
    const restored = next.find(p => p.conversationId && recovered.url.startsWith("/c/" + p.conversationId + "?"))!;
    expect(restored.conversationId).not.toBe(first.conversationId);
    expect(restored).toMatchObject({ parentConversationId: restored.conversationId, progress: [], sessionId: first.sessionId });
    expect(next.find(p => p.id === first.id)?.conversationId).toBe(first.conversationId);
    expect((await getLatestChatProjectCard(f.store, owner, restored.conversationId!))?.projectId).toBe(first.projectId);
    expect((await f.service.restore(owner)).filter(p => !p.hidden)).toHaveLength(4);
    expect(await f.projects.list(owner, f.company.id)).toHaveLength(4);
  });
  it("keeps duplicate requests idempotent and refuses a fifth live project", async () => {
    const f = await fixture(); const [one, two] = await Promise.all([f.start(), f.start()]);
    expect(two.processes.map(p => p.id)).toEqual(one.processes.map(p => p.id));
    await expect(f.start("Create a blog", "second-request")).rejects.toMatchObject({ status: 409 });
    await vi.waitFor(() => expect(f.controls.size).toBe(4));
    expect(await f.projects.list(owner, f.company.id)).toHaveLength(4);
  });
  it("honours lower operator concurrency and cancels a queued project without starting it", async () => {
    const f = await fixture(1); await f.start();
    await vi.waitFor(() => expect(f.controls.size).toBe(1));
    await vi.waitFor(async () => expect((await f.service.list(owner)).filter(p => p.status === "queued")).toHaveLength(3));
    const queued = (await f.service.list(owner)).find(p => p.status === "queued")!;
    expect(queued.projectId).toBeUndefined();
    await f.service.stop(owner, queued.id);
    await vi.waitFor(async () => expect((await f.service.list(owner)).find(p => p.id === queued.id)?.status).toBe("cancelled"));
    expect(f.starts).toHaveLength(1);
  });
  it("checks permissions and company ownership before project creation", async () => {
    const f = await fixture(); const input = { companyId: f.company.id, message: bulk, requestId: "request" };
    await expect(f.service.start({ ...owner, permissions: ["workspace:read"] }, input)).rejects.toMatchObject({ status: 403 });
    const stranger = { ...owner, userId: "stranger", workspaceId: "ws-stranger" };
    await expect(f.service.start(stranger, input)).rejects.toThrow();
    expect(await f.service.list(stranger)).toEqual([]);
    expect(await f.projects.list(owner, f.company.id)).toHaveLength(0);
  });
  it("shows later project-chat runs and stops their live controller", async () => {
    const f = await fixture(); await f.start("Create a blog");
    await vi.waitFor(() => expect(f.controls.size).toBe(1));
    const process = (await f.service.list(owner))[0]!; f.finish(process.projectId!);
    await vi.waitFor(async () => expect((await f.service.list(owner))[0]?.status).toBe("completed"));
    const runId = "follow-up-run"; const now = new Date();
    await f.store.createCodeRunState({ runId, workspaceId: owner.workspaceId, companyId: f.company.id, projectId: process.projectId!, sessionId: process.sessionId!, owner: "api", leaseMs: 60000, now });
    const controller = new AbortController(); f.ports.cancellation.registerController(process.sessionId!, controller);
    expect((await f.service.list(owner))[0]).toMatchObject({ runId, status: "running" });
    await f.service.stop(owner, process.id); expect(controller.signal.aborted).toBe(true);
    await f.store.applyCodeRunStateEvent({ companyId: f.company.id, runId, seq: 2, status: "cancelled" });
    f.ports.cancellation.unregisterController(process.sessionId!, controller);
    expect((await f.service.list(owner))[0]?.status).toBe("cancelled");
  });
  it("preserves all projects when replacing old tiles with a new batch", async () => {
    const f = await fixture(); await f.start(); await vi.waitFor(() => expect(f.controls.size).toBe(4));
    const old = await f.service.list(owner); old.forEach(p => f.finish(p.projectId!));
    await vi.waitFor(async () => expect((await f.service.list(owner)).every(p => p.status === "completed")).toBe(true));
    await f.start(bulk, "new-batch");
    await vi.waitFor(() => expect(f.controls.size).toBe(8));
    expect((await f.service.list(owner)).filter(p => !p.hidden)).toHaveLength(4);
    expect(await f.projects.list(owner, f.company.id)).toHaveLength(8);
  });
  it("ignores deleted projects in persisted history and accepts a new creation request", async () => {
    const f = await fixture();
    await f.start("Create a website", "first");
    await vi.waitFor(() => expect(f.controls.size).toBe(1));
    const first = (await f.service.list(owner))[0]!;
    f.finish(first.projectId!);
    await vi.waitFor(async () => expect((await f.service.list(owner))[0]?.status).toBe("completed"));
    await f.projects.delete(owner, f.company.id, first.projectId!);
    expect(await f.service.list(owner)).toEqual([]);
    const result = await f.start("Create a Next.js website", "second");
    expect(result.processes).toHaveLength(1);
    await vi.waitFor(() => expect(f.controls.size).toBe(2));
    expect((await f.service.list(owner)).map(p => p.projectId)).not.toContain(first.projectId);
  });
  it("does not count stale running entries for deleted projects against the four-project limit", async () => {
    const f = await fixture();
    const now = new Date().toISOString();
    await f.store.setUserSetting(owner, "chat-development-processes:v1", Array.from({ length: 4 }, (_, i) => ({ id: "stale-" + i, requestId: "stale-" + i, projectId: "deleted-" + i, companyId: f.company.id, parentConversationId: "old", name: "Old", framework: "Next.js", status: "running", hidden: false, createdAt: now, updatedAt: now })), 0);
    expect(await f.service.list(owner)).toEqual([]);
    const result = await f.start("Create a Next.js website", "new-request");
    expect(result.processes).toHaveLength(1);
    await vi.waitFor(() => expect(f.controls.size).toBe(1));
  });
  it("filters inaccessible projects before reading their terminal trace and propagates infrastructure errors", async () => {
    const f = await fixture(); const now = new Date().toISOString();
    await f.store.setUserSetting(owner, "chat-development-processes:v1", [{ id: "foreign", projectId: "foreign", companyId: f.company.id, parentConversationId: "old", name: "Old", framework: "Next.js", status: "completed", hidden: false, createdAt: now, updatedAt: now }], 0);
    const get = vi.spyOn(f.projects, "get").mockRejectedValue(new WorkspaceNotFoundError("Project not found"));
    const terminal = vi.spyOn(f.ports.terminalEvents, "list");
    expect(await f.service.list(owner)).toEqual([]); expect(terminal).not.toHaveBeenCalled();
    get.mockRejectedValue(new Error("Database unavailable"));
    await expect(f.service.list(owner)).rejects.toThrow("Database unavailable");
  });
  it("keeps Global and disabled features from starting sandbox projects", async () => {
    const f = await fixture();
    await f.flags.executionModes.set(owner, f.company.id, "global", 0);
    await expect(f.start()).rejects.toMatchObject({ status: 409 });
    expect(await f.projects.list(owner, f.company.id)).toHaveLength(0);
    await f.flags.executionModes.set(owner, f.company.id, "company", 1);
    await f.flags.killSwitch(owner, { companyId: f.company.id });
    await expect(f.start()).rejects.toThrow();
    expect(await f.projects.list(owner, f.company.id)).toHaveLength(0);
  });
  it("restores existing Websites projects without creating or starting them again", async () => {
    const f = await fixture();
    const first = await f.projects.create(owner, f.company.id, { name: "Existing shop", type: "website" }, "existing-shop");
    const second = await f.projects.create(owner, f.company.id, { name: "Existing blog", type: "website" }, "existing-blog");
    await f.projects.updatePreview(owner, f.company.id, first.project.id, { framework: "Next.js", lastBuildStatus: "ready", previewUrl: "https://preview.test/shop" });
    await f.projects.updatePreview(owner, f.company.id, second.project.id, { framework: "Next.js" });
    const restored = await f.service.restore(owner);
    expect(restored.filter(p => !p.hidden)).toHaveLength(2);
    expect(new Set(restored.map(p => p.parentConversationId)).size).toBe(1);
    expect(restored.find(p => p.projectId === second.project.id)?.status).toBe("idle");
    expect((await f.service.openProject(owner, f.company.id, first.project.id)).url).toContain("project=" + first.project.id);
    expect(await f.projects.list(owner, f.company.id)).toHaveLength(2);
    expect(f.controls.size).toBe(0);
  });
  it("installs dependencies without building a placeholder, respects runtime limits and retains a failed chat", async () => {
    const f = await fixture(); const result = await f.start("Create an online store on Next.js");
    await vi.waitFor(() => expect(f.controls.size).toBe(1));
    const process = (await f.service.list(owner))[0]!;
    expect(f.preview.buildProject).toHaveBeenCalledOnce(); expect(f.preview.buildProject.mock.calls[0]?.[4]).toEqual({dependenciesOnly:true}); expect(f.preview.startPreview).not.toHaveBeenCalled();
    expect(process.progress?.map(p => p.stage)).toEqual(expect.arrayContaining(["scaffold", "dependencies", "agent"]));
    const runner = f.controls.get(process.projectId!)!; expect(runner.input.maxTurns).toBeUndefined(); expect(process.progress?.some(p=>["build","preview","template_ready"].includes(p.stage))).toBe(false); expect(runner.input.prompt).not.toContain("code.deps.install"); expect(runner.input.prompt).toContain("Do not add tests");
    const child = await f.store.getNeutralConversation(owner, process.conversationId!); expect(child.messages.length).toBeGreaterThanOrEqual(1);
    expect((await getLatestChatProjectCard(f.store, owner, process.conversationId!))?.status).not.toBe("ready");
    runner.finish({ status: "stopped", reason: "budget_exhausted", message: "A2A_TOKEN_QUOTA_EXCEEDED", runId: runner.input.runId });
    await vi.waitFor(async () => expect((await f.service.list(owner))[0]?.status).toBe("failed"));
    await vi.waitFor(async () => expect((await getLatestChatProjectCard(f.store, owner, process.conversationId!))?.status).toBe("failed"));
    const finishedChat = await f.store.getNeutralConversation(owner, process.conversationId!);
    expect(finishedChat.messages.map(item=>item.role)).toContain("user");
    expect(finishedChat.messages.at(-1)?.content).toBe("**The execution budget has been reached.**\n\nYour changes are saved, but the task is unfinished.");
    expect((await f.store.getNeutralConversation(owner, result.conversationId!)).messages.length).toBeGreaterThanOrEqual(1);
  });
  it("reports a template build failure without spending model tokens", async () => {
    const f = await fixture(); f.preview.buildProject.mockRejectedValueOnce(new Error("Dependency install failed"));
    await f.start("Create a Next.js website");
    await vi.waitFor(async () => expect((await f.service.list(owner))[0]?.status).toBe("failed"));
    expect(f.controls.size).toBe(0); expect(f.preview.startPreview).not.toHaveBeenCalled();
    const process = (await f.service.list(owner))[0]!;
    expect(process.progress?.at(-1)?.title).toContain("Dependency install failed");
  });
  it("streams real persisted changes over HTTP and recovers the same history on reconnect", async () => {
    const f = await fixture(); const app = Fastify(); shutdown.push(() => app.close());
    registerChatDevelopmentRoutes(app, { ...f.ports, auth: { authenticate: async () => owner } });
    const base = await app.listen({ port: 0, host: "127.0.0.1" });
    const controller = new AbortController();
    const response = await fetch(base + "/chat/development/processes/stream", { signal: controller.signal });
    expect(response.headers.get("content-type")).toContain("text/event-stream");
    const reader = response.body!.getReader(), decode = new TextDecoder();
    expect(decode.decode((await reader.read()).value)).toContain("event: change");
    await f.start("Create a Next.js website");
    await vi.waitFor(() => expect(f.controls.size).toBe(1));
    let frame = "";
    while (!frame.includes("event: change")) frame += decode.decode((await reader.read()).value);
    controller.abort(); await reader.cancel().catch(() => {});
    const snapshot = await (await fetch(base + "/chat/development/processes")).json();
    expect(snapshot.processes[0].progress.some((event: { stage: string }) => event.stage === "agent")).toBe(true);
    const reconnect = new AbortController();
    const resumed = await fetch(base + "/chat/development/processes/stream", { signal: reconnect.signal });
    const resumedReader = resumed.body!.getReader();
    expect(decode.decode((await resumedReader.read()).value)).toContain("event: change");
    reconnect.abort(); await resumedReader.cancel().catch(() => {});
  });
  it("authenticates and validates the HTTP entry points", async () => {
    const f = await fixture(); const app = Fastify();
    registerChatDevelopmentRoutes(app, { ...f.ports, auth: { authenticate: async () => owner } }); shutdown.push(() => app.close());
    const invalid = await app.inject({ method: "POST", url: "/chat/development/processes", payload: { companyId: f.company.id } });
    expect(invalid.statusCode).toBe(400);
    const response = await app.inject({ method: "POST", url: "/chat/development/processes", payload: { companyId: f.company.id, message: "Create a blog", requestId: "http-request" } });
    expect(response.statusCode).toBe(200);
    const result = response.json();
    await vi.waitFor(() => expect(f.controls.size).toBe(1));
    const hide = await app.inject({ method: "POST", url: "/chat/development/processes/" + result.processes[0].id + "/hide" });
    expect(hide.statusCode).toBe(200);
    expect(await f.projects.list(owner, f.company.id)).toHaveLength(1);
  });
});


describe("development acknowledgements and restart recovery", () => {
  it("starts work without a separate AI intro request or a canned assistant message", async () => {
    const f = await fixture();
    const chat = vi.fn(() => new Promise<never>(() => {}));
    const service = new ChatDevelopmentService({ ...f.ports, engine: { chat } as never, getAIContext: async () => ({ model: "test" }) });
    shutdown.push(() => service.close());
    const result = await service.start(owner, { companyId: f.company.id, message: "Create a Next.js store", requestId: "no-intro" });
    await vi.waitFor(() => expect(f.controls.size).toBe(1));
    expect(chat).not.toHaveBeenCalled();
    expect((await f.store.getNeutralConversation(owner, result.conversationId)).messages.map(item => item.role)).toEqual(["user"]);
    expect([...f.controls.values()][0]!.input.requireImplementation).toBe(true);
    expect((await service.list(owner))[0]!.progress!.find(item => item.stage === "dependencies")?.status).toBe("completed");
  });
  it("stores a project created in an existing chat with its own request, so it becomes the chat's latest project", async () => {
    const f = await fixture();
    const chat = await f.store.createNeutralConversation(owner, "TODO");
    const earlier = await f.store.appendNeutralMessage(owner, chat.id, "user", "Створи новий React/Vite TODO-проєкт.");
    await f.store.appendNeutralMessage(owner, chat.id, "assistant", "Створено TODO.");
    const request = "Створи ОКРЕМИЙ тестовий браузерний проєкт гри «Змійка», не змінюючи TODO.";
    await f.start(request, "game-in-todo-chat", chat.id);
    await vi.waitFor(() => expect(f.controls.size).toBe(1));
    const process = (await f.service.list(owner))[0]!;
    const card = await getLatestChatProjectCard(f.store, owner, chat.id);
    expect(card?.projectId).toBe(process.projectId);
    const messages = (await f.store.getNeutralConversation(owner, chat.id)).messages;
    const carrier = messages.find(item => item.id !== earlier.id && item.role === "user" && item.content === request);
    expect(carrier).toBeDefined();
    const { getChatMessagesWithProjectCards } = await import("../apps/agent-api/src/project-chat-cards");
    const decorated = await getChatMessagesWithProjectCards(f.store, owner, chat.id, messages);
    expect(decorated.find(item => item.id === earlier.id)?.projectCard).toBeUndefined();
    expect(decorated.find(item => item.id === carrier!.id)?.projectCard?.projectId).toBe(process.projectId);
  });
  it("marks an expired running lease as interrupted after the API restarts", async () => {
    const f = await fixture(); await f.start("Create a Next.js website");
    await vi.waitFor(() => expect(f.controls.size).toBe(1));
    const process = (await f.service.list(owner))[0]!;
    await f.store.createCodeRunState({ runId: process.runId!, workspaceId: owner.workspaceId, companyId: f.company.id, projectId: process.projectId!, sessionId: process.sessionId!, owner: "old-api", leaseMs: 1000, now: new Date(Date.now() - 10000) });
    const reader = new ChatDevelopmentService(f.ports);
    expect((await reader.list(owner))[0]!.status).toBe("running");
    // A fresh API has no live registry entry for the old process.
    const restarted = new ChatDevelopmentService({ ...f.ports, background: new CodeBackgroundRunRegistry() });
    expect((await restarted.list(owner))[0]!.status).toBe("interrupted");
    await reader.close(); await restarted.close();
  });
});

it("coalesces bursts of live updates into one pending SSE snapshot",async()=>{
 const f=await fixture(),app=Fastify();shutdown.push(()=>app.close());
 const service=registerChatDevelopmentRoutes(app,{...f.ports,auth:{authenticate:async()=>owner}});
 const actualList=service.list.bind(service);
 type Snapshot=Awaited<ReturnType<ChatDevelopmentService["list"]>>;
 let resolveSnapshot!:(value:Snapshot)=>void,calls=0;
 const pending=new Promise<Snapshot>(resolve=>{resolveSnapshot=resolve;});
 vi.spyOn(service,"list").mockImplementation(async()=>++calls===1?[]:pending);
 const base=await app.listen({port:0,host:"127.0.0.1"}),controller=new AbortController();
 const response=await fetch(base+"/chat/development/processes/stream",{signal:controller.signal});
 const reader=response.body!.getReader(),decode=new TextDecoder();
 try{
  expect(decode.decode((await reader.read()).value)).toContain("event: change");
  const started=await service.start(owner,{companyId:f.company.id,message:"Create a Next.js website",requestId:"sse-burst"});
  await vi.waitFor(()=>expect(f.controls.size).toBe(1));
  const callback=[...f.controls.values()][0]!.input.onActivity!;
  for(let n=0;n<8;n++)await callback({id:"burst-"+n,stage:"tool",title:"Operation",at:new Date().toISOString(),status:"completed"});
  expect(calls).toBe(2);
  resolveSnapshot(await actualList(owner));
  const frame=decode.decode((await reader.read()).value);
  const data=JSON.parse(frame.split("\n").find(line=>line.startsWith("data: "))!.slice(6));
  expect(data.processes[0].id).toBe(started.processes[0]!.id);
 }finally{resolveSnapshot([]);controller.abort();await reader.cancel().catch(()=>{});}
});

it("refreshes completed chat preview URLs from the current project after a preview restart", async () => {
  const f = await fixture(); await f.start("Create a Next.js website");
  await vi.waitFor(() => expect(f.controls.size).toBe(1));
  const process = (await f.service.list(owner))[0]!; f.finish(process.projectId!);
  await vi.waitFor(async () => expect((await f.service.list(owner))[0]?.status).toBe("completed"));
  await f.projects.updatePreview(owner, f.company.id, process.projectId!, { previewUrl: "https://preview.test/restarted", lastBuildStatus: "ready" });
  expect((await f.service.list(owner))[0]).toMatchObject({status:"completed",previewUrl:"https://preview.test/restarted"});
  await f.projects.updatePreview(owner, f.company.id, process.projectId!, { previewUrl: null });
  expect((await f.service.list(owner))[0]?.previewUrl).toBeUndefined();
});

it("settles a completed database-only run on a site without a live preview", async () => {
  const f = await fixture();
  const { project } = await f.projects.create(owner, f.company.id, { name: "Database site", type: "website" }, "database-site");
  await f.projects.updatePreview(owner, f.company.id, project.id, { framework: "HTML/CSS", previewUrl: null, lastBuildStatus: null });
  const chat = (await f.store.createNeutralConversation(owner, "Database chat")).id;
  const target = { companyId: f.company.id, projectId: project.id, conversationId: chat, sessionId: "database-session" };
  const processId = await f.service.ensureChatProcess(owner, target);
  const runId = "code-run-database-only";
  await f.store.createCodeRunState({ ...target, runId, workspaceId: owner.workspaceId, owner: "worker", leaseMs: 60_000, now: new Date() });
  await f.store.applyCodeRunStateEvent({ companyId: f.company.id, runId, seq: 2, status: "completed", finishedAt: new Date(),
    details: { estimate: { diffStats: { files: 0, linesAdded: 0, linesRemoved: 0 } } } });
  await f.service.recordActivity(owner, f.company.id, target.sessionId, chat, { id: "database-created", runId, stage: "tool",
    tool: "code.data.backend.create", title: "Create database", status: "completed", at: new Date().toISOString() });
  expect((await f.service.listForChat(owner, chat)).find(item => item.id === processId)).toMatchObject({ runId, status: "completed" });
});

it("recovers completed CSS Preview without requiring a production build and waits while publishing",async()=>{
 const f=await fixture();await f.start("Create a Next.js website");await vi.waitFor(()=>expect(f.controls.size).toBe(1));
 const process=(await f.service.list(owner))[0]!;f.finish(process.projectId!);await vi.waitFor(async()=>expect((await f.service.list(owner))[0]?.status).toBe("completed"));
 const runId="css-followup";
 await f.store.createCodeRunState({runId,workspaceId:owner.workspaceId,companyId:f.company.id,projectId:process.projectId!,sessionId:process.sessionId!,owner:"worker",leaseMs:1000,now:new Date()});
 await f.store.applyCodeRunStateEvent({companyId:f.company.id,runId,seq:2,status:"completed",finishedAt:new Date()});
 await f.projects.updatePreview(owner,f.company.id,process.projectId!,{status:"previewing",lastBuildStatus:null,previewUrl:"https://preview.test/css"});
 const restarted=new ChatDevelopmentService({...f.ports,background:new CodeBackgroundRunRegistry()});shutdown.push(()=>restarted.close());
 expect((await restarted.list(owner))[0]?.status).toBe("running");
 const now=vi.spyOn(Date,"now").mockReturnValue(Date.now()+121_000);
 try { expect((await restarted.list(owner))[0]?.status).toBe("failed"); } finally { now.mockRestore(); }
 for(const status of ["running","completed","failed"] as const){
  await f.service.recordActivity(owner,f.company.id,process.sessionId!,process.conversationId,{id:runId+":preview",runId,stage:"preview",title:"Starting Live Preview",at:new Date().toISOString(),status});
  expect((await restarted.list(owner))[0]?.status).toBe(status);
 }
});

it("batches secondary chat activity writes and flushes failures immediately",async()=>{
 const f=await fixture();await f.start("Create a website on Next.js");await vi.waitFor(()=>expect(f.controls.size).toBe(1));
 const process=(await f.service.list(owner))[0]!;
 const writes=vi.spyOn(f.store,"setUserSetting");writes.mockClear();
 for(let i=0;i<20;i++)await f.service.recordActivity(owner,f.company.id,process.sessionId!,process.conversationId,{id:"batched-"+i,runId:process.runId,stage:"tool",title:"Read",at:new Date().toISOString(),status:"running"});
 expect(writes).not.toHaveBeenCalled();
 await f.service.recordActivity(owner,f.company.id,process.sessionId!,process.conversationId,{id:"batched-failure",runId:process.runId,stage:"tool",title:"Read",at:new Date().toISOString(),status:"failed"});
 expect(writes).toHaveBeenCalledTimes(1);
 const restored=new ChatDevelopmentService(f.ports);
 expect((await restored.list(owner))[0]!.progress!.filter(event=>event.id.startsWith("batched-"))).toHaveLength(21);
 await restored.close();
});

it("retains details for a follow-up in an old completed chat ahead of newer idle projects", async () => {
 const f=await fixture();const key="chat-development-processes:v1";
 const base={id:"old",companyId:f.company.id,sessionId:"old-session",conversationId:"old-chat",status:"completed",createdAt:"2020-01-01T00:00:00Z",updatedAt:"2020-01-01T00:00:00Z"};
 await f.store.setUserSetting(owner,key,[base,...Array.from({length:4},(_,i)=>({...base,id:"new-"+i,sessionId:"new-session-"+i,createdAt:"2021-01-01T00:00:00Z",updatedAt:"2021-01-01T00:00:00Z"}))],0);
 await f.service.recordActivity(owner,f.company.id,"old-session","old-chat",{id:"followup:read",runId:"followup",stage:"preview",title:"Reading",at:new Date().toISOString(),result:JSON.stringify({data:{content:"current source"}})});
 const rows=(await f.store.getUserSetting(owner,key))!.value as Array<{id:string;progress?:Array<{id:string;fileContent?:string}>}>;
 expect(rows.find(p=>p.id==="old")?.progress?.find(e=>e.id==="followup:read")?.fileContent).toBe("current source");
});

it("accepts a new request without loading replay, activity or terminal transcripts", async () => {
 const f=await fixture();await f.start("Create a Next.js website","first");await vi.waitFor(()=>expect(f.controls.size).toBe(1));
 const replay=vi.spyOn(f.store,"getReplayBundle").mockRejectedValue(new Error("old replay must not block admission"));
 const turns=vi.spyOn(f.store,"listCodeRunTurns").mockRejectedValue(new Error("old turns must not block admission"));
 const logs=vi.spyOn(f.ports.terminalEvents,"list").mockRejectedValue(new Error("old logs must not block admission"));
 const result=await f.start("Create a HTML website","second");expect(result.processes).toHaveLength(1);
 expect(replay).not.toHaveBeenCalled();expect(turns).not.toHaveBeenCalled();expect(logs).not.toHaveBeenCalled();
});

it("skips scaffold and dependency progress entirely for a new plain HTML project",async()=>{
 const f=await fixture();await f.start("Create a store on HTML / CSS / JavaScript");
 await vi.waitFor(()=>expect(f.controls.size).toBe(1));
 expect(f.preview.buildProject).not.toHaveBeenCalled();
 const process=(await f.service.list(owner))[0]!;
 expect(process.progress?.some(event=>event.stage==="scaffold"||event.stage==="dependencies")).toBe(false);
 expect(f.controls.get(process.projectId!)!.input.prompt).toContain("NEW, EMPTY");
});


describe("direct HTML startup", () => {
  it("does not scan an empty workspace, publish setup operations or claim an uncontended queue", async () => {
    const f = await fixture();
    const detect = vi.spyOn(f.code, "detectAndPersist");
    const writes = vi.spyOn(f.store, "setUserSetting");
    const result = await f.start("Create an online store in HTML / CSS / JavaScript");
    expect(result.processes[0]).toMatchObject({ framework: "HTML/CSS", status: "running" });
    await vi.waitFor(() => expect(f.controls.size).toBe(1));
    expect(detect).not.toHaveBeenCalled();
    const process = (await f.service.list(owner))[0]!;
    expect(process.progress?.some(item => ["project", "scaffold", "dependencies"].includes(item.stage))).toBe(false);
    const published = writes.mock.calls.filter(call => call[1] === "chat-development-processes:v1").flatMap(call => Array.isArray(call[2]) ? call[2] : []);
    expect(published.some((item: {status:string}) => ["preparing", "queued"].includes(item.status))).toBe(false);
    f.finish(process.projectId!);
  });
});

it("frees the chat and reports success when a project without a framework needs no Preview",async()=>{
 const f=await fixture();await f.start("Create a Next.js website");await vi.waitFor(()=>expect(f.controls.size).toBe(1));
 const process=(await f.service.list(owner))[0]!;f.finish(process.projectId!);await vi.waitFor(async()=>expect((await f.service.list(owner))[0]?.status).toBe("completed"));
 const project=await f.projects.get(owner,f.company.id,process.projectId!);
 // E2E S0.1: a text file in an empty project. No Preview comes, so the run must not hold the chat for two minutes.
 vi.spyOn(f.projects,"get").mockResolvedValue({...project,type:"code_project",framework:null,previewUrl:null,lastBuildStatus:null} as never);
 const runId="text-file";
 await f.store.createCodeRunState({runId,workspaceId:owner.workspaceId,companyId:f.company.id,projectId:process.projectId!,sessionId:process.sessionId!,owner:"worker",leaseMs:1000,now:new Date()});
 await f.store.applyCodeRunStateEvent({companyId:f.company.id,runId,seq:2,status:"completed",finishedAt:new Date()});
 const restarted=new ChatDevelopmentService({...f.ports,background:new CodeBackgroundRunRegistry()});shutdown.push(()=>restarted.close());
 expect((await restarted.list(owner))[0]?.status).toBe("running");
 const now=vi.spyOn(Date,"now").mockReturnValue(Date.now()+16_000);
 try { expect((await restarted.list(owner))[0]?.status).toBe("completed"); } finally { now.mockRestore(); }
});

it("starts development with steps for a landing page written in Ukrainian or Russian",()=>{
 // The owner's chat: "Створи лендинг" went to the plain chat and the site was built with no steps on screen.
 for(const message of ["Створи лендинг на чистих HTML/CSS/JS з контактною формою","Зроби лендінг для кав'ярні","Создай лендинг для студии"]){
  expect(planChatDevelopment(message),message).toEqual([{kind:"website",name:"Company website",framework:"HTML/CSS"}]);
 }
});

it("starts development with steps for web apps and 3D scenes, and reads 2D as part of the name", () => {
 // The owner's chat: a Three.js scene went to the plain chat with no steps; "2D-гра" started two projects.
 for (const message of ["Створи сцену на Three.js з кількома 3D-об’єктами, освітленням і керуванням камерою через OrbitControls","Build a React + Vite TODO app in this empty test project","Зроби мені калькулятор кредиту","Створи дашборд продажів на React"]) {
  expect(planChatDevelopment(message).map(t=>t.kind),message).toEqual(["website"]);
 }
 expect(planChatDevelopment("Створи 2D-гру арканоїд на HTML Canvas")).toHaveLength(1);
 for (const message of ["Створи нагадування в застосунку календаря на завтра","Create a reminder in the app for tomorrow","Створи файл hello.txt з текстом Hello","What is a React app?"]) {
  expect(planChatDevelopment(message),message).toEqual([]);
 }
});
