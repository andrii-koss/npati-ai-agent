import { describe, expect, it } from "vitest";
import { explicitlyRequestsWebResearch, forbidsNewWebResearch } from "../apps/agent-api/src/chat-text-directives";

describe("explicit web research requests in several languages", () => {
  it("recognizes research verbs and requests for sources", () => {
    for (const message of [
      "Pesquisa os preços médios da mensalidade de estúdios de fitness boutique em Lisboa, com fontes.",
      "Recherchiere zwei echte deutsche Bäckerei-Websites und nenne drei Designideen",
      "Recherche les prix moyens des boulangeries à Lyon",
      "Busca en internet los precios de gimnasios en Madrid",
      "Порівняй ціни на хліб з джерелами",
    ]) expect(explicitlyRequestsWebResearch(message), message).toBe(true);
    expect(explicitlyRequestsWebResearch("Використай попередній аналіз цін і запропонуй ціну. Не шукай заново.")).toBe(false);
  });

  it.each([
    "Do not search the web.", "Не шукай в інтернеті.", "Не ищи в интернете.", "Ne cherche pas en ligne.",
    "Ohne neue Suche.", "Sin buscar en internet.", "Non cercare su Internet.", "Nie szukaj w internecie.",
    "Sem nova pesquisa.", "Zoek niet op internet.", "İnternette arama yapma.", "不要再搜索。",
    "検索しないでください。", "검색하지 마세요.", "لا تبحث على الإنترنت.", "इंटरनेट पर खोज न करें।",
  ])("blocks a new lookup when the user declines it (%s)", wording => {
    const message = "https://example.org/ " + wording;
    expect(forbidsNewWebResearch(message)).toBe(true);
    expect(explicitlyRequestsWebResearch(message)).toBe(false);
  });
});
