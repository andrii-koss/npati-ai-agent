import { describe, expect, it, vi } from "vitest";
import { researchSearchQuery } from "../apps/agent-api/src/chat-public-report-intent";
import { modelSearchQuery } from "../apps/agent-api/src/research-query-fallback";

describe("search query of a research request", () => {
  it("searches for the subject, not the sentence of instructions (Telegram: nothing found for the whole sentence)", () => {
    expect(researchSearchQuery("проаналізуй що таке hostkoss і коротко звіт мені")).toBe("що таке hostkoss");
  });

  it("drops instructions around the subject in Ukrainian, Russian and English", () => {
    expect(researchSearchQuery("Проаналізуй hostkoss.com")).toBe("hostkoss.com");
    expect(researchSearchQuery("досліди ринок кави в Україні і дай короткий звіт")).toBe("ринок кави в Україні");
    expect(researchSearchQuery("Знайди в інтернеті: конкуренти Npati, зроби мені короткий огляд")).toBe("конкуренти Npati");
    expect(researchSearchQuery("будь ласка, розкажи мені про компанію Monobank, коротко резюме")).toBe("про компанію Monobank");
    expect(researchSearchQuery("проанализируй что такое hostkoss и краткий отчёт мне")).toBe("что такое hostkoss");
    expect(researchSearchQuery("Analyze what is Stripe and give me a short report")).toBe("what is Stripe");
    expect(researchSearchQuery("research the coffee market in Poland, brief summary")).toBe("the coffee market in Poland");
  });

  it("drops instructions around the subject in the other chat languages", () => {
    const cases: Array<[string, string]> = [
      ["Analysiere was ist Hostkoss und gib mir einen kurzen Bericht", "was ist Hostkoss"],
      ["Recherchiere im Internet: Kaffeemarkt in Polen, kurze Zusammenfassung", "Kaffeemarkt in Polen"],
      ["Analyse ce qu'est Hostkoss et fais-moi un bref rapport", "ce qu'est Hostkoss"],
      ["Analiza qué es Hostkoss y dame un informe breve", "qué es Hostkoss"],
      ["Analizza cos'è Hostkoss e fammi un breve riassunto", "cos'è Hostkoss"],
      ["Przeanalizuj czym jest Hostkoss i napisz krótki raport", "czym jest Hostkoss"],
      ["Analise o que é Hostkoss e faça um resumo curto", "o que é Hostkoss"],
      ["Analyseer wat Hostkoss is en geef een kort verslag", "wat Hostkoss is"],
      ["Hostkoss nedir araştır ve kısa rapor ver", "Hostkoss nedir"],
      ["分析一下Hostkoss是什么，并给我一份简短的报告", "Hostkoss是什么"],
      ["Hostkossとは何か調べて、簡単なレポートをください", "Hostkossとは何か"],
      ["Hostkoss가 뭔지 분석하고 간단한 보고서 써줘", "Hostkoss가 뭔지"],
      ["حلل ما هو Hostkoss وأعطني تقريرا موجزا", "ما هو Hostkoss"],
      ["Hostkoss क्या है इसका विश्लेषण करें और संक्षिप्त रिपोर्ट दें", "Hostkoss क्या है"],
    ];
    for (const [request, query] of cases) expect(researchSearchQuery(request), request).toBe(query);
  });

  it("keeps a report that is the subject itself", () => {
    expect(researchSearchQuery("explain the annual report of Tesla")).toBe("the annual report of Tesla");
  });

  it("leaves a plain question as it is (only closing punctuation goes), and never returns an empty query", () => {
    expect(researchSearchQuery("що таке hostkoss")).toBe("що таке hostkoss");
    expect(researchSearchQuery("Які новини про OpenAI сьогодні?")).toBe("Які новини про OpenAI сьогодні");
    expect(researchSearchQuery("проаналізуй і коротко звіт")).toBe("проаналізуй і коротко звіт");
    expect(researchSearchQuery("звіт")).toBe("звіт");
  });
});

describe("search query written by the model when a search found nothing", () => {
  const base = { model: "test-model" };
  const answering = (content: string) => vi.fn(async () => ({ content }));

  it("takes the first line of the answer, without quotes or a label", async () => {
    const chat = answering("Query: \"hostkoss\"\nThis is the subject.");
    await expect(modelSearchQuery(chat, base, "kerro mitä hostkoss on ja lyhyt raportti", "kerro mitä hostkoss on ja lyhyt raportti")).resolves.toBe("hostkoss");
    expect(chat).toHaveBeenCalledWith(expect.objectContaining({ model: "test-model", reasoningMode: "disabled" }));
  });

  it("gives nothing when the model repeats the searched query, answers empty or fails", async () => {
    await expect(modelSearchQuery(answering("Що таке hostkoss"), base, "x", "що таке hostkoss")).resolves.toBeUndefined();
    await expect(modelSearchQuery(answering("  \n "), base, "x", "y")).resolves.toBeUndefined();
    await expect(modelSearchQuery(vi.fn(async () => { throw new Error("provider down"); }), base, "x", "y")).resolves.toBeUndefined();
  });
});
