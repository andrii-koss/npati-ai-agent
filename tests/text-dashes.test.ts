import { describe, expect, it, vi } from "vitest";
import { withoutLongDashes } from "../apps/agent-api/src/text-dashes";
import { MessagingGateway, type MessagingAdapter } from "../apps/agent-api/src/messaging-gateway";
import { attachResearchSources } from "../apps/agent-api/src/chat-public-errors";

describe("text without long dashes", () => {
  it("writes a hyphen for an em or en dash, a tight one in a range and a list hyphen at a line start", () => {
    expect(withoutLongDashes("Хост — Википедия")).toBe("Хост - Википедия");
    expect(withoutLongDashes("Hostkoss–хостинг")).toBe("Hostkoss - хостинг");
    expect(withoutLongDashes("Зачекайте 2–5 хвилин, 10 — 20 сторінок")).toBe("Зачекайте 2-5 хвилин, 10-20 сторінок");
    expect(withoutLongDashes("Пункти:\n— перший\n  – другий")).toBe("Пункти:\n- перший\n  - другий");
    expect(withoutLongDashes("Без тире - як є")).toBe("Без тире - як є");
  });

  it("cleans the titles of research sources added after the answer", () => {
    const content = attachResearchSources("Звіт.", { sources: [{ url: "https://ru.wikipedia.org/wiki/x", title: "Хост — Википедия" }] }, "uk");
    expect(content).toContain("[Хост - Википедия](https://ru.wikipedia.org/wiki/x)");
    expect(content).not.toMatch(/[–—]/u);
  });

  it("sends every messenger text, edit and photo caption without long dashes", async () => {
    const sendText = vi.fn(async () => ["1"]);
    const editText = vi.fn(async () => undefined);
    const sendAttachment = vi.fn(async () => ["2"]);
    const adapter = {
      channel: "telegram", validateCredential: async () => ({ externalName: "bot" }), configureWebhook: async () => undefined,
      parseInbound: async () => null, sendText, editText, sendAttachment,
    } as unknown as MessagingAdapter;
    const telegram = new MessagingGateway().register(adapter).adapter("telegram");
    await telegram.sendText("token", "chat", "Розробку запущено — зачекайте 2–5 хвилин");
    await telegram.editText!("token", "chat", "1", "Готово — сайт оновлено");
    await telegram.sendAttachment!("token", "chat", { kind: "image", name: "p.png", mimeType: "image/png", dataBase64: "AA==", caption: "Сайт — готовий" });
    expect(sendText).toHaveBeenCalledWith("token", "chat", "Розробку запущено - зачекайте 2-5 хвилин");
    expect(editText).toHaveBeenCalledWith("token", "chat", "1", "Готово - сайт оновлено");
    expect(sendAttachment).toHaveBeenCalledWith("token", "chat", expect.objectContaining({ caption: "Сайт - готовий" }));
  });
});
