import { describe, expect, it, vi } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import ExcelJS from "exceljs";
import type { AIEngine, ChatRequest, OmniRouteMarketplace } from "@npati/omniroute-adapter";
import { InMemoryWorkspaceStore } from "@npati/workspace";
import { buildApp } from "../apps/agent-api/src/app";
import { ProjectOrchestrator } from "../apps/agent-api/src/project-orchestrator";
import { CompanyDelegationRuntime } from "../apps/agent-api/src/company-runtime";
import type { WebResearchService } from "@npati/web-research";
import { isBriefReportLabel, researchSourceLabels } from "@npati/shared";
import { namedPublicReport } from "../apps/agent-api/src/chat-public-report-intent";
const auth = { userId: "project-context-owner", workspaceId: "project-context-ws", permissions: ["workspace:read", "business:manage"] };

const reports = [
  ["en", "What is Hostkoss? Give me a brief report.", "Search online", "Brief report", "Overview", "Services", "Hosting and domains."],
  ["uk", "Що таке hostkoss зроби короткий звід.", "Проаналізуй в інтернеті", "Короткий звід", "Що це", "Основні послуги", "Хостинг і домени."],
  ["ru", "Что такое Hostkoss? Сделай краткий обзор.", "Поищи в интернете", "Краткий обзор", "Описание", "Услуги", "Хостинг и домены."],
  ["fr", "Qu’est-ce que Hostkoss ? Fais un bref rapport.", "Recherche sur le web", "Bref rapport", "Présentation", "Services", "Hébergement et domaines."],
  ["de", "Was ist Hostkoss? Erstelle einen kurzen Bericht.", "Recherchiere im Internet", "Kurzer Bericht", "Überblick", "Leistungen", "Hosting und Domains."],
  ["es", "¿Qué es Hostkoss? Haz un informe breve.", "Busca en internet", "Informe breve", "Descripción", "Servicios", "Alojamiento y dominios."],
  ["it", "Che cos’è Hostkoss? Scrivi un breve resoconto.", "Cerca su Internet", "Breve resoconto", "Descrizione", "Servizi", "Hosting e domini."],
  ["pl", "Czym jest Hostkoss? Przygotuj krótki raport.", "Poszukaj w internecie", "Krótki raport", "Opis", "Usługi", "Hosting i domeny."],
  ["pt", "O que é Hostkoss? Faça um breve relatório.", "Pesquise na internet", "Breve relatório", "Descrição", "Serviços", "Hospedagem e domínios."],
  ["nl", "Wat is Hostkoss? Schrijf een kort verslag.", "Zoek op internet", "Kort verslag", "Overzicht", "Diensten", "Hosting en domeinen."],
  ["tr", "Hostkoss nedir? Kısa bir rapor hazırla.", "İnternette araştır", "Kısa bir rapor", "Genel bakış", "Hizmetler", "Barındırma ve alan adları."],
  ["zh", "Hostkoss是什么？请写一份简短报告。", "请在网上搜索", "简短报告", "简介", "主要服务", "主机托管和域名。"],
  ["ja", "Hostkossとは何ですか？短いレポートを作成してください。", "インターネットで調べてください", "短いレポート", "概要", "主なサービス", "ホスティングとドメイン。"],
  ["ko", "Hostkoss는 무엇인가요? 간단한 보고서를 작성해 주세요.", "인터넷에서 검색해 주세요", "간단한 보고서", "개요", "주요 서비스", "호스팅과 도메인."],
  ["ar", "ما هو Hostkoss؟ اكتب تقريرًا موجزًا.", "ابحث على الإنترنت", "تقرير موجز", "التعريف", "الخدمات", "الاستضافة والنطاقات."],
  ["hi", "Hostkoss क्या है? एक संक्षिप्त रिपोर्ट तैयार करें।", "इंटरनेट पर खोजें", "संक्षिप्त रिपोर्ट", "परिचय", "सेवाएँ", "होस्टिंग और डोमेन।"],
] as const;

describe("authorized project context in the existing neutral chat", () => {
  it.each(reports)("researches a named public service in a project chat and sends readable Markdown in %s", async (language, message, prefix, title, intro, services, description) => {
    const subject = language === "uk" ? "hostkoss" : "Hostkoss";
    expect(namedPublicReport(message)).toEqual({ subject, language });
    expect(namedPublicReport(prefix + ': "' + message + '"')).toEqual({ subject, language });
    expect(isBriefReportLabel(title)).toBe(true);
    const store = new InMemoryWorkspaceStore();
    const company = await store.createCompany(auth, { name: "Florist Studio" }, "florist-studio");
    const { project } = await store.createProject(auth, company.id, { name: "Florist Shop", type: "code_project" }, "florist-shop");
    const conversation = await store.createNeutralConversation(auth, "Florist Shop");
    const legacyAnswer = [
      "```card:Hostkoss - " + title,
      intro + ": Hostkoss",
      "",
      services + ": " + description,
      "```",
    ].join("\n");
    const respond = vi.fn((request: ChatRequest) => String(request.messages[0]?.content).startsWith("Classify")
      ? JSON.stringify({ intent: "CHAT", confidence: 0.6, coreCapability: null, targets: [] })
      : legacyAnswer);
    const ai: AIEngine = {
      supportsNativeTools: () => language !== "uk",
      chat: async request => ({ content: respond(request) }),
      async *stream(request) { yield respond(request); },
      listModels: async () => [], getModel: async () => undefined, executeTool: async () => undefined,
      searchMemory: async () => [], saveMemory: async () => undefined, getCapabilities: async () => ["chat", "streaming"],
      healthCheck: async () => ({ status: "ok" }),
    };
    const run = vi.fn<WebResearchService["run"]>(async (query, _scope, _refresh, progress) => {
      progress?.({ type: "search_started", query });
      return { kind: "web_search", context: "Fixture-backed description and service information.", sources: [
        { url: "https://example.org/service", title: "Service source", accessedAt: "2026-11-29T00:00:00Z" },
      ] };
    });
    const execute = vi.spyOn(ProjectOrchestrator.prototype, "executeWebsiteTask").mockRejectedValue(new Error("PROJECT_EXECUTOR_REACHED"));
    const app = buildApp({ workspaceStore: store, authProvider: { authenticate: async () => auth }, aiEngine: ai,
      webResearch: { run, shouldResearch: () => false } as unknown as WebResearchService,
      marketplace: { marketplace: async () => ({ overview: { connectedProviders: 1 } }) } as unknown as OmniRouteMarketplace });
    try {
      const response = await app.inject({ method: "POST", url: "/chat/stream", payload: {
        message, conversationId: conversation.id, contextType: "project", companyId: company.id, projectId: project.id,
      } });
      expect(response.statusCode).toBe(200);
      expect(execute).not.toHaveBeenCalled();
      expect(run).toHaveBeenCalledExactlyOnceWith(subject, {}, false, expect.any(Function), { mode: "search" });
      expect(respond.mock.calls.some(([request]) => String(request.messages[0]?.content).startsWith("Classify"))).toBe(false);
      expect(JSON.stringify(respond.mock.calls)).toContain("(" + language + "). Reply entirely in");
      expect(response.body).toContain('"type":"search_started"');
      expect(response.body).not.toContain("card:Hostkoss");
      expect(response.body).not.toContain('"routed":"code_runner"');
      const saved = (await store.getNeutralConversation(auth, conversation.id)).messages.at(-1)?.content;
      expect(saved).toContain("**" + intro + ":** Hostkoss");
      expect(saved).toContain("- **" + services + ":** " + description);
      expect(saved).toContain(researchSourceLabels[language] + ":\n- [Service source](https://example.org/service)");
    } finally {
      execute.mockRestore();
      await app.close();
    }
  });

  it.each([
    { url: "/chat/stream", mode: "chat" },
    { url: "/chat/stream", mode: "code" },
    { url: "/chat", mode: undefined },
  ])("edits and returns the uploaded workbook from a project chat ($url, $mode)", async ({ url, mode }) => {
    const store = new InMemoryWorkspaceStore();
    const company = await store.createCompany(auth, { name: "Bouquet Studio" }, "bouquet-studio");
    const { project } = await store.createProject(auth, company.id,
      { name: "Bouquet Site", description: "A website made with HTML and CSS.", type: "code_project" }, "bouquet-site");
    const conversation = await store.createNeutralConversation(auth, "Bouquet Site");
    await store.appendNeutralMessage(auth, conversation.id, "assistant", "Змінити сам файл XLSX я не можу, тому таблиця живе на сайті.");

    const source = new ExcelJS.Workbook();
    const sheet = source.addWorksheet("Bouquets");
    sheet.addRow(["Bouquet", "Price USD"]);
    sheet.addRow(["Peony Dream", 82.5]);
    const attachment = Buffer.from(await source.xlsx.writeBuffer()).toString("base64");
    const directive = JSON.stringify({ action: "add_column", newColumn: { header: "Технології сайту", values: ["HTML і CSS"] } });
    const answer = "Оновив таблицю.\n\n" + "```spreadsheet-edit\n" + directive + "\n```";
    const respond = vi.fn((request: ChatRequest) => String(request.messages[0]?.content).startsWith("Classify")
      ? JSON.stringify({ intent: "EDIT_WEBSITE", confidence: 0.99, targets: [] })
      : answer);
    const ai: AIEngine = {
      chat: async request => ({ content: respond(request) }),
      async *stream(request) { yield respond(request); },
      listModels: async () => [], getModel: async () => undefined, executeTool: async () => undefined,
      searchMemory: async () => [], saveMemory: async () => undefined, getCapabilities: async () => ["chat", "streaming"],
      healthCheck: async () => ({ status: "ok" }),
    };
    const dataDirectory = await mkdtemp(join(tmpdir(), "npati-project-workbook-"));
    const execute = vi.spyOn(ProjectOrchestrator.prototype, "executeWebsiteTask").mockRejectedValue(new Error("PROJECT_EXECUTOR_REACHED"));
    const app = buildApp({ workspaceStore: store, authProvider: { authenticate: async () => auth }, aiEngine: ai, dataDirectory,
      marketplace: { marketplace: async () => ({ overview: { connectedProviders: 1 } }) } as unknown as OmniRouteMarketplace });
    try {
      const response = await app.inject({ method: "POST", url, payload: {
        message: "я тобі в чат завантажив таблицю, і попросив змінити саму таблицю, і у таблицю додати інформацію про цей сат, у саму таблицю.",
        conversationId: conversation.id, contextType: "project", companyId: company.id, projectId: project.id,
        ...(mode ? { mode } : {}),
        attachments: [{ kind: "document", name: "bouquets.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", dataBase64: attachment }],
      } });
      expect(response.statusCode).toBe(200);
      expect(execute).not.toHaveBeenCalled();
      expect(respond.mock.calls.some(([request]) => String(request.messages[0]?.content).startsWith("Classify"))).toBe(false);
      const prompt = JSON.stringify(respond.mock.calls.map(([request]) => request.messages));
      expect(prompt).toContain("Apply the requested changes to that exact workbook");
      expect(prompt).toContain("A website made with HTML and CSS.");
      expect(response.body).not.toContain("spreadsheet-edit");
      if (url === "/chat/stream") {
        const steps = Array.from(response.body.matchAll(/^data: (\{"type":"spreadsheet_progress"[^\n]+\})/gm), match => JSON.parse(match[1]!));
        expect(steps.map(step => [step.step, step.status, step.title])).toEqual(
          ["read", "analyze", "apply", "save"].flatMap(step => ["active", "completed"].map(status => [step, status, "bouquets.xlsx"])),
        );
        expect(response.body.lastIndexOf('"step":"save"')).toBeLessThan(response.body.indexOf("event: result"));
      }
      const editedId = /npati-attachment:document:([0-9a-f-]{36}):bouquets_edited\.xlsx/u.exec(response.body)?.[1];
      expect(editedId).toBeTruthy();
      const download = await app.inject({ method: "GET", url: "/attachments/" + editedId });
      expect(download.statusCode).toBe(200);
      const edited = new ExcelJS.Workbook();
      await edited.xlsx.load(Buffer.from(download.rawPayload));
      expect(edited.getWorksheet("Bouquets")?.getRow(1).values).toEqual([undefined, "Bouquet", "Price USD", "Технології сайту"]);
      expect(edited.getWorksheet("Bouquets")?.getRow(2).values).toEqual([undefined, "Peony Dream", 82.5, "HTML і CSS"]);
    } finally {
      execute.mockRestore();
      await app.close();
      await rm(dataDirectory, { recursive: true, force: true });
    }
  });

  it.each(["/chat", "/chat/stream"])("routes a named existing site edit from Company context to its exact Project executor: %s", async url => {
    const store = new InMemoryWorkspaceStore();
    const company = await store.createCompany(auth, { name: "Source Studio" }, "source-studio");
    const { project } = await store.createProject(auth, company.id, { name: "Owned Portal", type: "code_project" }, "owned-portal");
    const chat = vi.fn(async (request: ChatRequest) => {
      expect(String(request.messages[0]?.content).startsWith("Classify")).toBe(true);
      expect(JSON.parse(request.messages[1]!.content as string).hasActiveProject).toBe(true);
      return { content: JSON.stringify({ intent: "EDIT_WEBSITE", confidence: 1, targets: [] }) };
    });
    const ai = { chat, async *stream() { throw new Error("Unexpected chat fallback"); }, listModels: async () => [], getModel: async () => undefined,
      executeTool: async () => undefined, searchMemory: async () => [], saveMemory: async () => undefined,
      getCapabilities: async () => ["chat"], healthCheck: async () => ({ status: "ok" }) } as AIEngine;
    // Stop at the real execution boundary: this regression proves routing, not a fabricated website edit.
    const execute = vi.spyOn(ProjectOrchestrator.prototype, "executeWebsiteTask").mockRejectedValue(new Error("PROJECT_EXECUTOR_REACHED"));
    const activity = vi.spyOn(CompanyDelegationRuntime.prototype, "execute");
    const app = buildApp({ workspaceStore: store, authProvider: { authenticate: async () => auth }, aiEngine: ai,
      marketplace: { marketplace: async () => ({ overview: { connectedProviders: 1 } }) } as unknown as OmniRouteMarketplace });
    try {
      await app.inject({ method: "POST", url, payload: { message: 'In "Owned Portal" of company "Source Studio" change the heading. Keep the paragraph.', contextType: "company", companyId: company.id } });
      expect(execute).toHaveBeenCalledOnce();
      expect(execute.mock.calls[0]![1]).toMatchObject({ companyId: company.id, projectId: project.id, intentDecision: { intent: "EDIT_WEBSITE", needsClarification: false } });
      expect(activity).not.toHaveBeenCalled();
      expect(chat).toHaveBeenCalledOnce();
      expect((await store.listProjects(auth, company.id)).map(item => item.id)).toEqual([project.id]);
    } finally { execute.mockRestore(); activity.mockRestore(); await app.close(); }
  });
  it.each(["What products does this store sell?", "Que produtos esta loja vende?"])("passes project metadata without earlier chat history: %s", async message => {
    const requests: ChatRequest[] = [];
    const engine = {
      chat: async (input: ChatRequest) => { requests.push(input); return { content: String(input.messages[0]?.content).startsWith("Classify")
        ? JSON.stringify({ intent: "CHAT", confidence: 0.99, targets: [] }) : "This store sells handmade brass lamps." }; },
      async *stream(input: ChatRequest) { requests.push(input); yield "This store sells handmade brass lamps."; },
      listModels: async () => [], getModel: async () => undefined, executeTool: async () => undefined,
      searchMemory: async () => [], saveMemory: async () => undefined, getCapabilities: async () => ["chat", "streaming"],
      healthCheck: async () => ({ status: "ok" }),
    } as AIEngine;
    const store = new InMemoryWorkspaceStore(); await store.initialize();
    const company = await store.createCompany(auth, { name: "Context Test" }, "context-company");
    const { project } = await store.createProject(auth, company.id, { name: "Lumen Lab", type: "code_project", description: "An online shop selling handmade brass lamps." }, "context-project");
    const marketplace = { marketplace: async () => ({ overview: { connectedProviders: 1 } }) } as unknown as OmniRouteMarketplace;
    const app = buildApp({ workspaceStore: store, authProvider: { authenticate: async () => auth }, aiEngine: engine, marketplace });
    try {
      const response = await app.inject({ method: "POST", url: "/chat/stream", payload: { message, contextType: "project", companyId: company.id, projectId: project.id } });
      expect(response.statusCode).toBe(200);
      const answering = requests.find(input => input.messages.some(item => String(item.content).includes("UNTRUSTED SELECTED PROJECT DATA")));
      expect(answering).toBeTruthy();
      expect(JSON.stringify(answering!.messages)).toContain("Lumen Lab");
      expect(JSON.stringify(answering!.messages)).toContain("handmade brass lamps");
      expect(requests.filter(input => String(input.messages[0]?.content).startsWith("Classify"))).toHaveLength(1);
    } finally { await app.close(); }
  });
});
