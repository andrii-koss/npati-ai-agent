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
import { useChatDevelopment } from "../use-chat-development";
import { forgetChatOpen } from "../chat-open";
import { QueryTestProvider } from "../query/test-utils";
let root: Root | undefined;
afterEach(async () => { if(root) await act(async () => root!.unmount()); document.body.innerHTML="";vi.unstubAllGlobals();vi.restoreAllMocks(); });
it("does not adopt or stop another chat's active project and has no task panel", async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  window.history.replaceState({}, "", "/c/active-control-view");
  const process: DevelopmentProcess = { id: "background-task", companyId: "company", projectId: "background-project", parentConversationId: "background-root", conversationId: "background-chat", name: "Background task", framework: "HTML/CSS", status: "running", hidden: true, createdAt: "2026-01-01", updatedAt: "2026-01-01" };
  mocks.api.mockClear();mocks.api.mockImplementation(async () => ({ processes: [process] }));
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => url.startsWith("/api/chat/open")
    ? new Response(JSON.stringify({ overview: null, conversation: { id: "active-control-view", messages: [], earlier: 0 }, company: null, chats: { items: [], more: false }, processes: [process] }))
    : new Response(new ReadableStream({ start(c) { init?.signal?.addEventListener("abort", () => c.close(), { once: true }); } }))));
  function Harness() { const development = useChatDevelopment({ conversationId: "active-control-view", onConversation: vi.fn(), onError: vi.fn(), onAccepted: vi.fn(), onSession: vi.fn() }); return <button data-active={String(development.isActive)} data-project={development.project?.id ?? ""} onClick={() => { void development.stop(); }}>Stop current chat</button>; }
  const host=document.createElement("div");document.body.append(host);root=createRoot(host);
  await act(async () => root!.render(<QueryTestProvider><I18nProvider><MemoryRouter><Harness /></MemoryRouter></I18nProvider></QueryTestProvider>));
  await act(async () => { await Promise.resolve(); });
  expect(host.querySelector("button")?.dataset.active).toBe("false");
  expect(host.querySelector("button")?.dataset.project).toBe("");
  expect(host.querySelector(".chat-development-panel")).toBeNull();
  await act(async () => (host.querySelector("button") as HTMLButtonElement).click());
  expect(mocks.api.mock.calls.filter(([url, init]) => init?.method === "POST")).toEqual([]);
});
it.each(["/c/child?company=company&project=project&developmentRoot=parent", "/c/child"])("keeps the project chat mounted across repeated edits from %s", async entry => {
  Object.assign(globalThis,{IS_REACT_ACT_ENVIRONMENT:true});
  Object.defineProperty(HTMLElement.prototype,"scrollIntoView",{configurable:true,value:vi.fn()});
  Object.defineProperty(HTMLElement.prototype,"scrollTo",{configurable:true,value:vi.fn()});
  const process: DevelopmentProcess = { id:"process",companyId:"company",projectId:"project",sessionId:"session",runId:"run",parentConversationId:"parent",conversationId:"child",name:"Company website",framework:"Next.js",inboxEnabled:true,status:"completed",previewUrl:"/preview/project",hidden:false,createdAt:"",updatedAt:"",progress:[{id:"build",stage:"build",title:"Building project",status:"completed",at:""}] };
  const card = { id:"project",projectId:"project",companyId:"company",name:process.name,status:"completed",kind:"code_project",previewUrl:process.previewUrl,lastBuildStatus:"ready" };
  const childMessages = () => [{id:"card",role:"assistant",content:process.name,projectCard:card,createdAt:""}];
  mocks.api.mockImplementation(async (url: string) => url.startsWith("/chat/development/processes") ? {processes:[process]} : url === "/conversations" ? [] : url.startsWith("/conversations/child") ? {messages:childMessages(),earlier:0} : {});
  const requests: Record<string,unknown>[] = [];
  let releaseFirstResponse: () => void;
  const firstResponse = new Promise<void>(resolve => { releaseFirstResponse = resolve; });
  let changes: ReadableStreamDefaultController<Uint8Array>;
  let inboxPhase="settled";const queuedRequests: Record<string,unknown>[]=[];
  vi.stubGlobal("fetch",vi.fn(async (url: string, init?:RequestInit) => {
    if(url.startsWith("/api/chat/development/processes/stream")) return new Response(new ReadableStream({start(c){changes=c;init?.signal?.addEventListener("abort",()=>c.close(),{once:true});}}));
    if(url.startsWith("/api/chat/open")) return new Response(JSON.stringify({overview:null,conversation:{id:"child",title:"",messages:childMessages(),earlier:0},company:null,chats:{items:[],more:false},processes:[process]}));
    if(url.includes("/code/sessions/session/messages")) {
      if(init?.method === "POST") { const request=JSON.parse(String(init.body));queuedRequests.push(request);const receipt={id:"queued",requestId:request.requestId,text:request.text,target:"next-turn",status:"pending",revision:2,runId:null,createdAt:new Date().toISOString()};return new Response(JSON.stringify({revision:2,phase:"sealed",runId:"run",lastError:null,messages:[receipt],receipt}),{status:202}); }
      return new Response(JSON.stringify({revision:1,phase:inboxPhase,runId:"run",lastError:null,messages:[]}));
    }
    if(url.endsWith("/preview/status")) return new Response(JSON.stringify({isRunning:true}));
    if(url.endsWith("/preview/token")) return new Response(JSON.stringify({token:"preview-token"}));
    if(url === "/api/chat/stream") {
      requests.push(JSON.parse(String(init?.body)));
      if (requests.length === 1) await firstResponse;
      const result = {message:requests.length === 1 ? "Changed the button to green." : requests.length === 2 ? "Added the contact form." : "Changed the footer to blue.",conversationId:"child",projectCard:card,activeContext:{contextType:"project",companyId:"company",projectId:"project"}};
      return new Response(new ReadableStream({start(c){c.enqueue(new TextEncoder().encode('event: progress\ndata: {"routed":"code_runner","intent":"EDIT_CODE"}\n\nevent: code_session\ndata: {"companyId":"company","projectId":"project","sessionId":"session","inboxEnabled":true}\n\nevent: result\ndata: '+JSON.stringify(result)+'\n\n'));c.close();}}));
    }
    return new Response('{}');
  }));
  const host=document.createElement("div");document.body.append(host);root=createRoot(host);
  await act(async () => {root!.render(<MemoryRouter initialEntries={[entry]}><QueryTestProvider><I18nProvider><BusinessChatPage neutralChat initialConversationId="child" initialPrompt="Make the button green" /></I18nProvider></QueryTestProvider></MemoryRouter>);});
  expect(host.textContent).not.toContain("Developer Agent");expect(host.textContent).not.toContain("Edit in chat");
  const activityHeader=host.querySelector<HTMLButtonElement>(".codex-trace-row-header")!;
  await act(async()=>activityHeader.click());
  const stream=host.querySelector<HTMLElement>(".message-stream")!;
  // The user scrolls up with the wheel. The opening position (use-chat-opening-position) is released by user input
  // (wheel, touch, keys, pointer), not by a scroll event its own positioning also fires.
  await act(async()=>stream.dispatchEvent(new WheelEvent("wheel",{bubbles:true,deltaY:-400})));
  Object.defineProperties(stream,{scrollHeight:{configurable:true,value:1000},scrollTop:{configurable:true,value:100},clientHeight:{configurable:true,value:300}});
  await act(async()=>stream.dispatchEvent(new Event("scroll",{bubbles:true})));
  const scrolling=vi.spyOn(stream,"scrollTo");scrolling.mockClear();
  process.progress=[...process.progress!,{id:"later",stage:"tool",title:"Read files",status:"completed",at:""}];
  await act(async()=>{changes!.enqueue(new TextEncoder().encode("event: change\ndata: {}\n\n"));await new Promise(resolve=>setTimeout(resolve,40));});
  expect(scrolling).not.toHaveBeenCalled();
  await act(async () => {host.querySelector("form")!.dispatchEvent(new Event("submit",{bubbles:true,cancelable:true}));});
  // The server still reports the previous completed run while the next request is being admitted.
  expect(requests).toHaveLength(1);
  expect(host.querySelector(".chat-thinking .research-active-text")?.textContent).toBe("Thinking");
  expect(host.textContent).not.toContain("Working on the project");
  // No Preview of the previous state is offered while the next request runs (the Preview trigger is ChatProjectPreviewCard's since projects-10).
  expect(host.querySelector(".coding-preview-trigger")).toBeNull();
  await act(async()=>{changes!.enqueue(new TextEncoder().encode("event: change\ndata: {}\n\n"));await new Promise(resolve=>setTimeout(resolve,40));});
  expect(host.querySelector(".coding-preview-trigger")).toBeNull();
  await act(async()=>{releaseFirstResponse!();await new Promise(resolve=>setTimeout(resolve,30));});
  expect(host.querySelector(".codex-trace-row-header")).toBe(activityHeader);
  expect(activityHeader.getAttribute("aria-expanded")).toBe("true");
  expect(requests).toHaveLength(1);expect(requests[0]).toMatchObject({contextType:"project",projectId:"project",companyId:"company",conversationId:"child"});
  expect(host.textContent).toContain("Changed the button to green.");
  expect(host.querySelector("textarea")).not.toBeNull();expect(host.textContent).not.toContain("Editing Company website");
  expect(host.querySelectorAll(".project-chat-card")).toHaveLength(0);
  expect(host.querySelectorAll(".coding-preview-trigger")).toHaveLength(1);
  expect(new URL(window.location.href).searchParams.get("project")).toBe("project");
  const textarea = host.querySelector<HTMLTextAreaElement>("textarea")!;
  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!;
  await act(async () => { setter.call(textarea,"Create a contact form on this website");textarea.dispatchEvent(new Event("input",{bubbles:true})); });
  await act(async () => {host.querySelector("form")!.dispatchEvent(new Event("submit",{bubbles:true,cancelable:true}));});
  expect(requests).toHaveLength(2);expect(requests[1]).toMatchObject({projectId:"project",companyId:"company",conversationId:"child",message:"Create a contact form on this website"});
  expect(host.textContent).toContain("Added the contact form.");expect(host.querySelectorAll(".project-chat-card")).toHaveLength(0);
  // Every finished request keeps its own Preview (owner, V6 step 14); the latest reply has the latest one.
  const preview = [...host.querySelectorAll<HTMLButtonElement>(".coding-preview-trigger")].at(-1)!;
  const reply = [...host.querySelectorAll("article.assistant")].find(node=>node.textContent?.includes("Added the contact form."))!;
  expect(host.querySelectorAll(".coding-preview-trigger")).toHaveLength(2);expect(reply.contains(preview)).toBe(true);
  await act(async () => preview.click());
  expect(document.querySelector('[aria-label="Preview of Company website"] iframe')).not.toBeNull();
  expect(host.textContent).not.toContain("Editing Company website");
  await act(async () => { setter.call(textarea,"Make the footer blue");textarea.dispatchEvent(new Event("input",{bubbles:true})); });
  await act(async () => {host.querySelector("form")!.dispatchEvent(new Event("submit",{bubbles:true,cancelable:true}));});
  expect(requests).toHaveLength(3);expect(requests[2]).toMatchObject({projectId:"project",companyId:"company",conversationId:"child"});
  expect(host.textContent).toContain("Changed the footer to blue.");
  expect(document.querySelector('[aria-label="Preview of Company website"] iframe')).not.toBeNull();
  inboxPhase="sealed";await act(async()=>{window.dispatchEvent(new Event("focus"));await new Promise(resolve=>setTimeout(resolve,30));});
  for(const text of ["Pending coding messages","Next task","Add to current work"])expect(host.textContent).not.toContain(text);
  expect(host.querySelector(".code-pending-messages")).toBeNull();expect(host.querySelector(".chat-send-btn")).not.toBeNull();
  await act(async()=>{setter.call(textarea,"Make the footer red");textarea.dispatchEvent(new Event("input",{bubbles:true}));});
  await act(async()=>{host.querySelector("form")!.dispatchEvent(new Event("submit",{bubbles:true,cancelable:true}));});
  expect(queuedRequests).toHaveLength(1);expect(queuedRequests[0]).toMatchObject({mode:"queue",text:"Make the footer red"});expect(requests).toHaveLength(3);
  expect(host.querySelector("article.user:last-of-type")?.textContent ?? host.textContent).toContain("Make the footer red");
  expect(host.querySelector(".code-pending-messages")).toBeNull();
  const traceCalls = () => vi.mocked(fetch).mock.calls.filter(([url])=>String(url).startsWith("/api/chat/development/processes/stream"));
  const activeTrace = traceCalls().at(-1)![1]!.signal!;
  const hidden = vi.spyOn(document,"hidden","get").mockReturnValue(true);
  await act(async()=>document.dispatchEvent(new Event("visibilitychange")));
  expect(activeTrace.aborted).toBe(true);
  hidden.mockReturnValue(false);
  await act(async()=>document.dispatchEvent(new Event("visibilitychange")));
  expect(traceCalls().at(-1)![1]!.signal!.aborted).toBe(false);
});

it("keeps Preview outside user messages before and after reloading persisted chat history", async () => {
 Object.assign(globalThis,{IS_REACT_ACT_ENVIRONMENT:true});
 Object.defineProperty(HTMLElement.prototype,"scrollIntoView",{configurable:true,value:vi.fn()});
 Object.defineProperty(HTMLElement.prototype,"scrollTo",{configurable:true,value:vi.fn()});
 const card={id:"reload-project",projectId:"reload-project",companyId:"company",name:"Store",framework:"HTML/CSS",kind:"code_project",status:"completed",previewUrl:"/preview/store",lastBuildStatus:"ready"};
 const process:DevelopmentProcess={id:"reload-process",companyId:"company",projectId:"reload-project",parentConversationId:"parent",conversationId:"reload-chat",name:"Store",framework:"HTML/CSS",status:"completed",hidden:false,createdAt:"2026-10-21T10:00:00Z",updatedAt:"2026-10-21T10:02:00Z",previewUrl:"/preview/store",progress:[{id:"build",stage:"build",title:"Build complete",status:"completed",at:"2026-10-21T10:01:00Z"}]};
 const messages=[{id:"request",role:"user",content:"Create my store",projectCard:card,createdAt:"2026-10-21T10:00:00Z"},{id:"reply",role:"assistant",content:"The store is ready.",createdAt:"2026-10-21T10:02:00Z"}];
 const originalPath = window.location.pathname;
 window.history.replaceState({}, "", "/c/reload-chat");
 const encoder = new TextEncoder();
 let releaseProcesses: () => void = () => {};
 mocks.api.mockClear();
 mocks.api.mockResolvedValue({});
 const fetch = vi.fn(async (url: string, init?: RequestInit) => {
  if (url.startsWith("/api/chat/open")) return new Response(new ReadableStream({ start(controller) {
   const send = (data: unknown) => controller.enqueue(encoder.encode(JSON.stringify(data) + "\n"));
   send({ overview: null, conversation: { id: "reload-chat", title: "", messages, earlier: 0 }, company: null, chats: { items: [], more: false }, processes: [], processesPending: true });
   releaseProcesses = () => { send({ processes: [process] }); controller.close(); };
  } }), { headers: { "content-type": "application/x-ndjson" } });
  if (url.startsWith("/api/chat/development/processes/stream")) return new Response(new ReadableStream({ start(controller) { init?.signal?.addEventListener("abort", () => controller.close(), { once: true }); } }));
  return new Response("{}");
 });
 vi.stubGlobal("fetch", fetch);
 const host=document.createElement("div");document.body.append(host);
 try {
 for(let reload=0;reload<2;reload++){
  forgetChatOpen();
  root=createRoot(host);
  await act(async()=>{root!.render(<MemoryRouter initialEntries={["/c/reload-chat"]}><QueryTestProvider><I18nProvider><BusinessChatPage neutralChat initialConversationId="reload-chat" /></I18nProvider></QueryTestProvider></MemoryRouter>);});
  // History shows at once and is not held for its steps (03c6795e, docs/audit/performance/2026-11-12-chat-double-flash-audit.md);
  // even before the steps arrive the project card and Preview stay out of the user's message.
  expect(host.querySelector("article.user")?.textContent).toContain("Create my store");
  expect(host.querySelector("article.user .project-chat-card")).toBeNull();
  expect(host.querySelector("article.user .coding-preview-trigger")).toBeNull();
  await act(async()=>releaseProcesses());
  expect(host.querySelector("article.user")?.textContent).toContain("Create my store");
  expect(host.querySelector("article.user .project-chat-card")).toBeNull();
  const preview=host.querySelector(".coding-preview-trigger")!;
  const reply=host.querySelector("article.assistant")!;
  expect(host.querySelector("article.user .coding-preview-trigger")).toBeNull();
  expect(host.querySelectorAll(".coding-preview-trigger")).toHaveLength(1);
  expect(reply===preview.closest("article")||Boolean(reply.compareDocumentPosition(preview)&Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
  await act(async()=>root!.unmount());root=undefined;
 }
 expect(fetch.mock.calls.filter(([url]) => url.startsWith("/api/chat/open"))).toHaveLength(2);
 expect(mocks.api.mock.calls.some(([url]) => String(url).startsWith("/chat/development/processes"))).toBe(false);
 } finally {
  window.history.replaceState({}, "", originalPath);
  forgetChatOpen();
 }
});
