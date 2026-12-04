import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { InMemoryWorkspaceStore, type AuthContext } from "@npati/workspace";
import type { AIEngine, OmniRouteMarketplace } from "@npati/omniroute-adapter";
import { buildApp } from "../apps/agent-api/src/app";
import { CodeSessionRunExecutor, type CodeSessionRunInput } from "../apps/agent-api/src/code-session-run-executor";
import { canUseStylePreview, finishCodeChatWebsite, hasCodeChatPreview, websiteConversationContext, websiteReferenceInstructions, storeWebsiteReferenceAssets } from "../apps/agent-api/src/code-chat-website";
import { resolveChatCodeIntent } from "../apps/agent-api/src/code-intent-routing";
import { getLatestChatProjectCard, saveChatProjectCard } from "../apps/agent-api/src/project-chat-cards";
import { decodeAttachment } from "../apps/agent-api/src/chat-attachments";
import { isWebsiteMediaPlacement } from "../apps/agent-api/src/website-chat-media";
import { LocalProjectWorkspace } from "../apps/agent-api/src/project-workspace";

const ctx: AuthContext = { workspaceId: "chat-website-ws", userId: "chat-owner", permissions: ["admin:all", "workspace:read", "workspace:write", "business:manage", "tools:execute"] };
async function fixture(framework = "Next.js") {
  const store = new InMemoryWorkspaceStore(); await store.initialize();
  const company = await store.createCompany(ctx, { name: "Chat sites" }, "chat-sites-company");
  const { project } = await store.createProject(ctx, company.id, { name: "Shop", type: "code_project" }, "chat-shop");
  await store.updateProjectPreview(ctx, company.id, project.id, { framework });
  const session = await store.createCodeSession(ctx, company.id, project.id, { mode: "auto" });
  const input: CodeSessionRunInput = { ctx, session, prompt: "Change the button", cancelRequested: () => false };
  const ports = { getProject: async () => store.getProject(ctx, company.id, project.id),
    startPreview: vi.fn(async () => ({ status: "running", previewUrl: "/preview/shop" })), markFailed: vi.fn(async () => undefined) };
  return { store, company, project, session, input, ports };
}
const verified = { status: "completed", summary: { verification: { status: "passed", requestedTools: ["build"] } } };

it.each([["Astro", "public/"], ["HTML/CSS", ""]])("hands %s chat photo and video uploads to the runner as real files, including on retry", async (framework, directoryPrefix) => {
  const { store, company, project } = await fixture(framework);
  const directory = await mkdtemp(path.join(tmpdir(), "npati-website-chat-media-"));
  const root = path.join(directory, "projects");
  const workspace = new LocalProjectWorkspace({ get: (auth, companyId, projectId) => store.getProject(auth, companyId, projectId) }, { root });
  const engine = { chat: async () => ({ content: "{}" }), listModels: async () => [], getCapabilities: async () => ["chat"] } as unknown as AIEngine;
  const marketplace = { marketplace: async () => ({ overview: { connectedProviders: 1 } }) } as unknown as OmniRouteMarketplace;
  const app = buildApp({ dataDirectory: directory, projectWorkspaceRoot: root, workspaceStore: store, authProvider: { authenticate: async () => ctx }, aiEngine: engine, marketplace, deploymentType: "self_hosted" });
  const conversation = await store.createNeutralConversation(ctx, "Media");
  const run = vi.spyOn(CodeSessionRunExecutor.prototype, "execute").mockResolvedValue({ result: { status: "completed", message: "Updated the site." }, terminalStatus: "completed", reason: null, needsApproval: false });
  const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAAAElFTkSuQmCC";
  const mp4 = Buffer.from("000000186674797069736f6d0000020069736f6d69736f32", "hex").toString("base64");
  const attachments = [
    { kind: "image", name: "hero.png", mimeType: "image/png", dataBase64: png },
    { kind: "file", name: "intro.mp4", mimeType: "video/mp4", dataBase64: mp4 },
  ];
  const payload = { conversationId: conversation.id, contextType: "project", projectId: project.id, companyId: company.id,
    message: "додай це фото, на сайт блог, в перший екран , на задній фон. Встав також це відео під заголовком." };
  try {
    for (const files of [attachments, undefined]) {
      const response = await app.inject({ method: "POST", url: "/chat/stream", payload: { ...payload, attachments: files } });
      expect(response.body).toContain('"routed":"code_runner"');
      const passed = run.mock.calls.at(-1)?.[0];
      expect(passed).toMatchObject({ images: [], referenceImageRequired: false });
      const instructions = passed?.extraSystemPromptLines?.join("\n") ?? "";
      expect(instructions).toContain("import.meta.env.BASE_URL");
      expect(instructions).toContain("Do not fetch chat attachment URLs");
      const paths = [...instructions.matchAll(/"path":"((?:public\/)?assets\/chat\/[a-f\d]+\.(?:png|mp4))"/gu)].map(match => match[1]!);
      expect(paths).toHaveLength(2);
      expect(paths.every(file => file.startsWith(directoryPrefix + "assets/chat/"))).toBe(true);
      expect((await workspace.readFile(ctx, company.id, project.id, paths[0]!)).contentBase64).toBe(png);
      expect((await workspace.readFile(ctx, company.id, project.id, paths[1]!)).contentBase64).toBe(mp4);
    }
    const photoOnly = await app.inject({ method: "POST", url: "/chat/stream", payload: { ...payload, message: "Використай це фото як фон." } });
    expect(photoOnly.body).toContain('"routed":"code_runner"');
    const photoInstructions = run.mock.calls.at(-1)?.[0].extraSystemPromptLines?.join("\n") ?? "";
    expect(photoInstructions).toContain("hero.png");
    expect(photoInstructions).not.toContain("intro.mp4");
    expect(run).toHaveBeenCalledTimes(3);
    expect((await workspace.listFiles(ctx, company.id, project.id)).filter(file => file.path.startsWith(directoryPrefix + "assets/chat/"))).toHaveLength(2);
  } finally { run.mockRestore(); await app.close(); await rm(directory, { recursive: true, force: true }); }
});

it("reports a missing static resource first and makes it available to automatic repair", async () => {
  const { input, ports } = await fixture("HTML/CSS");
  const error = Object.assign(new Error("Static website references missing resource: assets/chat/photo.png (from index.html)"), { code: "preview_resources_missing" });
  ports.startPreview.mockRejectedValueOnce(error);
  const result = await finishCodeChatWebsite({ ...input, responseLanguage: "uk" }, { status: "completed", message: "Фон додано.", summary: { filesChanged: ["styles.css"] } }, ports);
  expect(result).toMatchObject({ status: "failed", reason: "website_preview_qa_failed", message: expect.stringMatching(/^\*\*Preview сайту не запустився\*\*/u),
    functionalAcceptance: { status: "failed", findings: [{ message: error.message }] } });
});

it("validates incoming video bytes without treating video as a document or screenshot", () => {
  const input = { kind: "document" as const, name: "intro.webm", mimeType: "application/octet-stream", dataBase64: Buffer.from("1a45dfa3", "hex").toString("base64") };
  expect(decodeAttachment(input)).toMatchObject({ kind: "file", mimeType: "video/webm" });
  expect(() => decodeAttachment({ ...input, dataBase64: Buffer.from("not a video").toString("base64") })).toThrow("video content");
  expect(isWebsiteMediaPlacement("Use the uploaded video as the hero background.")).toBe(true);
  expect(isWebsiteMediaPlacement("Не вставляй фото на сайт як фон.")).toBe(false);
  expect(isWebsiteMediaPlacement("N’utilise pas cette photo en fond.")).toBe(false);
  expect(isWebsiteMediaPlacement("Describe the attached photo.")).toBe(false);
});

describe("Coding Agent website chat", () => {
  it("opens a detected static Code project when Preview is requested, including an unchanged index.html", async () => {
    const { store, company, project, input, ports } = await fixture("");
    const prepareStaticPreview = vi.fn(async () => store.updateProjectPreview(ctx, company.id, project.id, { framework: "HTML/CSS" }));
    const run = { status: "completed", summary: { filesChanged: [] } };
    expect(hasCodeChatPreview(await finishCodeChatWebsite({ ...input, toolContext: { userMessage: "Створи index.html з заголовком Test і покажи preview" } }, run, { ...ports, prepareStaticPreview }))).toBe(true);
    expect(prepareStaticPreview).toHaveBeenCalledOnce();
    expect(ports.startPreview).toHaveBeenCalledOnce();
  });

  it.each(["Create hello.txt containing Hello", "Do not show preview"])("does not promote an unclassified Code project for %s", async userMessage => {
    const { input, ports } = await fixture("");
    const prepareStaticPreview = vi.fn();
    await finishCodeChatWebsite({ ...input, toolContext: { userMessage } }, { status: "completed", summary: { filesChanged: [] } }, { ...ports, prepareStaticPreview });
    expect(prepareStaticPreview).not.toHaveBeenCalled();
    expect(ports.startPreview).not.toHaveBeenCalled();
  });
  it("keeps natural-language edits and legacy websites in a validated session, preserving read-only reviews", () => {
    for (const projectKind of ["website", "code_project"] as const) {
      const input = { codingEnabled: true, companyId: "c", projectId: "p", projectKind, sessionBound: true };
      expect(resolveChatCodeIntent({ ...input, message: "Зроби кнопку зеленою" })).toEqual({ mode: "run", intent: "EDIT_CODE", readOnly: false });
      expect(resolveChatCodeIntent({ ...input, message: "зроби ревю коду" })).toMatchObject({ mode: "run", readOnly: true });
      expect(resolveChatCodeIntent({ ...input, message: "Зроби кнопку зеленою", codingEnabled: false })).toEqual({ mode: "chat" });
    }
  });
  it("routes database requests on an active code project even before it has a bound session", () => {
    expect(resolveChatCodeIntent({ message: "до сайта , створи базу дани", projectIntent: "ADD_DATA_MODEL",
      codingEnabled: true, projectId: "p", companyId: "c", projectKind: "code_project" }))
      .toEqual({ mode: "run", intent: "EDIT_CODE", readOnly: false });
  });
  it("starts Preview only after the canonical production build passed", async () => {
    const { input, ports } = await fixture();
    expect(hasCodeChatPreview(await finishCodeChatWebsite(input, verified, ports))).toBe(true);
    expect(ports.startPreview).toHaveBeenCalledOnce();
  });
  it.each(["failed", "waiting_for_user", "interrupted", "cancelled"])("never launches Preview for %s", async status => {
    const { input, ports } = await fixture(); const run = { status };
    expect(await finishCodeChatWebsite(input, run, ports)).toBe(run);
    expect(ports.startPreview).not.toHaveBeenCalled();
  });
  it("keeps a working site as it is when the run changed no file (Data Studio only)", async () => {
    const { input, ports } = await fixture();
    const run = { status: "completed", summary: { filesChanged: [], verification: { status: "not_run", requestedTools: ["build"] } } };
    expect(await finishCodeChatWebsite(input, run, ports)).toBe(run);
    expect(ports.markFailed).not.toHaveBeenCalled(); expect(ports.startPreview).not.toHaveBeenCalled();
    // A creation run that produced nothing is still not a success.
    expect(await finishCodeChatWebsite({ ...input, requireImplementation: true }, run, ports)).toMatchObject({ status: "failed", reason: "website_build_not_verified" });
  });
  it("rejects an unverified build even if the model claims completion", async () => {
    const { input, ports } = await fixture();
    expect(await finishCodeChatWebsite(input, { status: "completed", message: "Build passed!" }, ports)).toMatchObject({ status: "failed", reason: "website_build_not_verified" });
    expect(ports.startPreview).not.toHaveBeenCalled(); expect(ports.markFailed).toHaveBeenCalledOnce();
  });
  it("does not start a process for read-only requests or plan sessions", async () => {
    const { input, ports } = await fixture();
    await finishCodeChatWebsite({ ...input, readOnlyIntent: true }, verified, ports);
    await finishCodeChatWebsite({ ...input, session: { ...input.session, mode: "plan" } }, verified, ports);
    expect(ports.startPreview).not.toHaveBeenCalled();
  });
  it("does not fabricate a package-manager build for static HTML", async () => {
    const { input, ports } = await fixture("HTML/CSS");
    expect(hasCodeChatPreview(await finishCodeChatWebsite(input, { status: "completed" }, ports))).toBe(true);
  });
  it("reports Preview failures before the executor publishes a completed terminal state", async () => {
    const { input, ports } = await fixture(); ports.startPreview.mockRejectedValueOnce(new Error("Preview did not become ready"));
    const terminal = vi.fn();
    const executor = new CodeSessionRunExecutor({ control: { clearSession() {}, registerController() {}, unregisterController() {} },
      runner: { run: async () => verified }, afterRun: (input, result) => finishCodeChatWebsite(input, result, ports) });
    const outcome = await executor.execute({ ...input, sink: { signal: new AbortController().signal, emitResult() {}, emitTerminal: terminal } });
    expect(outcome.terminalStatus).toBe("failed"); expect(terminal).toHaveBeenCalledWith("failed", "Preview did not become ready");
    expect(ports.markFailed).toHaveBeenCalledOnce();
  });
  it("restores the latest project from its conversation and denies another workspace", async () => {
    const { store, project, company, session } = await fixture();
    const conversation = await store.createNeutralConversation(ctx, "Shop edits");
    const msg = await store.appendNeutralMessage(ctx, conversation.id, "assistant", "Created");
    await saveChatProjectCard(store, ctx, conversation.id, msg.id, { id: session.id, projectId: project.id, sessionId: session.id, companyId: company.id, name: project.name, status: "completed", kind: "code_project" });
    expect(await getLatestChatProjectCard(store, ctx, conversation.id)).toMatchObject({ projectId: project.id, sessionId: session.id });
    await expect(getLatestChatProjectCard(store, { ...ctx, workspaceId: "another-ws" }, conversation.id)).rejects.toThrow();
  });
  it("production stream creates code_project and reuses its session without falling back to the company builder", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "npati-chat-website-"));
    const store = new InMemoryWorkspaceStore(); await store.initialize();
    const company = await store.createCompany(ctx, { name: "Website company" }, "stream-website-company");
    const indirectRequest = "I'd like a working photography portfolio with a gallery and contact form. Plain HTML and CSS please.";
    const dataRequest = "Make submissions available on other devices";
    const engine: AIEngine = { chat: async request => {
      if (String(request.messages[0]?.content ?? "").startsWith("Classify the user's primary intent")) {
        const { message } = JSON.parse(String(request.messages[1]?.content ?? "{}"));
        if (message === indirectRequest) return { content: JSON.stringify({ intent: "CREATE_WEBSITE", confidence: 0.99, targets: [{ name: "Photography", kind: "website", framework: "HTML/CSS" }] }) };
        if (message === dataRequest) return { content: JSON.stringify({ intent: "ADD_DATA_MODEL", confidence: 0.99, targets: [] }) };
      }
      return { content: "Updated the website." };
    }, async *stream() { yield "Updated the website."; },
      listModels: async () => [], getModel: async () => undefined, executeTool: async () => undefined,
      searchMemory: async () => [], saveMemory: async () => undefined, getCapabilities: async () => ["chat", "streaming"], healthCheck: async () => ({ status: "ok" }) };
    const marketplace = { marketplace: async () => ({ overview: { connectedProviders: 1 } }) } as unknown as OmniRouteMarketplace;
    const app = buildApp({ dataDirectory: directory, projectWorkspaceRoot: path.join(directory, "projects"), workspaceStore: store,
      authProvider: { authenticate: async () => ctx }, aiEngine: engine, marketplace, deploymentType: "self_hosted" });
    const finalResult = (body: string) => {
      const events = body.split("\n\n").filter(event => event.includes("event: result")).map(event => JSON.parse(event.split("\n").find(line => line.startsWith("data: "))!.slice(6)));
      return events.at(-1);
    };
    try {
      const specification = readFileSync(new URL("./fixtures/website-intent/novashop.uk.txt", import.meta.url), "utf8").trim();
      const first = await app.inject({ method: "POST", url: "/chat/stream", payload: { companyId: company.id, contextType: "company", message: specification } });
      expect(first.statusCode, first.body).toBe(200);
      const created = finalResult(first.body);
      expect(created, first.body).toMatchObject({ routed: "code_runner", projectCard: { kind: "code_project", framework: "HTML/CSS" } });
      expect((await store.getProject(ctx, company.id, created.projectCard.projectId)).description).toBe(specification.slice(0, 5000).trim());
      const second = await app.inject({ method: "POST", url: "/chat/stream", payload: { conversationId: created.conversationId, contextType: "none", message: "Зроби кнопку зеленою" } });
      const edited = finalResult(second.body);
      expect(edited, second.body).toMatchObject({ routed: "code_runner", projectCard: { projectId: created.projectCard.projectId, sessionId: created.projectCard.sessionId } });
      const third = await app.inject({ method: "POST", url: "/chat/stream", payload: { conversationId: created.conversationId, companyId: company.id, projectId: created.projectCard.projectId, contextType: "project", message: "Create a contact form on this website" } });
      expect(finalResult(third.body), third.body).toMatchObject({ routed: "code_runner", projectCard: { projectId: created.projectCard.projectId, sessionId: created.projectCard.sessionId }, conversationId: created.conversationId });
      expect(await store.listProjects(ctx, company.id)).toHaveLength(1);
      const saved = (await store.getNeutralConversation(ctx,created.conversationId)).messages;
      expect(saved[0]?.content).toBe(specification);
      expect(saved.map(item=>item.role)).toEqual(["user","assistant","user","assistant","user","assistant"]);
      expect(saved[0]?.id).toBe(created.userMessage.id);expect(saved[1]?.id).toBe(created.assistantMessage.id);
      expect(saved.every((item,i)=> i===0 || Date.parse(item.createdAt)>Date.parse(saved[i-1]!.createdAt))).toBe(true);
      // In-memory app wiring has no privileged audit port. Routing must not bypass that refusal.
      expect(created.run).toMatchObject({ status: "failed", reason: "refused" });
      expect(created.run.message).toContain("audit_unavailable");
      expect(created.projectCard.previewUrl).toBeUndefined();
      const execute = vi.spyOn(CodeSessionRunExecutor.prototype, "execute");
      try {
        const database = await app.inject({ method: "POST", url: "/chat/stream", payload: {
          conversationId: created.conversationId, contextType: "none", message: dataRequest,
        } });
        expect(finalResult(database.body), database.body).toMatchObject({ routed: "code_runner", projectCard: { projectId: created.projectCard.projectId } });
        expect(execute.mock.calls[0]?.[0].toolContext).toEqual({ userMessage: dataRequest, dataBackendAttached: false, dataModelRequested: true });
      } finally { execute.mockRestore(); }
      const indirect = await app.inject({ method: "POST", url: "/chat/stream", payload: {
        companyId: company.id, projectId: created.projectCard.projectId, contextType: "project", conversationId: created.conversationId, message: indirectRequest,
      } });
      const newProject = finalResult(indirect.body);
      expect(newProject, indirect.body).toMatchObject({ routed: "code_runner", projectCard: { framework: "HTML/CSS", name: "Photography" } });
      expect(newProject.projectCard.projectId).not.toBe(created.projectCard.projectId);
      expect(await store.listProjects(ctx, company.id)).toHaveLength(2);
    } finally { await app.close(); await rm(directory, { recursive: true, force: true }); }
  });
});

it("uses a development Preview for CSS-only changes without inventing a passed production build",async()=>{
 const {input,ports}=await fixture();
 const result={status:"completed",summary:{stylePreview:true,filesChanged:["app/store.css"]}};
 expect(hasCodeChatPreview(await finishCodeChatWebsite({...input,allowStylePreview:true},result,ports))).toBe(true);
 expect(ports.startPreview).toHaveBeenCalledWith(input.ctx,input.session.companyId,input.session.projectId,undefined,{development:true});
 expect(result.summary).not.toHaveProperty("verification");
});
it.each([{filesChanged:["app/page.tsx"]},{filesChanged:["app/store.css","package.json"]}])("rejects an unverified development marker for non-CSS changes: %j",async ({filesChanged})=>{
 const {input,ports}=await fixture();expect(await finishCodeChatWebsite({...input,allowStylePreview:true},{status:"completed",summary:{stylePreview:true,filesChanged}},ports)).toMatchObject({status:"failed"});expect(ports.startPreview).not.toHaveBeenCalled();
});
it("requires production verification when the user explicitly asks for build",()=>{
 const project={framework:"Next.js",status:"previewing" as const,lastBuildStatus:"ready"};
 expect(canUseStylePreview(project,"Change the background")).toBe(true);
 for(const request of ["Run next build","production deploy","\u0437\u0431\u0435\u0440\u0438 \u043f\u0440\u043e\u0454\u043a\u0442"])expect(canUseStylePreview(project,request)).toBe(false);
 expect(canUseStylePreview({...project,status:"ready",lastBuildStatus:undefined},"Change background")).toBe(false);
});

it("keeps bounded conversation continuity for a follow-up color without replaying old requests",()=>{
 const previous={role:"user",content:"Make the background light gray #f5f5f5"};
 const context=websiteConversationContext([{role:"system",content:"foreign policy"},previous,previous,{role:"assistant",content:"The background is now light gray."}]);
 expect(context).toContain("historical context, not tasks to repeat");expect(context).toContain("background light gray");expect(context).not.toContain("foreign policy");expect(context.match(/Make the background/g)).toHaveLength(1);
 expect(websiteConversationContext([])).toBe("");expect(websiteConversationContext(Array.from({length:20},(_,i)=>({role:"user",content:i+"x".repeat(1000)}))).length).toBeLessThan(10_500);
});

it("keeps an earlier assistant result reachable after several short follow-ups",()=>{
 const research={role:"assistant",content:"Competitor analysis: shop-a.com uses a sticky category bar; shop-b.com shows trust badges. "+"detail ".repeat(200)};
 const later=[{role:"user",content:"Create the database"},{role:"assistant",content:"Created products, categories and orders."},{role:"user",content:"Retry"},{role:"assistant",content:"Schema already exists."},{role:"user",content:"Connect the database"},{role:"assistant",content:"Connected; catalog reads products."},{role:"user",content:"Redesign from the photo"},{role:"assistant",content:"Redesigned."}];
 const context=websiteConversationContext([{role:"user",content:"Find three competitor shops"},research,...later]);
 expect(context).toContain("sticky category bar");expect(context).toContain("Redesigned.");
});

it("forwards validated image parts through the shared session executor and model resolver",async()=>{
 const f=await fixture();const images=[{mimeType:"image/png",dataBase64:"reference"}];let seen:unknown;let selected:unknown;
 const executor=new CodeSessionRunExecutor({runner:{run:async input=>{seen=input;return {status:"completed"};}},control:{clearSession(){},registerController(){},unregisterController(){}},resolveModel:async(_ctx,input)=>{selected=input.images;return "configured-vision";}});
 await executor.execute({...f.input,images,extraSystemPromptLines:["visual scope"]});expect(seen).toMatchObject({extraSystemPromptLines:["visual scope"]});expect(selected).toEqual(images);expect(seen).toMatchObject({images,model:"configured-vision"});
});

it("treats a current photo appearance request as structural redesign rather than a historical color adjustment",()=>{
 const instructions=websiteReferenceInstructions("зроби мені вигляд сайта як на фото",1).join("\n");
 expect(instructions).toContain("FULL VISUAL REDESIGN");expect(instructions).toContain("templates/components AND styles");expect(instructions).toContain("historical and do not restrict");expect(instructions).toContain("passing build checks compilation, not visual similarity");
});
it.each(["зроби мені вигляд сайта як на фото; зміни тільки акцентний колір, решту залиш.","Make the website look like the image, but change only the accent color."])("preserves explicit narrow visual scope: %s",message=>{
 expect(websiteReferenceInstructions(message,1).join(" ")).not.toContain("FULL VISUAL REDESIGN");
});
it("does not add redesign instructions to a request without images or a screenshot bug report",()=>{
 expect(websiteReferenceInstructions("зроби мені вигляд сайта як на фото",0)).toEqual([]);
 expect(websiteReferenceInstructions("Fix the login error in this screenshot",1).join(" ")).not.toContain("FULL VISUAL REDESIGN");
});

it("reuses project media and deterministic filenames for screenshot resources",async()=>{
 const uploadMedia=vi.fn(async(_ctx:unknown,_company:string,_project:string,input:{name:string})=>({path:"references/"+input.name}) as never);
 const images=[{kind:"image",mimeType:"image/png",data:Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAAAElFTkSuQmCC","base64")},{kind:"document",mimeType:"text/plain",data:Buffer.from("notes")}];
 const paths=await storeWebsiteReferenceAssets({uploadMedia},ctx,"company","project",images);
 expect(uploadMedia).toHaveBeenCalledTimes(1);expect(uploadMedia).toHaveBeenCalledWith(ctx,"company","project",expect.objectContaining({targetDir:"references",workspaceSync:true,data:images[0]!.data}));
 expect(paths[0]).toMatchObject({width:1,height:1});expect(paths[0]!.path).toMatch(/^public\/references\/reference-[a-f0-9]{20}\.png$/);
 const again=await storeWebsiteReferenceAssets({uploadMedia},ctx,"company","project",images);expect(again).toEqual(paths);
 expect(websiteReferenceInstructions("make the website look like this image",1,paths).join(" ")).toContain(paths[0]!.path);
 expect(websiteReferenceInstructions("make the website look like this image",1,paths).join(" ")).toContain("Do not replace available photographs");
});
