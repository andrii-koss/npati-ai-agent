// @vitest-environment jsdom
// What TanStack Query is used for in NPATI (docs/TANSTACK_QUERY.md): fewer repeated reads, no polling from hidden
// tabs, and no cached answer surviving a change of user.
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { focusManager, useQueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { QueryTestProvider } from "./test-utils";
import { QueryUserContext } from "./user-context";
import { queryKeys } from "./keys";
import { useAccountUsage } from "./ai-queries";
import { useWorkingAgents } from "../company/useWorkingAgents";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let root: Root | undefined;
let host: HTMLDivElement;
const reply = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
const calls = (fetchMock: ReturnType<typeof vi.fn>, part: string) => fetchMock.mock.calls.filter(([url]) => String(url).includes(part)).length;
const tick = () => act(async () => { await vi.advanceTimersByTimeAsync(0); });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"] });
  host = document.createElement("div"); document.body.append(host); root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root?.unmount()); root = undefined;
  focusManager.setFocused(undefined);
  vi.useRealTimers(); vi.unstubAllGlobals(); document.body.innerHTML = "";
});

function Usage() { const usage = useAccountUsage(); return <span>{usage.data?.available ? "usage" : "none"}</span>; }
function Working() { const { ids } = useWorkingAgents("company-1"); return <span>{[...ids].join(",")}</span>; }

it("shows a page opened again within 30 s from the cache, without asking the server", async () => {
  const fetchMock = vi.fn(async () => reply({ available: false, reason: "no_key" }));
  vi.stubGlobal("fetch", fetchMock);
  const page = (shown: boolean) => <QueryTestProvider>{shown ? <Usage /> : null}</QueryTestProvider>;
  await act(async () => root!.render(page(true))); await tick();
  expect(calls(fetchMock, "/api/ai/usage")).toBe(1);
  await act(async () => root!.render(page(false)));
  await act(async () => { await vi.advanceTimersByTimeAsync(20_000); });
  await act(async () => root!.render(page(true))); await tick();
  expect(host.textContent).toBe("none");
  expect(calls(fetchMock, "/api/ai/usage")).toBe(1);
  // Older than its 60 s staleTime: shown from the cache at once and refreshed in the background.
  await act(async () => root!.render(page(false)));
  await act(async () => { await vi.advanceTimersByTimeAsync(60_000); });
  await act(async () => root!.render(page(true))); await tick();
  expect(calls(fetchMock, "/api/ai/usage")).toBe(2);
});

it("polls every 3 s while the tab is shown, stops while it is hidden and catches up when it returns", async () => {
  const fetchMock = vi.fn(async (url: string) => url.includes("/runs?limit=20")
    ? reply({ runs: [{ id: "r1", status: "running" }] })
    : reply({ run: { id: "r1", status: "running", mainAgentId: "main" }, steps: [{ agentId: "helper", status: "delegated" }], toolAudit: [] }));
  vi.stubGlobal("fetch", fetchMock);
  await act(async () => root!.render(<QueryTestProvider><Working /></QueryTestProvider>)); await tick();
  expect(host.textContent).toBe("main,helper");
  expect(calls(fetchMock, "/runs?limit=20")).toBe(1);
  await act(async () => { await vi.advanceTimersByTimeAsync(3_000); });
  expect(calls(fetchMock, "/runs?limit=20")).toBe(2);
  focusManager.setFocused(false);
  await act(async () => { await vi.advanceTimersByTimeAsync(30_000); });
  expect(calls(fetchMock, "/runs?limit=20")).toBe(2);
  await act(async () => { focusManager.setFocused(true); await vi.advanceTimersByTimeAsync(0); });
  expect(calls(fetchMock, "/runs?limit=20")).toBe(3);
});

it("keeps each user's answers apart and drops them when the user changes", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => reply({ available: false, reason: "no_key" })));
  let client: ReturnType<typeof useQueryClient> | undefined;
  function Probe() { client = useQueryClient(); return <Usage />; }
  await act(async () => root!.render(<QueryTestProvider><QueryUserContext.Provider value="user-a"><Probe /></QueryUserContext.Provider></QueryTestProvider>)); await tick();
  expect(client!.getQueryData(queryKeys.aiUsage("user-a"))).toEqual({ available: false, reason: "no_key" });
  expect(client!.getQueryData(queryKeys.aiUsage("user-b"))).toBeUndefined();
  expect(queryKeys.aiUsage("user-a")[1]).toBe("user-a");
});

it("runs a plain polling loop only while the tab is shown and catches up when it returns", async () => {
  const { useVisibleInterval } = await import("./use-visible-interval");
  const poll = vi.fn();
  function Poller({ on }: { on: boolean }) { useVisibleInterval(poll, 3000, on); return null; }
  await act(async () => root!.render(<Poller on={false} />));
  await act(async () => { await vi.advanceTimersByTimeAsync(9_000); });
  expect(poll).not.toHaveBeenCalled();
  await act(async () => root!.render(<Poller on />));
  await act(async () => { await vi.advanceTimersByTimeAsync(6_000); });
  expect(poll).toHaveBeenCalledTimes(2);
  focusManager.setFocused(false);
  await act(async () => { await vi.advanceTimersByTimeAsync(30_000); });
  expect(poll).toHaveBeenCalledTimes(2);
  await act(async () => { focusManager.setFocused(true); });
  expect(poll).toHaveBeenCalledTimes(3);
  await act(async () => { await vi.advanceTimersByTimeAsync(3_000); });
  expect(poll).toHaveBeenCalledTimes(4);
});
