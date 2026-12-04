import { describe, expect, it } from "vitest";
import { codingProviderFailureMessage, publicChatError } from "../apps/agent-api/src/chat-public-errors";
import { withOmniRouteCredential } from "@npati/omniroute-adapter";
import { InferenceRouteFailure } from "../apps/agent-api/src/production-resilient-ai-engine";
import { BillingPolicyError, CreditsExhaustedError } from "../apps/agent-api/src/billing/billing-service";
import { companyOnboardingCopy, isCompanyOffer, onboardingReply } from "../apps/agent-api/src/chat-company-onboarding";
import type { CompanyChatLanguage } from "@npati/shared";

const failure = (status: number) => new InferenceRouteFailure([{ modelId: "deepseek/deepseek-flash", httpStatus: status }], new Error(`OmniRoute request failed: HTTP ${status}`));

describe("provider failures in chat", () => {
  it("tells a Ukrainian user what happened, in Ukrainian, with advice that fits the status", () => {
    const uk = "Напиши, будь ласка, план на тиждень";
    expect(publicChatError(failure(429), undefined, uk)).toBe("Маршрут AI «deepseek/deepseek-flash» не відповів (HTTP 429). Досягнуто ліміту запитів або квоти провайдера. Спробуйте за хвилину або виберіть іншу модель.");
    expect(publicChatError(failure(401), undefined, uk)).toContain("Провайдер відхилив запит");
    expect(publicChatError(failure(502), undefined, uk)).toContain("Провайдер тимчасово недоступний");
    expect(publicChatError(failure(503), undefined, "Напиши мне план")).toContain("Провайдер временно недоступен");
    expect(publicChatError(failure(429), undefined, "日本語で答えて")).toContain("リクエスト上限");
  });

  it("keeps English for a short Latin message whose language is not clear", () => {
    expect(publicChatError(failure(429), undefined, "Try again")).toContain("The provider rate limit or quota was reached");
    expect(publicChatError(failure(500), undefined, "Hello")).toContain("The provider is temporarily unavailable");
    expect(publicChatError(failure(429), undefined, "Por favor, inténtalo de nuevo más tarde")).toContain("límite de solicitudes");
  });
});

it("keeps Automatic model and fallback names out of chat and coding errors", () => {
  const model = "deepseek/deepseek-flash";
  const error = failure(503);
  const auto = { resolveAutoCandidates: async () => [model] };
  withOmniRouteCredential(auto, () => {
    expect(publicChatError(error, model, "Hello")).not.toContain(model);
    expect(codingProviderFailureMessage(error, model)).not.toContain(model);
    expect(codingProviderFailureMessage(new Error("HTTP 503 from " + model), model)).not.toContain(model);
  });
  expect(codingProviderFailureMessage(error, model)).toContain(model);
});

it("offers a credit purchase on an eligible plan when the balance is zero", () => {
  const error = new CreditsExhaustedError({ planCode: "pro", required: 3, available: 0, canBuyCredits: true, canAutoReload: false, creditCycleEnd: "", actions: ["buy_credits", "upgrade", "use_own_model"] });
  expect(error.code).toBe("CREDITS_EXHAUSTED");
  expect(codingProviderFailureMessage(error, "auto", "uk")).toBe("**Ви використали всі доступні кредити Npati за вашим тарифом.**\n\n[**Перейдіть на вищий тариф**](/settings/billing), придбайте додаткові кредити або підключіть власну AI-модель.");
});

const companyExamples: Record<CompanyChatLanguage, [reply: string, name: string]> = {
  en: ["yes, Sunrise Bakery", "Sunrise Bakery"],
  uk: ["так, Пекарня Світанок", "Пекарня Світанок"],
  ru: ["да, Пекарня Рассвет", "Пекарня Рассвет"],
  de: ["ja, Sonnenbäckerei", "Sonnenbäckerei"],
  fr: ["oui, Boulangerie Aurore", "Boulangerie Aurore"],
  es: ["sí, Panadería Amanecer", "Panadería Amanecer"],
  it: ["sì, Forno Aurora", "Forno Aurora"],
  pl: ["tak, Piekarnia Świt", "Piekarnia Świt"],
  pt: ["sim, Padaria Aurora", "Padaria Aurora"],
  nl: ["ja, Bakkerij Dageraad", "Bakkerij Dageraad"],
  tr: ["evet, Şafak Fırını", "Şafak Fırını"],
  zh: ["是，晨光面包店", "晨光面包店"],
  ja: ["はい、朝焼けベーカリー", "朝焼けベーカリー"],
  ko: ["네, 새벽 베이커리", "새벽 베이커리"],
  ar: ["نعم، مخبز الفجر", "مخبز الفجر"],
  hi: ["हाँ, सूर्योदय बेकरी", "सूर्योदय बेकरी"],
};

it.each(["PLAN_DAILY_LIMIT", "PLAN_RATE_LIMITED", "CODE_RUN_PLAN_LIMIT", "CONTEXT_TOO_LONG_FOR_PLAN", "MODEL_NOT_IN_PLAN", "BILLING_UNAVAILABLE"])("formats %s in all 16 chat languages", code => {
  const error = new BillingPolicyError("raw provider text", 429, code);
  const notices = (Object.keys(companyExamples) as CompanyChatLanguage[]).map(language => codingProviderFailureMessage(error, "auto", language));
  expect(new Set(notices).size).toBe(16);
  for (const notice of notices) {
    expect(notice).toMatch(/^\*\*[^\n]+\*\*\n\n\S/u);
    expect(notice).not.toContain("raw provider text");
    if (code === "CODE_RUN_PLAN_LIMIT") expect(notice).toMatch(/\[\*\*[^\]]+\*\*\]\(\/settings\/billing\)$/u);
  }
});

it.each(Object.entries(companyExamples) as [CompanyChatLanguage, [string, string]][])("formats both system notices in %s", (language, [reply, name]) => {
  const offer = companyOnboardingCopy(language).offer;
  expect(isCompanyOffer(offer)).toBe(true);
  expect(offer).toMatch(/^\*\*[^\n]+\*\*\n\n/u);
  expect(offer.match(/^- \*\*/gm)).toHaveLength(2);
  expect(offer).toContain(reply);
  expect(onboardingReply(reply, language)).toEqual({ name });

  const error = new CreditsExhaustedError({ planCode: "free", required: 1234, available: 1, canBuyCredits: false, canAutoReload: false, creditCycleEnd: "", actions: ["upgrade", "use_own_model"] });
  const notice = codingProviderFailureMessage(error, "auto", language);
  const numbers = new Intl.NumberFormat(language);
  expect(notice).toMatch(/^\*\*[^\n]+\*\*\n\n/u);
  expect(notice.match(/^- \*\*/gm)).toHaveLength(2);
  expect(notice).toContain(`**${numbers.format(1)}**`);
  expect(notice).toContain(`**${numbers.format(1234)}**`);
  expect(notice).toMatch(/\n\n\[\*\*[^\]]+\*\*\]\(\/settings\/billing\)/u);
});
