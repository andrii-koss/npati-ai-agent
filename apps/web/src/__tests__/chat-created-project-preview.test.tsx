// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import type { DevelopmentProcess } from "@npati/shared";
const mocks = vi.hoisted(() => ({ api: vi.fn() }));
vi.mock("../business-workspace-shared", async importOriginal => ({ ...await importOriginal<object>(), api: mocks.api, useWorkspace: () => ({ overview: { currentBusiness: null }, loading: false }) }));
import { I18nProvider } from "../i18n";
import { BusinessChatPage } from "../BusinessWorkspace";
import { forgetChatOpen } from "../chat-open";
import { QueryTestProvider } from "../query/test-utils";
let root: Root | undefined;
afterEach(async () => { if (root) await act(async () => root!.unmount()); forgetChatOpen(); document.body.innerHTML = ""; sessionStorage.clear(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

// D04 (Stage3 L25-EN): "Open in chat" on an empty Code project, then a greenfield request creates "My Tasks" in the
// same chat. The chat kept showing only the empty project's card, and its Preview opened the empty workspace.
const empty = { id: "empty", projectId: "empty", companyId: "company", name: "e2e-L25-EN", status: "idle", kind: "code_project" as const };
const created = { id: "tasks", projectId: "tasks", companyId: "company", name: "My Tasks", status: "completed", kind: "code_project" as const, runId: "run", previewUrl: "/preview/tasks", lastBuildStatus: "ready" };
const processes: DevelopmentProcess[] = [
  { id: "open", companyId: "company", projectId: "empty", parentConversationId: "root", conversationId: "chat", name: empty.name, framework: "", status: "idle", hidden: true, createdAt: "2026-11-01T09:35:00.000Z", updatedAt: "2026-11-01T09:35:00.000Z" },
  { id: "dev", companyId: "company", projectId: "tasks", sessionId: "session", runId: "run", parentConversationId: "chat", conversationId: "chat", name: "My Tasks", framework: "React + Vite", status: "completed", previewUrl: "/preview/tasks", hidden: false, createdAt: "2026-11-01T09:36:00.000Z", updatedAt: "2026-11-01T09:42:00.000Z" },
];
const messages = [
  { id: "intro", role: "assistant", content: empty.name, projectCard: empty, createdAt: "2026-11-01T09:35:00.000Z" },
  { id: "request", role: "user", content: "Create a task management application using React + Vite + TypeScript.", projectCard: created, createdAt: "2026-11-01T09:36:00.000Z" },
  { id: "database", role: "assistant", content: "Created database", projectCard: created, createdAt: "2026-11-01T09:36:05.000Z" },
  { id: "reply", role: "assistant", content: "Implemented the My Tasks app.", createdAt: "2026-11-01T09:42:00.000Z" },
];

const finalReviewText = "Fixed the blocking review finding: the publishable API key is no longer hardcoded in main.py. The service now reads PROJECT_API_URL and PROJECT_PUBLISHABLE_KEY from the environment at request time and returns a clear 503 when the key is not configured, so no credential lives in source control. Re-ran the configured tests after the change and all 5 passed.";
it.each(["/c/chat", "/c/chat?company=company&project=empty"].flatMap(entry => [false,true].map(replayed => ({entry,replayed}))))("puts Preview directly below the final review text from $entry (replayed=$replayed)", async ({entry,replayed}) => {
  const scenarioMessages = messages.map(message => !replayed && message.id === "reply" ? {...message, content: finalReviewText, createdAt: "2026-11-01T09:43:05.000Z"} : message);
  const completed = processes.map(p => p.id === "dev" ? { ...p, progress: [
    { id: "final-check", stage: "tool", tool: "code.verify.run", title: "Final syntax check", status: "completed" as const, at: "2026-11-01T09:43:00.000Z" },
    ...(replayed ? [{ id: "review-reply", kind: "assistant_message" as const, stage: "planning", title: finalReviewText, status: "completed" as const, at: "2026-11-01T09:43:05.000Z" }] : []),
  ] } : p);
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", { configurable: true, value: vi.fn() });
  Object.defineProperty(HTMLElement.prototype, "scrollTo", { configurable: true, value: vi.fn() });
  const project = (id: string) => id === "tasks" ? { id, name: "My Tasks", status: "ready", type: "code_project", previewUrl: "/preview/tasks" } : { id, name: empty.name, status: "ready", type: "code_project" };
  mocks.api.mockImplementation(async (url: string) => url.startsWith("/chat/development/processes") ? { processes: completed }
    : /\/projects\/(empty|tasks)$/u.test(url) ? project(url.split("/").at(-1)!)
    : url === "/conversations" ? [] : url.startsWith("/conversations/chat") ? { messages: scenarioMessages, earlier: 0 } : {});
  const previewRequests: string[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    if (url.startsWith("/api/chat/development/processes/stream")) return new Response(new ReadableStream({ start(c) { init?.signal?.addEventListener("abort", () => c.close(), { once: true }); } }));
    if (url.startsWith("/api/chat/open")) return new Response(JSON.stringify({ overview: null, conversation: { id: "chat", title: "", messages: scenarioMessages, earlier: 0 }, company: null, chats: { items: [], more: false }, processes: completed }));
    if (url.includes("/preview")) { previewRequests.push(url); return new Response(JSON.stringify(url.endsWith("/preview/token") ? { token: "t" } : { isRunning: true })); }
    return new Response("{}");
  }));
  const host = document.createElement("div"); document.body.append(host); root = createRoot(host);
  await act(async () => { root!.render(<MemoryRouter initialEntries={[entry]}><QueryTestProvider><I18nProvider><BusinessChatPage neutralChat initialConversationId="chat" /></I18nProvider></QueryTestProvider></MemoryRouter>); await new Promise(resolve => setTimeout(resolve, 50)); });
  const triggers = [...host.querySelectorAll<HTMLElement>(".coding-preview-trigger")];
  const cardOf = (el: HTMLElement) => el.closest("article")?.textContent ?? "";
  expect(triggers.some(el => cardOf(el).includes("React + Vite"))).toBe(true);
  // The superseded empty entry project offers no Preview of its empty workspace.
  expect(triggers).toHaveLength(1);
  expect(triggers.some(el => cardOf(el).includes(empty.name))).toBe(false);
  // The created project's card follows the messages and operations.
  expect(cardOf(triggers.at(-1)!)).toContain("React + Vite");
  expect(host.querySelector("article.user .coding-preview-trigger")).toBeNull();
  const lastOperation = [...host.querySelectorAll(".codex-trace-row")].at(-1);
  expect(lastOperation).toBeDefined();
  expect(lastOperation!.compareDocumentPosition(triggers.at(-1)! ) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  const finalReply = host.querySelector(`[data-chat-reply-id="${replayed ? "review-reply" : "reply"}"]`);
  expect(finalReply?.textContent).toContain(finalReviewText);
  expect(finalReply?.contains(triggers.at(-1)!)).toBe(true);
  expect(finalReply?.querySelector(".chat-message-content")?.nextElementSibling?.classList.contains("chat-project-preview-card")).toBe(true);
  await act(async () => { triggers.at(-1)!.click(); await new Promise(resolve => setTimeout(resolve, 50)); });
  expect(previewRequests.some(url => url.includes("/projects/tasks/"))).toBe(true);
  expect(previewRequests.some(url => url.includes("/projects/empty/preview/start"))).toBe(false);
});

it("offers no Preview while this chat's project is still being built", async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", { configurable: true, value: vi.fn() });
  Object.defineProperty(HTMLElement.prototype, "scrollTo", { configurable: true, value: vi.fn() });
  const building = processes.map(p => p.id === "dev" ? { ...p, status: "running" as const } : p);
  mocks.api.mockImplementation(async (url: string) => url.startsWith("/chat/development/processes") ? { processes: building }
    : url === "/conversations" ? [] : url.startsWith("/conversations/chat") ? { messages, earlier: 0 } : {});
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    if (url.startsWith("/api/chat/development/processes/stream")) return new Response(new ReadableStream({ start(c) { init?.signal?.addEventListener("abort", () => c.close(), { once: true }); } }));
    if (url.startsWith("/api/chat/open")) return new Response(JSON.stringify({ overview: null, conversation: { id: "chat", title: "", messages, earlier: 0 }, company: null, chats: { items: [], more: false }, processes: building }));
    return new Response(JSON.stringify({ isRunning: true }));
  }));
  const host = document.createElement("div"); document.body.append(host); root = createRoot(host);
  await act(async () => { root!.render(<MemoryRouter initialEntries={["/c/chat"]}><QueryTestProvider><I18nProvider><BusinessChatPage neutralChat initialConversationId="chat" /></I18nProvider></QueryTestProvider></MemoryRouter>); await new Promise(resolve => setTimeout(resolve, 50)); });
  expect(host.querySelectorAll(".coding-preview-trigger")).toHaveLength(0);
  expect(host.textContent).not.toContain("Live Preview Running");
});

it.each(["data:image/png;base64,thumbnail", null])("waits for the saved creation reply before displaying Preview (thumbnail=%s)", async (thumbnail) => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", { configurable: true, value: vi.fn() });
  Object.defineProperty(HTMLElement.prototype, "scrollTo", { configurable: true, value: vi.fn() });
  const builder = processes[1]!;
  const building = { ...builder, status: "running" as const, initialRunId: builder.runId, cardMessageId: "request" };
  const completed = { ...building, status: "completed" as const, progress: [
    { id: "closing-step", kind: "assistant_message" as const, stage: "planning", runId: "run", title: "The site is built.", at: "2026-11-01T09:41:58.000Z" },
    { id: "finish", stage: "tool", tool: "code.finish", runId: "run", title: "Finishing", at: "2026-11-01T09:41:59.000Z" },
  ] };
  const pendingMessages = messages.slice(1, -1).map(message => message.role === "user" ? message : { ...message, projectCard: undefined });
  const reply = messages.at(-1)!;
  const saved = { ...completed, resultMessageId: reply.id, updatedAt: "2026-11-01T09:42:01.000Z" };
  let finishRead!: (page: unknown) => void;
  const page = new Promise(resolve => { finishRead = resolve; });
  mocks.api.mockImplementation(async (url: string) => url.startsWith("/chat/development/processes") ? { processes: [building] }
    : url === "/conversations/chat/messages" ? page : {});
  let notify: (process: DevelopmentProcess) => void;
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    if (url.startsWith("/api/chat/development/processes/stream")) return new Response(new ReadableStream({ start(controller) {
      notify = process => controller.enqueue(new TextEncoder().encode(`event: change\ndata: ${JSON.stringify({ processes: [process] })}\n\n`));
      init?.signal?.addEventListener("abort", () => controller.close(), { once: true });
    } }));
    if (url.startsWith("/api/chat/open")) return Response.json({ overview: null, conversation: { id: "chat", title: "", messages: pendingMessages, earlier: 0 }, company: null, chats: { items: [], more: false }, processes: [building] });
    return Response.json({ isRunning: true });
  }));
  const host = document.createElement("div"); document.body.append(host); root = createRoot(host);
  await act(async () => { root!.render(<MemoryRouter initialEntries={["/c/chat"]}><QueryTestProvider><I18nProvider><BusinessChatPage neutralChat initialConversationId="chat" /></I18nProvider></QueryTestProvider></MemoryRouter>); });

  await act(async () => { notify(completed); });
  expect(host.textContent).toContain("The site is built.");
  expect(host.querySelector(".chat-project-preview-card")).toBeNull();

  await act(async () => { notify(saved); });
  expect(host.querySelector(".chat-project-preview-card")).toBeNull();

  await act(async () => { finishRead({ messages: [...pendingMessages, reply], earlier: 0, projectThumbnails: { '["company","tasks"]': thumbnail } }); });
  const card = host.querySelector(`[data-chat-reply-id="${reply.id}"] .chat-project-preview-card`);
  expect([...host.querySelectorAll(".chat-project-preview-card")]).toEqual([card]);
  expect(card?.querySelector(".chat-preview-card-thumbnail-img")?.getAttribute("src") ?? null).toBe(thumbnail);

  // Further trace updates cannot move the card from the reply back to a progress row.
  await act(async () => { notify({ ...saved, progress: [...saved.progress, {
    id: "last-replay", kind: "assistant_message", stage: "planning", runId: "run", title: "Review passed.", at: "2026-11-01T09:42:10.000Z",
  }] }); });
  expect(host.querySelector(".chat-project-preview-card")).toBe(card);
});
