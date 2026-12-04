import { describe, expect, it } from "vitest";
import { getChatMessagesWithProjectCards, localizeRunStopNotice, publicCodeChatReply } from "../apps/agent-api/src/project-chat-cards";

describe("Coding Agent stop notice in the chat language", () => {
  it("renders the run's stop notices in the conversation language and keeps the technical detail", async () => {
    expect(localizeRunStopNotice("Stopped after 12 minutes: the time limit was reached.", "uk")).toBe("**Досягнуто ліміту часу.**\n\n- **Ліміт часу (хв)** · 12");
    expect(localizeRunStopNotice("Stopped: the same error (code.fs.edit:edit_no_match) kept repeating.", "uk")).toContain("`code.fs.edit:edit_no_match`");
    expect(localizeRunStopNotice("Stopped: the self-review could not be completed (review_parser_unavailable), so the change was not reviewed.", "pt")).toContain("**A revisão do código interrompeu a execução.**");
    expect(localizeRunStopNotice("Stopped after 3 minutes: the time limit was reached.", "en")).toContain("**The time limit was reached.**");
    const card = { id: "p", projectId: "p", companyId: "c", name: "Site", kind: "website_project" } as never;
    expect(await publicCodeChatReply({} as never, {} as never, card, "Stopped after 12 minutes: the time limit was reached.", "de")).toMatch(/^\*\*Das Zeitlimit wurde erreicht\.\*\*/u);
    expect(await publicCodeChatReply({} as never, {} as never, card, "Changed the button colour.", "uk")).toBe("Changed the button colour.");
  });

  it("uses the preceding user messages when displaying an archived stop", async () => {
    const actual = await getChatMessagesWithProjectCards({ getUserSetting: async () => null } as never, {} as never, "c", [
      { id: "u", conversationId: "c", createdAt: "2026-01-01", role: "user", content: "Améliore la présentation de cette page, s’il te plaît." },
      { id: "a", conversationId: "c", createdAt: "2026-01-02", role: "assistant", content: "Stopped after 5 minutes: the time limit was reached." },
    ]);
    expect(actual[1]?.content).toBe("**La limite de temps a été atteinte.**\n\n- **Limite de temps (min)** · 5");
  });
});
