// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { I18nProvider } from "./i18n";
import { PageErrorBoundary, isStaleBuildError, reloadForNewBuild } from "./PageErrorBoundary";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let reload: ReturnType<typeof vi.fn>;
beforeEach(() => {
  sessionStorage.clear(); localStorage.clear();
  reload = vi.fn();
  Object.defineProperty(window, "location", { configurable: true, value: { ...window.location, reload } });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => { vi.restoreAllMocks(); document.body.innerHTML = ""; });

let broken = true;
function Page() { if (broken) throw new Error("page bug"); return <p>page content</p>; }

it("keeps a page's render error inside that page, and clears it on Retry or on another address", async () => {
  broken = true;
  const host = document.body.appendChild(document.createElement("div"));
  const root = createRoot(host);
  const view = (path: string) => <I18nProvider><nav>sidebar</nav><PageErrorBoundary resetKey={path}><Page /></PageErrorBoundary></I18nProvider>;
  await act(async () => root.render(view("/company")));
  expect(host.textContent).toContain("sidebar");
  expect(host.querySelector('[role="alert"]')?.textContent).toContain("This page could not be shown");
  expect(reload).not.toHaveBeenCalled();

  broken = false;
  await act(async () => host.querySelector<HTMLButtonElement>(".button-primary")!.click());
  expect(host.textContent).toContain("page content");

  broken = true;
  await act(async () => root.render(view("/company?x=1")));
  await act(async () => root.render(view("/company?x=2")));
  expect(host.querySelector('[role="alert"]')).not.toBeNull();
  broken = false;
  await act(async () => root.render(view("/settings/ai")));
  expect(host.textContent).toContain("page content");
  await act(async () => root.unmount());
});

it("recognizes a page file missing after a deploy and reloads for it once, never in a loop", () => {
  expect(isStaleBuildError(new TypeError("Failed to fetch dynamically imported module: /assets/CompanyPage-x.js"))).toBe(true);
  expect(isStaleBuildError(new Error("page bug"))).toBe(false);
  expect(reloadForNewBuild()).toBe(true);
  expect(reloadForNewBuild()).toBe(false);
  expect(reload).toHaveBeenCalledTimes(1);
});
