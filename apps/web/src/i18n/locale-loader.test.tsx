// @vitest-environment jsdom
// Languages other than English load on demand (i18n/locale-loader.ts). A fresh module set stands for a fresh page:
// the setup file has loaded every language into the shared one.
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, expect, it, vi } from "vitest";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
beforeEach(() => { vi.resetModules(); localStorage.clear(); });

it("starts with English only and loads another language once, when a text in it is asked for", async () => {
  const loader = await import("./locale-loader");
  const i18n = await import("./index");
  expect(loader.loadedDictionary("en")).toBeDefined();
  expect(loader.loadedDictionary("uk")).toBeUndefined();
  // Asked before it is loaded: English meanwhile, and the load starts.
  expect(i18n.textIn("uk", "aiMarketplace.stats.providersConnected")).toBe("providers connected");
  await loader.loadLanguage("uk");
  expect(i18n.textIn("uk", "aiMarketplace.stats.providersConnected")).toBe("підключених провайдерів");
  expect(loader.loadedDictionary("de")).toBeUndefined();
});

it("loads the saved interface language before the first render, and switches to an unloaded one only when it is in", async () => {
  localStorage.setItem("npati_language", "uk");
  const { I18nProvider, preloadInterfaceLanguage, useTranslation } = await import("./index");
  await preloadInterfaceLanguage();
  let api: ReturnType<typeof useTranslation> | undefined;
  const seen: string[] = [];
  function Probe() { api = useTranslation(); const text = api.t("aiMarketplace.stats.providersConnected"); seen.push(text); return <span>{text}</span>; }
  const host = document.body.appendChild(document.createElement("div"));
  const root = createRoot(host);
  await act(async () => root.render(<I18nProvider><Probe /></I18nProvider>));
  expect(host.textContent).toBe("підключених провайдерів");
  expect(seen).not.toContain("providers connected");

  await act(async () => { api!.changeLanguage("de"); await new Promise((resolve) => setTimeout(resolve, 0)); });
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
  expect(host.textContent).toBe("verbundene Anbieter");
  expect(seen).not.toContain("providers connected");
  expect(localStorage.getItem("npati_language")).toBe("de");
  await act(async () => root.unmount());
});
