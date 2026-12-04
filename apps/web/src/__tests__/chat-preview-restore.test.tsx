// @vitest-environment jsdom
import React, { act, useLayoutEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ChatPreviewPanelProvider, readChatPreview, rememberChatPreview } from "../ChatPreviewPanel";
import { I18nProvider } from "../i18n";
import { SPLIT_STORAGE_KEY } from "../LivePreviewSplitResizer";

const card = { id: "shop", companyId: "studio", name: "Minimalist Website", framework: "HTML/CSS" };
let root: Root;
let originalUrl: string;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  originalUrl = window.location.href;
  window.history.replaceState(null, "", "/c/first-chat");
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  sessionStorage.clear();
  localStorage.removeItem(SPLIT_STORAGE_KEY);
  window.history.replaceState(null, "", originalUrl);
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

it("opens the saved Preview in the first chat commit, before history or the website arrives", async () => {
  const fetcher = vi.fn(() => new Promise<Response>(() => {}));
  vi.stubGlobal("fetch", fetcher);
  localStorage.setItem(SPLIT_STORAGE_KEY, "52");
  rememberChatPreview(card.id, true, card);

  function Composer() {
    useLayoutEffect(() => {
      expect(document.querySelector(".project-chat-preview-layer aside")?.getAttribute("aria-label")).toBe("Preview of " + card.name);
    }, []);
    return <textarea />;
  }

  await act(async () => root.render(
    <MemoryRouter><I18nProvider>
      <ChatPreviewPanelProvider busy={false} conversationId={null} restoringHistory>
        <Composer />
      </ChatPreviewPanelProvider>
    </I18nProvider></MemoryRouter>,
  ));

  expect(document.documentElement.style.getPropertyValue("--chat-split-ratio")).toBe("52%");
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(fetcher).toHaveBeenCalledWith(expect.stringContaining("/projects/shop/preview/status"), expect.anything());
  await act(async () => window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })));
  expect(readChatPreview()).toBeNull();
  expect(document.querySelector(".project-chat-preview-layer")).toBeNull();
});

it("scopes the saved Preview to its chat and recognizes the previous storage format", () => {
  rememberChatPreview(card.id, true, card);
  expect(readChatPreview("/c/another-chat")).toBeNull();
  expect(readChatPreview()).toEqual({ projectId: card.id, card });
  sessionStorage.setItem("npati_open_preview", "/c/first-chat|shop");
  expect(readChatPreview()).toEqual({ projectId: card.id });
});
