import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import type { ChatRequest, ChatResult } from "@npati/omniroute-adapter";
import { createChatProjectIntentResolver } from "../apps/agent-api/src/chat-project-intent";
import { resolveChatCodeIntent } from "../apps/agent-api/src/code-intent-routing";

const auth = { workspaceId: "ws", userId: "owner", permissions: ["admin:all"] };
function fixture(value: unknown) {
  const chat = vi.fn(async (_request: ChatRequest) => ({ content: JSON.stringify(value) } as ChatResult));
  const log = { warn: vi.fn() };
  return { chat, log, resolve: createChatProjectIntentResolver({ engine: { chat }, getAIContext: async () => ({ model: "selected-model" }), log }) };
}
const creation = { intent: "CREATE_WEBSITE", confidence: 0.98, targets: [{ name: "Portfolio", kind: "website", framework: "HTML/CSS", reason: "Static presentation does not require a framework", criteria: ["static_content"] }] };

it("honors a complete semantic project decision when the company is the location, not the object to create", async () => {
  const f = fixture({ ...creation, coreCapability: null });
  const result = await f.resolve(auth, {
    message: 'У тестовій компанії «Audit RESUME» створи звичайний HTML/CSS/JavaScript сайт «V3 HTML» із заголовком V3_HTML. Запусти його.',
    activeCompanyId: "owned-company",
  });
  expect(result).toMatchObject({ source: "semantic", decision: { intent: "CREATE_WEBSITE", executable: true }, targets: [{ name: "Portfolio", framework: "HTML/CSS" }] });
  expect(result).not.toHaveProperty("coreCapability");
});

it.each(["api", "game", "mobile_app"] as const)("preserves the semantic universal Project kind %s independently of legacy projectType", async kind => {
  const f = fixture({ ...creation, coreCapability: null, targets: [{ ...creation.targets[0], kind, framework: kind === "mobile_app" ? "Expo" : "HTML/CSS" }] });
  expect(await f.resolve(auth, { message: "Please create the requested software project", activeCompanyId: "owned-company" })).toMatchObject({
    source: "semantic", decision: { targetDetails: { projectKind: kind } }, targets: [{ kind }],
  });
});

describe("semantic project routing", () => {
  it("keeps a Business Profile request on its native capability inside Company context", async () => {
    const f = fixture({ intent: "CHAT", confidence: 1, targets: [], entityRead: null, coreCapability: "npati_business_profile" });
    const result = await f.resolve(auth, { message: 'Create a Business Profile named "Stress DS1023 Business". Stage: operating; market: Kyiv; country: Ukraine; services: sourdough bread and coffee; audience: local families. This is a Business Profile, not a new AI company.', activeCompanyId: "owned-company" });
    expect(result).toMatchObject({ source: "semantic", decision: { intent: "CHAT" }, coreCapability: "npati_business_profile" });
  });
  it("does not accept invented core capabilities or let them override a coding intent", async () => {
    for (const value of [{ intent: "CHAT", confidence: 1, targets: [], coreCapability: "arbitrary.shell" }, { ...creation, coreCapability: "npati_business_profile" }]) {
      expect(await fixture(value).resolve(auth, { message: "Please prepare the requested result", activeCompanyId: "owned-company" })).not.toHaveProperty("coreCapability");
    }
  });
  it("uses the existing native transport as a classification-only schema with an explicit nullable metadata descriptor", async () => {
    const chat = vi.fn(async (request: ChatRequest) => {
      expect(request.tools?.map(tool => tool.function.name)).toEqual(["npati_classify_chat_intent"]);
      expect(request.toolChoice).toEqual({ type: "function", function: { name: "npati_classify_chat_intent" } });
      expect(request.tools![0]!.function.parameters.required).toContain("entityRead");
      return { content: "", toolCalls: [{ id: "classification", type: "function" as const, function: { name: "npati_classify_chat_intent", arguments: JSON.stringify({ intent: "CHAT", confidence: 1, targets: [], entityRead: { field: "projects", entityType: "company" } }) } }] };
    });
    const resolve = createChatProjectIntentResolver({ engine: { chat, supportsNativeTools: () => true }, getAIContext: async () => ({}), log: { warn: vi.fn() } });
    expect(await resolve(auth, { message: "List only this company's projects.", activeCompanyId: "owned-company", focusedEntityType: "company" })).toMatchObject({ decision: { intent: "CHAT" }, entityRead: { field: "projects", entityType: "company" } });
    expect(chat).toHaveBeenCalledOnce();
  });
  it.each([
    { field: "apiKey", entityType: "company" },
    { field: "description", entityType: "company", entityId: "model-invented-id" },
    { field: "description", entityType: "foreign-tenant" },
  ])("rejects unbounded model metadata references: %j", async entityRead => {
    const f = fixture({ intent: "CHAT", confidence: 1, targets: [], entityRead });
    const result = await f.resolve(auth, { message: "What is its description?", activeCompanyId: "owned-company", focusedEntityType: "company" });
    expect(result).not.toHaveProperty("entityRead");
    expect(result.decision.intent).toBe("CHAT");
  });
  it.each([
    { conversationHistory: [], conversationText: "" },
    { conversationHistory: [{ role: "user" as const, content: "Open the owned portal in Studio." }], conversationText: "Open the owned portal in Studio." },
  ])("resolves a named owned Project before classification so editing it from Company context needs no new-project clarification: %j", async ({ conversationHistory, conversationText }) => {
    const namedProject = vi.fn(async () => "owned-project");
    const chat = vi.fn(async (request: ChatRequest) => {
      const data = JSON.parse(request.messages[1]!.content as string);
      expect(data.hasActiveProject).toBe(true);
      return { content: JSON.stringify({ intent: "EDIT_WEBSITE", confidence: 1, targets: [] }) };
    });
    const resolve = createChatProjectIntentResolver({ engine: { chat }, getAIContext: async () => ({}), log: { warn: vi.fn() }, resolveNamedProject: namedProject });
    const message = 'In "Owned Portal" of company "Studio" change its heading. Keep the paragraph.';
    const result = await resolve(auth, { message, activeCompanyId: "owned-company", conversationHistory });
    expect(namedProject).toHaveBeenCalledWith(auth, message, "owned-company", conversationText);
    expect(result).toMatchObject({ source: "semantic", decision: { intent: "EDIT_WEBSITE", needsClarification: false, executable: true }, targets: [] });
    expect(chat).toHaveBeenCalledOnce();
  });
  it("keeps an owned named Agent deletion on management while a Project is selected", async () => {
    const chat = vi.fn(async () => ({ content: JSON.stringify({ intent: "EDIT_PROJECT", confidence: 1, targets: [] }) }));
    const resolve = createChatProjectIntentResolver({ engine: { chat }, getAIContext: async () => ({}), log: { warn: vi.fn() }, listAgentNames: async () => ["Designer", "Reviewer", "Accessibility Reviewer"] });
    const result = await resolve(auth, { message: 'Delete only the agent Accessibility Reviewer from company Studio. Keep Designer and Reviewer.', activeCompanyId: "studio", activeProjectId: "site" });
    expect(result).toMatchObject({ source: "guard", decision: { intent: "CHAT" }, targets: [] });
    // The classifier names the owning record, but its EDIT_PROJECT answer cannot turn the guarded request into code work.
    expect(chat).toHaveBeenCalledOnce();
  });
  it("does not treat an ordinary action word as a named Agent mutation", async () => {
    const chat = vi.fn(async () => ({ content: JSON.stringify({ intent: "EDIT_PROJECT", confidence: 1, targets: [] }) }));
    const resolve = createChatProjectIntentResolver({ engine: { chat }, getAIContext: async () => ({}), log: { warn: vi.fn() }, listAgentNames: async () => ["Add", "Review"] });
    expect((await resolve(auth, { message: "Add navigation to the current website.", activeCompanyId: "studio", activeProjectId: "site" })).decision.intent).toBe("EDIT_PROJECT");
    expect(chat).toHaveBeenCalledOnce();
  });
  it("finishes cancellation even when the routing provider ignores its signal", async () => {
    const f = fixture(creation), controller = new AbortController();
    f.chat.mockImplementationOnce(() => new Promise(() => undefined));
    const pending = f.resolve(auth, { message: "Build a website", signal: controller.signal });
    await vi.waitFor(() => expect(f.chat).toHaveBeenCalledOnce());
    controller.abort(new Error("cancel ignored provider"));
    await expect(pending).rejects.toThrow("cancel ignored provider");
    expect(f.log.warn).not.toHaveBeenCalled();
  });

  it("preserves deterministic onboarding help without a classifier call", async () => {
    const f = fixture(creation);
    expect((await f.resolve(auth, { message: "Поясніть, як працює агент NPATI" })).decision.intent).toBe("CHAT");
    expect(f.chat).not.toHaveBeenCalled();
  });

  it.each([false, true])("keeps edits to a current or earlier attached workbook on the document path: %s", async previous => {
    const f = fixture(creation);
    const result = await f.resolve(auth, { message: "Додай новий стовпець та поверни змінений файл",
      ...(previous ? { conversationHistory: [{ role: "user", content: "[[npati-attachment:document:11111111-1111-4111-8111-111111111111:roadmap.xlsx]]" }] }
        : { attachmentNames: ["roadmap.xlsx"] }) });
    expect(result).toMatchObject({ source: "deterministic", decision: { intent: "CHAT" }, targets: [] });
    expect(f.chat).not.toHaveBeenCalled();
  });

  it.each([
    "додай до таблиці, інформацію, про створений цей сайт, блоки фото, відео якого формату.",
    "я тобі в чат завантажив таблицю, і попросив змінити саму таблицю, і у таблицю додати інформацію про цей сат, у саму таблицю.",
    "Add details about the HTML table on this website to the attached spreadsheet.",
  ])("uses the attached workbook as the edit target in a project chat: %s", async message => {
    const f = fixture({ intent: "EDIT_WEBSITE", confidence: 0.99, targets: [] });
    const result = await f.resolve(auth, { message, activeProjectId: "project", attachmentNames: ["bouquets.xlsx"] });
    expect(result).toMatchObject({ decision: { intent: "CHAT" }, spreadsheetEdit: true, coreRoute: { format: "table" } });
    expect(f.chat).not.toHaveBeenCalled();
  });

  it("keeps an explicit website edit when a workbook is attached as input", async () => {
    const f = fixture({ intent: "EDIT_WEBSITE", confidence: 0.99, targets: [] });
    const result = await f.resolve(auth, { message: "Update the HTML table on the website using the attached spreadsheet.",
      activeProjectId: "project", attachmentNames: ["bouquets.xlsx"] });
    expect(result.decision.intent).toBe("EDIT_WEBSITE");
    expect(result.spreadsheetEdit).toBeUndefined();
    expect(JSON.parse(f.chat.mock.calls[0]![0].messages[1]!.content)).toMatchObject({ attachmentNames: ["bouquets.xlsx"] });
  });

  it.each([{ message: "Add a database table", activeProjectId: undefined }, { message: "Add a column", activeProjectId: "project" }])(
    "retains semantic project/data routing despite a spreadsheet when explicitly requested: %j", async input => {
      const f = fixture({ intent: "ADD_DATA_MODEL", confidence: 0.99, targets: [] });
      expect((await f.resolve(auth, { ...input, attachmentNames: ["roadmap.xlsx"] })).decision.intent).toBe("ADD_DATA_MODEL");
      expect(f.chat).toHaveBeenCalledOnce();
    });

  it("does not route an already cancelled request", async () => {
    const f = fixture(creation), controller = new AbortController();
    controller.abort(new Error("cancelled before routing"));
    await expect(f.resolve(auth, { message: "Build a website", signal: controller.signal })).rejects.toThrow("cancelled before routing");
    expect(f.chat).not.toHaveBeenCalled();
  });

  it("propagates cancellation to the provider and never converts it into fallback execution", async () => {
    const f = fixture(creation), controller = new AbortController();
    f.chat.mockImplementationOnce(async request => {
      expect(request.signal).toBeDefined();
      controller.abort(new Error("cancelled during routing"));
      expect(request.signal?.aborted).toBe(true);
      return { content: JSON.stringify(creation) };
    });
    await expect(f.resolve(auth, { message: "Build a website", signal: controller.signal })).rejects.toThrow("cancelled during routing");
    expect(f.log.warn).not.toHaveBeenCalled();
  });

  it("sends only the opening of a large guarded Business specification to the classifier", async () => {
    const f = fixture(creation);
    const message = "Create a business profile named Context Studio\n" + "Background data. ".repeat(6250);
    expect((await f.resolve(auth, { message })).decision.intent).toBe("CHAT");
    expect(f.chat).toHaveBeenCalledOnce();
    // The guarded message itself is cut to its opening; the router instructions are measured on their own, so a new
    // routing rule (V6 step 04) does not read as an uncut message.
    const [system, user] = f.chat.mock.calls[0]![0].messages;
    expect(String(user!.content).length).toBeLessThan(6_000);
    expect(String(system!.content).length).toBeLessThan(18_000);
  });

  it("redacts credentials and personal data from the routing request and history", async () => {
    const f = fixture(creation);
    await f.resolve(auth, { message: "Build a website. Contact alice@example.com with sk-proj-1234567890abcdef1234567890",
      conversationHistory: [{ role: "user", content: "Contact prior@example.com with sk-proj-abcdef1234567890abcdef1234567890" }] });
    expect(f.chat).toHaveBeenCalledOnce();
    const sent = JSON.stringify(f.chat.mock.calls);
    expect(sent).not.toContain("alice@example.com");
    expect(sent).not.toContain("prior@example.com");
    expect(sent).not.toContain("sk-proj-");
    expect(sent).toContain("[REDACTED");
  });

  it.each([
    "Create a company named NovaScale with five agents",
    "Create a business profile named Context Studio",
    "Now add a goal to this business: Reach 100 customers",
    "Fill Recommended Prompts for the selected company's agents",
    "Delete everything that was just created",
  ])("keeps recognized settings requests on CHAT even when the classifier answers with a project: %s", async message => {
    const f = fixture(creation);
    expect(await f.resolve(auth, { message })).toMatchObject({
      source: "guard", decision: { intent: "CHAT", isProjectIntent: false }, targets: [],
    });
    expect(f.chat).toHaveBeenCalledOnce();
  });

  it("keeps an automation request inside a website conversation out of the Coding Agent", async () => {
    const f = fixture(creation);
    const message = "Створи автоматизацію для пекарні: щопонеділка о 9:00 агент Марко готує план постів для Instagram на тиждень.";
    const result = await f.resolve(auth, { message, activeCompanyId: "company", activeProjectId: "project" });
    expect(result).toMatchObject({ source: "guard", decision: { intent: "CHAT" } });
    // The route passes a guard decision on, and a CHAT decision is never turned into a run by a session binding.
    expect(resolveChatCodeIntent({ message, projectIntent: result.decision.intent, codingEnabled: true, companyId: "company", projectId: "project", projectKind: "website", sessionBound: true })).toEqual({ mode: "chat" });
    expect(resolveChatCodeIntent({ message, codingEnabled: true, companyId: "company", projectId: "project", projectKind: "website", sessionBound: true })).toMatchObject({ mode: "run" });
  });

  it("binds an owned Company named in the message for the classifier, separately from Business Profiles", async () => {
    const chat = vi.fn(async (_request: ChatRequest) => ({ content: JSON.stringify({ intent: "CHAT", confidence: 1, targets: [], entityRead: null, coreCapability: "npati_company_action", coreMutation: true, externalResearch: false }) } as ChatResult));
    const resolve = createChatProjectIntentResolver({ engine: { chat }, getAIContext: async () => ({}), log: { warn: vi.fn() },
      listCompanyNames: async () => ["R3 Логістика", "Other Co"], listBusinessNames: async () => ["R3 Пекарня"] });
    const result = await resolve(auth, { message: "Зміни опис компанії «R3 Логістика» на «Швидка доставка».", activeCompanyId: "company" });
    const request = chat.mock.calls[0]![0];
    const payload = JSON.parse(String(request.messages[1]!.content));
    expect(payload).toMatchObject({ mentionedCompanies: ["R3 Логістика"], mentionedBusinesses: [] });
    expect(String(request.messages[0]!.content)).toContain("mentionedCompanies are owned AI Company names");
    expect(result).toMatchObject({ coreRoute: { capability: "npati_company_action", mutation: true, research: false } });
    expect(String(request.messages[0]!.content)).toContain("Remembering a fact for an AI Company (not a Business Profile) is npati_company_action");
    // V6 step 14: a plain lasting fact about the selected Company is remembered without a "remember" cue.
    expect(String(request.messages[0]!.content)).toContain("a plain lasting fact about it");
    expect(String(request.messages[0]!.content)).toContain('returns npati_business_profile with additionalCoreCapabilities ["npati_company_action"]');
    expect(String(request.messages[0]!.content)).toContain("Deleting a Business Profile on its own is npati_business_profile with coreMutation true");
  });

  it("keeps a Business Memory read out of the Coding Agent of an active, session-bound code Project", async () => {
    const f = fixture({ intent: "CHAT", confidence: 0.97, targets: [], entityRead: null, coreCapability: "npati_workspace_action", coreMutation: false, assignsWorkToCompanyAgent: false });
    const message = 'Welchen Lieferantencode haben wir für das Business "Nordbrot" gespeichert? Antworte auf Deutsch.';
    const result = await f.resolve(auth, { message, activeCompanyId: "company", activeProjectId: "project" });
    expect(result).toMatchObject({ decision: { intent: "CHAT" }, coreRoute: { capability: "npati_workspace_action", mutation: false } });
    const system = String(f.chat.mock.calls[0]![0].messages[0]!.content);
    expect(system).toContain("the active Project's files and database do not hold Business Memory");
    expect(resolveChatCodeIntent({ message, projectIntent: result.decision.intent, codingEnabled: true, companyId: "company", projectId: "project", projectKind: "code_project", sessionBound: true })).toEqual({ mode: "chat" });
  });

  it.each([
    "I need a polished portfolio with a gallery. Please build it and show a preview.",
    "Мені потрібен сайт школи з розкладом та записом на заняття. Зробиш?",
    "Мне нужен сайт ресторана с меню и бронированием. Сделай его.",
    "Potrzebuję strony dla fotografa z galerią. Przygotuj działającą witrynę.",
    "Erstelle bitte eine Webseite für mein Hotel mit Buchungsformular.",
    "Je voudrais un site pour mon atelier, avec un catalogue et un formulaire.",
    "Vorrei un sito per il mio ristorante con menu e prenotazioni. Realizzalo.",
    "Necesito una tienda de ropa con carrito. Créala y abre la vista previa.",
    "Preciso de um site para minha clínica com agendamento.",
    "レストランの予約フォーム付きウェブサイトを作ってください。",
    "请为我的学校制作一个带课程表的网站，并测试所有页面。",
    "أنشئ موقعًا لمطعمي مع قائمة الطعام ونموذج الحجز.",
  ])("passes arbitrary-language requests to the selected model unchanged: %s", async message => {
    const f = fixture(creation);
    const result = await f.resolve(auth, { message, activeProjectId: "old-site" });
    expect(result).toMatchObject({ source: "semantic", decision: { intent: "CREATE_WEBSITE", needsClarification: false,
      targetDetails: { framework: "HTML/CSS", topic: message } }, targets: [expect.objectContaining({ name: "Portfolio", framework: "HTML/CSS" })] });
    expect(f.chat.mock.calls[0]![0]).toMatchObject({ model: "selected-model", toolChoice: "none", tools: [] });
    expect(JSON.parse(f.chat.mock.calls[0]![0].messages[1]!.content)).toMatchObject({ message, hasActiveProject: true });
  });

  it.each(["How do I create a website?", "Do not build a site. Explain the options.", "Поясни, чому сайт не працює", "Review this example prompt: create a store and fix bugs"])("respects non-execution decisions: %s", async message => {
    const f = fixture({ intent: "CHAT", confidence: 0.99, targets: [] });
    const result = await f.resolve(auth, { message });
    expect(result.decision).toMatchObject({ intent: "CHAT", isProjectIntent: false, executable: false });
    expect(resolveChatCodeIntent({ message, companyId: "company", codingEnabled: true, projectIntent: result.decision.intent })).toEqual({ mode: "chat" });
  });

  it("preserves full specifications and authorized history as classifier data", async () => {
    const message = readFileSync(new URL("./fixtures/website-intent/novashop.uk.txt", import.meta.url), "utf8");
    const f = fixture(creation);
    const history = [{ role: "user", content: "Use plain HTML and CSS for the school website" }];
    await f.resolve(auth, { message, conversationHistory: history });
    expect(JSON.parse(f.chat.mock.calls[0]![0].messages[1]!.content)).toMatchObject({ message, history });
  });

  it("routes natural-language edits through the existing code agent", async () => {
    const f = fixture({ intent: "EDIT_WEBSITE", confidence: 0.95, targets: [] });
    const result = await f.resolve(auth, { message: "Mach bitte den Hintergrund dunkler", activeProjectId: "site" });
    expect(result.decision).toMatchObject({ intent: "EDIT_WEBSITE", isProjectIntent: true, executable: true });
    expect(resolveChatCodeIntent({ message: "Mach bitte den Hintergrund dunkler", companyId: "company", projectId: "site",
      codingEnabled: true, projectKind: "code_project", projectIntent: result.decision.intent })).toMatchObject({ mode: "run", intent: "EDIT_CODE" });
  });

  it.each([{ intent: "DELETE_EVERYTHING", confidence: 1 }, { ...creation, confidence: 0.2 }, { ...creation, targets: [{ name: "x", kind: "website", framework: "shell" }] }])("rejects invalid or uncertain model decisions", async value => {
    const f = fixture(value);
    expect(await f.resolve(auth, { message: "Створи сайт на HTML/CSS" })).toMatchObject({ source: "deterministic", decision: { intent: "CREATE_WEBSITE" } });
    expect(f.log.warn).toHaveBeenCalledOnce();
  });

  it("keeps routing available when the provider fails without logging the user's text", async () => {
    const f = fixture(null);
    f.chat.mockRejectedValueOnce(new Error("private provider details"));
    expect(await f.resolve(auth, { message: "Create a website on HTML/CSS" })).toMatchObject({ source: "deterministic", decision: { intent: "CREATE_WEBSITE" } });
    expect(JSON.stringify(f.log.warn.mock.calls)).not.toContain("private");
  });
});

it("edits the selected site from a visual reference without routing to a new project",async()=>{
 const f=fixture(creation);const result=await f.resolve(auth,{message:"зроби мені вигляд сайта як на фото",activeProjectId:"existing",activeCompanyId:"company",attachmentNames:["reference.png"]});
 expect(result.decision.intent).toBe("EDIT_WEBSITE");expect(result.targets).toEqual([]);expect(f.chat).not.toHaveBeenCalled();
 const explicit=await f.resolve(auth,{message:"створи новий сайт як на фото",activeProjectId:"existing",activeCompanyId:"company"});expect(explicit.decision.intent).toBe("CREATE_WEBSITE");
});

it("selects an existing row-update capability in the same semantic routing call",async()=>{const f=fixture({intent:"EDIT_DATA_MODEL",confidence:.99,targets:[],rowCapability:"project.data.rows.update"});const r=await f.resolve(auth,{message:"Update the existing dev product price",activeProjectId:"project"});expect(r.rowCapability).toBe("project.data.rows.update");expect(f.chat).toHaveBeenCalledOnce();expect(f.chat.mock.calls[0][0].reasoningMode).toBe("disabled");});
it("ignores fabricated row capabilities and keeps schema editing on its existing executor",async()=>{const f=fixture({intent:"EDIT_DATA_MODEL",confidence:.99,targets:[],rowCapability:"project.data.sql.exec"});expect((await f.resolve(auth,{message:"Add a column to products",activeProjectId:"project"})).rowCapability).toBeUndefined();});

it("does not turn a capability question into a row mutation",async()=>{const f=fixture({intent:"CHAT",confidence:.99,targets:[],rowCapability:"project.data.rows.update"});expect((await f.resolve(auth,{message:"Can you update product prices?",activeProjectId:"project"})).rowCapability).toBeUndefined();});
it("keeps a new table with test rows on the schema executor instead of the row-only path",async()=>{const f=fixture({intent:"ADD_DATA_MODEL",confidence:.99,targets:[],rowCapability:"project.data.rows.create"});const r=await f.resolve(auth,{message:"Create a disposable table stress_scratch with id UUID and note text. Insert TEST_SCRATCH_731 and read it back.",activeProjectId:"project"});expect(r.decision.intent).toBe("ADD_DATA_MODEL");expect(r.rowCapability).toBeUndefined();});
it("routes an existing-row update labelled EDIT_PROJECT to the row capability the coding executor lacks",async()=>{const f=fixture({intent:"EDIT_PROJECT",confidence:.99,targets:[],rowCapability:"project.data.rows.update"});const r=await f.resolve(auth,{message:"In the dev DB set test_note of STRESS_PRODUCT_UPDATED_732 to NOTE_CONTEXT_733.",activeProjectId:"project"});expect(r.rowCapability).toBe("project.data.rows.update");});
it("keeps a schema field removal on the schema executor even with a row capability attached",async()=>{const f=fixture({intent:"EDIT_PROJECT",confidence:.99,targets:[],schemaChange:true,rowCapability:"project.data.rows.update"});expect((await f.resolve(auth,{message:"Remove only field test_note from dev products using schema tools and dry-run. Preserve rows.",activeProjectId:"project"})).rowCapability).toBeUndefined();});
it("tells the classifier which owned Company Agents the message names",async()=>{const chat=vi.fn(async(_r:ChatRequest)=>({content:JSON.stringify({intent:"CHAT",confidence:.99,targets:[]})} as ChatResult));const resolve=createChatProjectIntentResolver({engine:{chat},getAIContext:async()=>({model:"m"}),log:{warn:vi.fn()},listAgentNames:async()=>["Accessibility Reviewer","Designer","Add"]});const r=await resolve(auth,{message:"In \"Stress Studio\", explain how Accessibility Reviewer and Designer collaborate on project reviews.",activeProjectId:"project"});expect(r.decision.intent).toBe("CHAT");const payload=JSON.parse(String(chat.mock.calls[0]![0].messages[1]!.content));expect(payload.mentionedCompanyAgents).toEqual(["Accessibility Reviewer","Designer"]);});
