// @vitest-environment jsdom
// One workspace shell for every app page (App.tsx WorkspaceLayout): moving between pages keeps the sidebar mounted
// and replaces only the page area; a page that fails to render keeps the sidebar.
import React, { act, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, useNavigate, type NavigateFunction } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

const sidebar = vi.hoisted(() => ({ mounts: 0, unmounts: 0 }));
vi.mock("./shell", async (original) => ({
  ...(await original<typeof import("./shell")>()),
  Sidebar: function StubSidebar() {
    useEffect(() => { sidebar.mounts += 1; return () => { sidebar.unmounts += 1; }; }, []);
    return <aside data-testid="sidebar">sidebar</aside>;
  },
}));
vi.mock("./AuthContext", async (original) => ({
  ...(await original<typeof import("./AuthContext")>()),
  AuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useAuth: () => ({ isAuthenticated: true, isLoading: false, user: { id: "user-1", email: "u@example.test", username: "u" }, signOutEverywhere: async () => undefined }),
  useAuthSession: () => ({ userId: "user-1", isLoading: false }),
  useAuthUserId: () => "user-1",
}));
let broken = false;
vi.mock("./SecurityPage", () => ({
  SecurityPage: () => { if (broken) throw new Error("security page bug"); return <p>security page</p>; },
}));

const { App } = await import("./App");
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); document.body.innerHTML = ""; });

it("keeps one sidebar across pages and replaces only the page area", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 200, headers: { "content-type": "application/json" } })));
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  let navigate!: NavigateFunction;
  function Navigator() { navigate = useNavigate(); return null; }
  const host = document.body.appendChild(document.createElement("div"));
  const root = createRoot(host);
  const settle = () => act(async () => { for (let tick = 0; tick < 5; tick++) await new Promise((resolve) => setTimeout(resolve, 0)); });
  await act(async () => root.render(<MemoryRouter initialEntries={["/settings"]}><App /><Navigator /></MemoryRouter>));
  await settle();
  expect(host.querySelector(".settings-card-grid")).not.toBeNull();
  expect(sidebar.mounts).toBe(1);

  await act(async () => navigate("/settings/security"));
  await settle();
  expect(host.textContent).toContain("security page");
  expect(host.querySelector(".settings-card-grid")).toBeNull();
  await act(async () => navigate("/settings"));
  await settle();
  expect(host.querySelector(".settings-card-grid")).not.toBeNull();
  // The shell was never remounted.
  expect(sidebar).toEqual({ mounts: 1, unmounts: 0 });

  broken = true;
  await act(async () => navigate("/settings/security"));
  await settle();
  expect(host.querySelector('[data-testid="sidebar"]')).not.toBeNull();
  expect(host.querySelector('[role="alert"]')?.textContent).toContain("This page could not be shown");
  broken = false;
  await act(async () => navigate("/settings"));
  await settle();
  expect(host.querySelector('[role="alert"]')).toBeNull();
  expect(host.querySelector(".settings-card-grid")).not.toBeNull();
  expect(sidebar).toEqual({ mounts: 1, unmounts: 0 });
  await act(async () => root.unmount());
});
