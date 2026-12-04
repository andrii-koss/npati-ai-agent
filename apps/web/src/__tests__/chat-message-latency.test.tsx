// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { DevelopmentProcess } from "@npati/shared";
import type { ChatProgressEvent } from "../ResearchProgress";

const mocks = vi.hoisted(() => ({ api: vi.fn(), stream: vi.fn(), processesReady: false, project: null as DevelopmentProcess | null }));
vi.mock("../business-workspace-shared", async original => ({ ...await original<object>(), api: mocks.api, useWorkspace: () => ({ overview: { currentBusiness: null }, loading: false }) }));
vi.mock("../chat-open", () => ({ chatOpenData: () => null }));
vi.mock("../chat-stream", async original => ({ ...await original<object>(), streamChat: mocks.stream }));
vi.mock("../use-chat-development", () => ({ useChatDevelopment: () => ({ processesReady: mocks.processesReady, project: mocks.project, activeProject: null, conversationProcesses: [],
  isActive: false, submitting: false, openingProjectChat: false, card: () => undefined, hideMessage: () => false, preview: null, stop: async () => {}, submit: async () => false }) }));
vi.mock("../use-code-inbox", () => ({ useCodeInbox: () => ({ session: null, snapshot: null, active: false, accept: () => {}, bindConversation: () => {}, refresh: () => {} }) }));
import { BusinessChatPage } from "../BusinessWorkspace";
import { I18nProvider } from "../i18n";
let host: HTMLDivElement, root: Root;
let queryClient: QueryClient;
let frames: Map<number, FrameRequestCallback>, frameId: number;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  frames = new Map(); frameId = 0;
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => { frames.set(++frameId, callback); return frameId; });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
  Object.defineProperty(HTMLElement.prototype, "scrollTo", { configurable: true, value: vi.fn() });
  mocks.api.mockReset(); mocks.stream.mockReset();
  mocks.project = null;
  mocks.processesReady = false;
  queryClient = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  mocks.api.mockResolvedValue({ messages: [{ id: "old", role: "assistant", content: "Loaded history is ready", createdAt: "2026-11-12" }], earlier: 0, cursor: "old" });
  host = document.createElement("div"); document.body.append(host); root = createRoot(host);
});
afterEach(async () => { await act(async () => root.unmount()); host.remove(); localStorage.clear(); sessionStorage.clear(); vi.useRealTimers(); vi.unstubAllGlobals(); });
const render = (id = "chat") => act(async () => root.render(<QueryClientProvider client={queryClient}><MemoryRouter initialEntries={["/c/chat"]}><I18nProvider><BusinessChatPage neutralChat initialConversationId={id} /></I18nProvider></MemoryRouter></QueryClientProvider>));

it("shows loaded messages even when development processes are still unresolved", async () => {
  await render(); expect(host.textContent).toContain("Loaded history is ready");
  expect(host.querySelector(".message-stream")?.hasAttribute("aria-busy")).toBe(false);
  expect(mocks.api).toHaveBeenCalledTimes(1);
});

it("holds the opening project timeline until its operations can be positioned with the messages", async () => {
  mocks.api.mockResolvedValue({ earlier: 0, messages: [
    { id: "first", role: "user", content: "Створи мені простий сайт для блога, для мене", createdAt: "2026-11-12" },
    { id: "last", role: "assistant", content: "Блог готовий.", createdAt: "2026-11-13",
      projectCard: { id: "project", companyId: "company", name: "Blog", kind: "code_project", status: "completed" } },
  ] });
  await render();
  const stream = host.querySelector(".message-stream")!;
  expect(stream.getAttribute("aria-busy")).toBe("true");
  expect(stream.textContent).toContain("Блог готовий.");
  mocks.processesReady = true;
  await render();
  expect(stream.hasAttribute("aria-busy")).toBe(false);
  expect(stream.textContent).toContain("Блог готовий.");
});

it("replaces the previous conversation on an in-place chat switch", async () => {
  await render();
  mocks.api.mockResolvedValue({ messages: [{ id: "other", role: "assistant", content: "Another conversation", createdAt: "2026-11-12" }], earlier: 0, cursor: "other" });
  await render("other-chat");
  expect(host.textContent).toContain("Another conversation");
  expect(host.textContent).not.toContain("Loaded history is ready");
  expect(mocks.api).toHaveBeenLastCalledWith("/conversations/other-chat/messages");
});

it("paints received text before research presentation and the final stream result finish", async () => {
  let finish!: (reply: unknown) => void;
  mocks.stream.mockImplementation((_body: unknown, progress: (event: unknown) => void, options: { onDelta(delta: string): void }) => {
    progress({ type: "search_started", query: "test", timestamp: "t" });
    progress({ type: "page_fetch_completed", url: "https://example.com", timestamp: "t" });
    progress({ type: "final_generation_started", timestamp: "t" });
    options.onDelta("The first tokens are visible now.");
    return new Promise(resolve => { finish = resolve; });
  });
  await render();
  const input = host.querySelector<HTMLTextAreaElement>("textarea")!;
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(input, "Hello"); input.dispatchEvent(new Event("input", { bubbles: true })); });
  await act(async () => { host.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); });
  expect(mocks.stream).toHaveBeenCalledTimes(1);
  await act(async () => { const pending = [...frames.values()]; frames.clear(); pending.forEach(callback => callback(0)); });
  expect(host.textContent).toContain("The first tokens are visible now.");
  await act(async () => finish({ message: "The first tokens are visible now.", conversationId: "chat" }));
});

it("shows live web steps in a chat with a completed coding project", async () => {
  vi.useFakeTimers();
  mocks.project = {
    id: "process", companyId: "company", projectId: "project", conversationId: "chat", parentConversationId: "chat",
    name: "Blog", framework: "Astro", status: "completed", hidden: false, createdAt: "2026-11-01", updatedAt: "2026-11-01",
  };
  let emit!: (event: ChatProgressEvent) => void;
  let finish!: (reply: unknown) => void;
  mocks.stream.mockImplementation((_body, progress) => {
    emit = progress;
    return new Promise(resolve => { finish = resolve; });
  });
  await render();
  const input = host.querySelector("textarea")!;
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(input, "Which video format works in a browser?"); input.dispatchEvent(new Event("input", { bubbles: true })); });
  await act(async () => { host.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); });
  await act(async () => {
    emit({ type: "project_progress", stage: "build", status: "active", title: "Building project", timestamp: "t" });
    await vi.advanceTimersByTimeAsync(0);
  });
  expect(host.querySelector("article.research-progress:not(.chat-thinking)")).toBeNull();

  await act(async () => {
    emit({ type: "search_started", query: "HTML video formats", timestamp: "t" });
    await vi.advanceTimersByTimeAsync(800);
  });
  expect(host.querySelector(".research-search-row.active")?.textContent).toContain("HTML video formats");

  await act(async () => {
    emit({ type: "search_results_received", resultCount: 1, timestamp: "t" });
    emit({ type: "page_fetch_started", url: "https://developer.mozilla.org/en-US/docs/Web/HTML/Element/video", domain: "developer.mozilla.org", title: "Video", timestamp: "t" });
    await vi.advanceTimersByTimeAsync(810);
  });
  expect(host.querySelector(".research-page-row.active")?.textContent).toContain("developer.mozilla.org");
  expect(host.querySelector(".project-progress-list")).toBeNull();
  expect(host.textContent).not.toContain("MP4 is widely supported.");

  await act(async () => finish({ message: "MP4 is widely supported.", conversationId: "chat" }));
  const panels = host.querySelectorAll("article.research-progress:not(.chat-thinking)");
  expect(panels).toHaveLength(1);
  expect(panels[0]?.nextElementSibling?.textContent).toContain("MP4 is widely supported.");
});

it.each(["completed", "failed"] as const)("shows localized spreadsheet steps and the actual save outcome: %s", async saveStatus => {
  vi.useFakeTimers();
  mocks.project = {
    id: "process", companyId: "company", projectId: "project", conversationId: "chat", parentConversationId: "chat",
    name: "Blog", framework: "Astro", status: "completed", hidden: false, createdAt: "2026-11-01", updatedAt: "2026-11-01",
  };
  let emit!: (event: ChatProgressEvent) => void;
  let finish!: (reply: unknown) => void;
  mocks.stream.mockImplementation((_body, progress) => {
    emit = progress;
    return new Promise(resolve => { finish = resolve; });
  });
  await render();
  const input = host.querySelector("textarea")!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(input, "Додай інформацію про цей сайт у таблицю.");
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await act(async () => { host.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); });
  const step = (stage: "read" | "analyze" | "apply" | "save", status: "active" | "completed" | "failed") =>
    emit({ type: "spreadsheet_progress", step: stage, status, title: "bouquets.xlsx", timestamp: "t" });
  const activeRow = () => host.querySelector(".spreadsheet-progress-list .research-page-row.active");
  await act(async () => { step("read", "active"); await vi.advanceTimersByTimeAsync(0); });
  expect(activeRow()?.textContent).toContain("Читання таблиці");
  expect(activeRow()?.querySelector(".research-progress-state")?.textContent).toBe("●");
  expect(activeRow()?.textContent).toContain("bouquets.xlsx");

  await act(async () => {
    step("read", "completed");
    step("analyze", "active");
    emit({ type: "final_generation_started", timestamp: "t" });
    await vi.advanceTimersByTimeAsync(310);
  });
  expect(activeRow()?.textContent).toContain("Аналіз таблиці");
  expect(host.querySelector(".research-generation-row.active")).toBeNull();
  await act(async () => {
    step("analyze", "completed");
    step("apply", "active");
    step("apply", "completed");
    step("save", "active");
    await vi.advanceTimersByTimeAsync(610);
  });
  expect(activeRow()?.textContent).toContain("Збереження оновленого файлу");
  expect(host.querySelectorAll(".spreadsheet-progress-list .completed")).toHaveLength(3);
  const result = saveStatus === "completed" ? "Таблицю оновлено." : "Файл не вдалося зберегти.";
  expect(host.textContent).not.toContain(result);
  await act(async () => {
    step("save", saveStatus);
    finish({ message: result, conversationId: "chat" });
    await vi.advanceTimersByTimeAsync(310);
  });
  expect(host.querySelector(`.spreadsheet-progress-list .${saveStatus}:last-child`)?.textContent).toContain("Збереження оновленого файлу");
  expect(activeRow()).toBeNull();
  expect(host.textContent).toContain(result);
});
