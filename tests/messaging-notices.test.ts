import { describe, expect, it, vi } from "vitest";
import { CryptoVault, type AuthContext } from "@npati/workspace";
import { MessagingInboundDispatcher } from "../apps/agent-api/src/messaging-inbound-dispatcher";
import { MessagingIntegrationsRepository } from "../apps/agent-api/src/messaging-integrations-repository";
import { messagingFailureText, messagingNotices, projectOutcomeMessage } from "../apps/agent-api/src/messaging-notices";
import { OutboundExfiltrationError } from "../apps/agent-api/src/outbound-exfiltration-guard";
import { runMessagingChatTurn } from "../apps/agent-api/src/messaging-chat-bridge";

const owner: AuthContext = { workspaceId: "workspace-notices", userId: "owner-notices", permissions: ["workspace:read", "business:manage", "tools:execute"] };
const link = "https://ai.npati.com/projects/c1/p1";

describe("messaging notices speak the person's language", () => {
  it("uses the language of the message for progress and development notices", () => {
    expect(messagingNotices("створи мені сайт для кав'ярні").working).toBe("Працюю над вашим запитом…");
    expect(messagingNotices("створи мені сайт для кав'ярні").developmentStarted).toMatch(/^Розробку запущено.*2-5 хвилин.*надішлю результат/u);
    expect(messagingNotices("создай мне сайт для кофейни").working).toBe("Работаю над вашим запросом…");
    expect(messagingNotices("create a website for my coffee shop").developmentStarted).toMatch(/^Development has started.*2-5 minutes/u);
  });

  it("reports a project outcome with a link instead of the chat's code-heavy report", () => {
    const uk = "створи мені сайт для кав'ярні";
    expect(projectOutcomeMessage({ intent: "CREATE_WEBSITE", projectCard: { name: "Кав'ярня" }, run: { status: "completed" } }, link, uk))
      .toBe(`Готово! Проєкт «Кав'ярня» створено.\nВідкрити: ${link}`);
    expect(projectOutcomeMessage({ intent: "EDIT_PROJECT", projectCard: { name: "Кав'ярня" } }, link, "зміни колір на зелений"))
      .toBe(`Готово! Зміни в проєкті «Кав'ярня» внесено.\nВідкрити: ${link}`);
    expect(projectOutcomeMessage({ intent: "CREATE_WEBSITE", projectCard: { name: "Кав'ярня" }, run: { status: "failed" } }, link, uk))
      .toMatch(/^Не вдалося завершити роботу над «Кав'ярня»/u);
  });

  it("points an answer the guard kept out of the messenger to the conversation in the app", () => {
    const refused = new OutboundExfiltrationError("approval_required", "Outbound messaging needs approval", {} as never);
    expect(messagingFailureText(refused, "покажи мені код сайту, будь ласка", "https://ai.npati.com/", "conv-1"))
      .toBe("Відповідь містить код або службові дані проєкту, тому в месенджер її не надіслано. Прочитайте її в застосунку: https://ai.npati.com/c/conv-1");
    // Any other failure keeps the chat's localized notice, never the raw error.
    expect(messagingFailureText(new Error("socket hang up"), "привіт, як справи у тебе сьогодні", "https://ai.npati.com", "conv-1")).not.toContain("socket hang up");
  });
});

describe("messaging chat turn events", () => {
  it("passes the chat's 'development started' event to the channel", async () => {
    const sse = 'event: progress\ndata: {"stage":"routing"}\n\nevent: code_session\ndata: {"session":{"id":"s1"}}\n\nevent: result\ndata: {"message":"done"}\n\n';
    const app = { inject: async () => ({ statusCode: 200, headers: { "content-type": "text/event-stream" }, stream: () => [Buffer.from(sse)] }) };
    const events: string[] = [];
    const turn = await runMessagingChatTurn(app as never, owner, { message: "x" }, { onEvent: (event) => events.push(event) });
    expect(events).toEqual(["progress", "code_session"]);
    expect(turn.result?.message).toBe("done");
  });
});

describe("messaging delivery of a long development turn", () => {
  it("shows the development notice in place of the progress line and sends the result as a new message", async () => {
    const repo = new MessagingIntegrationsRepository(undefined, undefined, new CryptoVault("notices-test-key-longer-than-32-chars"));
    const created = await repo.createDiscord(owner, null, { displayName: "Notices", credential: "raw", botUsername: "@npati", scope: "account" });
    const connection = (await repo.getInternal(created.connection.id))!;
    connection.status = "connected";
    connection.settings.delivery.progressive = true;
    connection.settings.notifications.status = true;
    connection.settings.discord.dmPolicy = "open";
    const sent: string[] = [], edited: string[] = [];
    const sendText = vi.fn(async (_token: string, _chat: string, text: string) => { sent.push(text); return [`m${sent.length}`]; });
    const editText = vi.fn(async (_token: string, _chat: string, _id: string, text: string) => { edited.push(text); });
    const handleMessage = vi.fn(async ({ onNotice }: { onNotice?: (text: string) => void }) => {
      onNotice?.(messagingNotices("створи мені сайт для кав'ярні").developmentStarted);
      return { message: `Готово! Проєкт «Кав'ярня» створено.\nВідкрити: ${link}` };
    });
    const dispatcher = new MessagingInboundDispatcher({ store: {} as never, repo, adapter: { channel: "discord", validateCredential: vi.fn(), configureWebhook: vi.fn(), parseInbound: vi.fn(), sendText, editText } as never, handleMessage: handleMessage as never });
    await dispatcher.dispatch(connection, { externalUserId: "user-1", externalChatId: "dm-1", roleIds: [], mentioned: true, text: "створи мені сайт для кав'ярні", attachments: [], messageId: "m-in", eventId: "e-1", chatType: "private" } as never);
    await vi.waitFor(() => expect(sent.some((text) => text.startsWith("Готово!"))).toBe(true));
    expect(sent[0]).toMatch(/^Розробку запущено/u);
    expect(sent.at(-1)).toBe(`Готово! Проєкт «Кав'ярня» створено.\nВідкрити: ${link}`);
    expect(edited).not.toContain(`Готово! Проєкт «Кав'ярня» створено.\nВідкрити: ${link}`);
    expect([...sent, ...edited].some((text) => /NPATI is working/.test(text))).toBe(false);
  });
});

describe("when a messaging bot announces development", () => {
  it("recognises the chat's coding-run start, also without the development inbox", async () => {
    const { developmentStartFromEvent } = await import("../apps/agent-api/src/messaging-notices");
    expect(developmentStartFromEvent("progress", { routed: "code_runner", intent: "CREATE_WEBSITE" })).toBe("create");
    expect(developmentStartFromEvent("progress", { routed: "code_runner", intent: "CREATE_PROJECT" })).toBe("create");
    expect(developmentStartFromEvent("progress", { routed: "code_runner", intent: "EDIT_PROJECT" })).toBe("change");
    expect(developmentStartFromEvent("progress", { routed: "chat_development", processes: [] })).toBe("create");
    expect(developmentStartFromEvent("progress", { type: "search_started" })).toBeNull();
    expect(developmentStartFromEvent("delta", { delta: "x" })).toBeNull();
    expect(messagingNotices("зміни основний колір сайту на зелений").changesStarted).toMatch(/^Вношу зміни у ваш проєкт.*1-3 хвилини/u);
  });
});

describe("notice wording", () => {
  it("uses no long dashes in any language", async () => {
    const source = await import("node:fs").then((fs) => fs.readFileSync(new URL("../apps/agent-api/src/messaging-notices.ts", import.meta.url), "utf8"));
    const table = source.slice(source.indexOf("const COPY"), source.indexOf("/** Notices in the language"));
    expect(table).not.toMatch(/[—–]/u);
    expect(messagingNotices("створи мені сайт для кав'ярні").developmentStarted)
      .toBe("Розробку запущено: агент уже створює ваш проєкт. Це займе приблизно 2-5 хвилин. Щойно все буде готово, я надішлю результат сюди.");
  });

  it("reports the outcome the bot announced when the work started", () => {
    const result = { routed: "code_runner", intent: "CODE_TASK", projectCard: { name: "Кав'ярня" } };
    expect(projectOutcomeMessage(result, link, "створи мені сайт для кав'ярні", "create")).toBe(`Готово! Проєкт «Кав'ярня» створено.\nВідкрити: ${link}`);
    expect(projectOutcomeMessage(result, link, "зміни основний колір сайту на зелений", "change")).toBe(`Готово! Зміни в проєкті «Кав'ярня» внесено.\nВідкрити: ${link}`);
  });
});

describe("project photo for a messenger", () => {
  const visual = { screenshots: [{ captureMode: "visual", mimeType: "image/png", base64Data: "iVBORw0KGgo=" }] };
  it("takes a fresh screenshot, then the saved one, and gives up quietly", async () => {
    const { projectPhoto } = await import("../apps/agent-api/src/messaging-project-photo");
    const saved = { dataUrl: "data:image/webp;base64,UklGRg==", capturedAt: "2026-12-01T00:00:00Z" };
    const fresh = await projectPhoto({ inspect: async () => visual, getSavedThumbnail: async () => saved } as never, owner, "c1", "p1");
    expect(fresh).toEqual({ kind: "image", name: "project.png", mimeType: "image/png", dataBase64: "iVBORw0KGgo=" });
    const fallback = await projectPhoto({ inspect: async () => { throw new Error("preview unavailable"); }, getSavedThumbnail: async () => saved } as never, owner, "c1", "p1");
    expect(fallback).toMatchObject({ mimeType: "image/webp", name: "project.webp" });
    const slow = await projectPhoto({ inspect: () => new Promise(() => undefined), getSavedThumbnail: async () => saved } as never, owner, "c1", "p1", 20);
    expect(slow?.mimeType).toBe("image/webp");
    expect(await projectPhoto({ inspect: async () => ({ screenshots: [] }), getSavedThumbnail: async () => null } as never, owner, "c1", "p1")).toBeNull();
    expect(await projectPhoto({ inspect: async () => ({ screenshots: [] }), getSavedThumbnail: async () => ({ dataUrl: "javascript:alert(1)" }) } as never, owner, "c1", "p1")).toBeNull();
  });

  it("sends one photo with the outcome as its caption, and text when the photo cannot be sent", async () => {
    const run = async (photoFails: boolean) => {
      const repo = new MessagingIntegrationsRepository(undefined, undefined, new CryptoVault("photo-test-key-longer-than-32-chars!!"));
      const created = await repo.createDiscord(owner, null, { displayName: "Photo", credential: "raw", botUsername: "@npati", scope: "account" });
      const connection = (await repo.getInternal(created.connection.id))!;
      connection.status = "connected"; connection.settings.discord.dmPolicy = "open";
      const sent: string[] = [], photos: Array<{ caption?: string; mimeType: string }> = [];
      const sendText = vi.fn(async (_t: string, _c: string, text: string) => { sent.push(text); return [`m${sent.length}`]; });
      const sendAttachment = vi.fn(async (_t: string, _c: string, file: { caption?: string; mimeType: string }) => { if (photoFails) throw new Error("telegram down"); photos.push(file); });
      const outcome = `Готово! Проєкт «Кав'ярня» створено.\nВідкрити: ${link}`;
      const handleMessage = vi.fn(async () => ({ message: outcome, photo: { kind: "image", name: "project.png", mimeType: "image/png", dataBase64: "iVBORw0KGgo=" } }));
      const dispatcher = new MessagingInboundDispatcher({ store: {} as never, repo, adapter: { channel: "discord", validateCredential: vi.fn(), configureWebhook: vi.fn(), parseInbound: vi.fn(), sendText, sendAttachment } as never, handleMessage: handleMessage as never });
      await dispatcher.dispatch(connection, { externalUserId: "user-1", externalChatId: "dm-1", roleIds: [], mentioned: true, text: "створи мені сайт для кав'ярні", attachments: [], messageId: "m-in", eventId: `e-${photoFails}`, chatType: "private" } as never);
      await vi.waitFor(() => expect(sendAttachment).toHaveBeenCalled());
      return { sent, photos, outcome };
    };
    const ok = await run(false);
    await vi.waitFor(() => expect(ok.photos).toHaveLength(1));
    expect(ok.photos[0]).toMatchObject({ caption: ok.outcome, mimeType: "image/png" });
    expect(ok.sent).not.toContain(ok.outcome);
    const failed = await run(true);
    await vi.waitFor(() => expect(failed.sent).toContain(failed.outcome));
  });
});
