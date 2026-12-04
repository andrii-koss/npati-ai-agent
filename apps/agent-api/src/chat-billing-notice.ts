import { chatNotice, chatNoticeList, creditShortfallNotice, readLegacyCodeRunPlanLimit } from "@npati/shared";
import { billingErrorBody, CreditsExhaustedError, type BillingPolicyError } from "./billing/billing-service";
import { billingPolicyCopy } from "./chat-billing-policy-i18n";
import type { CompanyChatLanguage } from "./company-chat-i18n";
import { planResourceCopy } from "@npati/shared";
import { PlanResourceLimitError } from "@npati/workspace";

const creditCopy: Record<CompanyChatLanguage, { exhausted: string; upgrade: string; buy: string; own: string }> = {
  en: { exhausted: "You’ve used all the Npati credits available on your plan.", upgrade: "Upgrade your plan", buy: "buy more credits", own: "connect your own AI model" },
  uk: { exhausted: "Ви використали всі доступні кредити Npati за вашим тарифом.", upgrade: "Перейдіть на вищий тариф", buy: "придбайте додаткові кредити", own: "підключіть власну AI-модель" },
  ru: { exhausted: "Вы использовали все доступные кредиты Npati по вашему тарифу.", upgrade: "Перейдите на тариф выше", buy: "купите дополнительные кредиты", own: "подключите свою модель ИИ" },
  de: { exhausted: "Sie haben alle verfügbaren Npati-Credits Ihres Tarifs aufgebraucht.", upgrade: "Tarif wechseln", buy: "mehr Credits kaufen", own: "ein eigenes KI-Modell verbinden" },
  fr: { exhausted: "Vous avez utilisé tous les crédits Npati disponibles dans votre forfait.", upgrade: "Passez à un forfait supérieur", buy: "achetez des crédits supplémentaires", own: "connectez votre propre modèle d’IA" },
  es: { exhausted: "Has usado todos los créditos Npati disponibles en tu plan.", upgrade: "Cambia a un plan superior", buy: "compra más créditos", own: "conecta tu propio modelo de IA" },
  it: { exhausted: "Hai esaurito tutti i crediti Npati disponibili nel tuo piano.", upgrade: "Passa a un piano superiore", buy: "acquista altri crediti", own: "collega il tuo modello di IA" },
  pl: { exhausted: "Wykorzystano wszystkie dostępne kredyty Npati w Twoim planie.", upgrade: "Przejdź na wyższy plan", buy: "kup dodatkowe kredyty", own: "podłącz własny model AI" },
  pt: { exhausted: "Usou todos os créditos Npati disponíveis no seu plano.", upgrade: "Mude para um plano superior", buy: "compre mais créditos", own: "ligue o seu próprio modelo de IA" },
  nl: { exhausted: "U hebt alle beschikbare Npati-tegoeden van uw abonnement gebruikt.", upgrade: "Stap over op een hoger abonnement", buy: "koop meer tegoed", own: "verbind uw eigen AI-model" },
  tr: { exhausted: "Planınızdaki tüm kullanılabilir Npati kredilerini tükettiniz.", upgrade: "Planınızı yükseltin", buy: "daha fazla kredi satın alın", own: "kendi yapay zekâ modelinizi bağlayın" },
  zh: { exhausted: "您已用完套餐内可用的 Npati 积分。", upgrade: "升级套餐", buy: "购买更多积分", own: "连接您自己的 AI 模型" },
  ja: { exhausted: "プランで利用できる Npati クレジットを使い切りました。", upgrade: "プランをアップグレード", buy: "クレジットを追加購入", own: "ご自身の AI モデルを接続" },
  ko: { exhausted: "요금제에서 사용할 수 있는 Npati 크레딧을 모두 사용했습니다.", upgrade: "요금제 업그레이드", buy: "크레딧 추가 구매", own: "자체 AI 모델 연결" },
  ar: { exhausted: "استخدمت جميع أرصدة Npati المتاحة في خطتك.", upgrade: "رقِّ خطتك", buy: "اشترِ مزيدًا من الأرصدة", own: "اربط نموذج الذكاء الاصطناعي الخاص بك" },
  hi: { exhausted: "आपने अपने प्लान में उपलब्ध सभी Npati क्रेडिट इस्तेमाल कर लिए हैं।", upgrade: "प्लान अपग्रेड करें", buy: "और क्रेडिट खरीदें", own: "अपना AI मॉडल जोड़ें" },
};

const codeRunLimitLabels = {
  en: ["Monthly limit", "Resets on"],
  uk: ["Місячний ліміт", "Дата поновлення"],
  ru: ["Месячный лимит", "Дата обновления"],
  de: ["Monatslimit", "Nächste Zurücksetzung"],
  fr: ["Quota mensuel", "Date de réinitialisation"],
  es: ["Límite mensual", "Fecha de restablecimiento"],
  it: ["Limite mensile", "Data di ripristino"],
  pl: ["Limit miesięczny", "Data odnowienia"],
  pt: ["Limite mensal", "Data de renovação"],
  nl: ["Maandlimiet", "Datum van vernieuwing"],
  tr: ["Aylık sınır", "Yenilenme tarihi"],
  zh: ["每月额度", "重置日期"],
  ja: ["月間上限", "リセット日"],
  ko: ["월간 한도", "초기화 날짜"],
  ar: ["الحد الشهري", "تاريخ التجديد"],
  hi: ["मासिक सीमा", "रीसेट की तारीख"],
} satisfies Record<CompanyChatLanguage, [string, string]>;

export function localizeSavedCodeRunPlanLimit(text: string, language: CompanyChatLanguage): string | undefined {
  const data = readLegacyCodeRunPlanLimit(text);
  if (!data) return;
  const [title, next] = billingPolicyCopy[language].CODE_RUN_PLAN_LIMIT;
  const [limitLabel, resetLabel] = codeRunLimitLabels[language];
  const limit = new Intl.NumberFormat(language).format(data.limit);
  const reset = new Intl.DateTimeFormat(language, { dateStyle: "long", timeZone: "UTC" }).format(data.reset);
  return chatNotice(title, chatNoticeList([`**${limitLabel}** · ${limit}`, `**${resetLabel}** · ${reset}`]), next,
    `[**${creditCopy[language].upgrade}**](/settings/billing)`);
}

type BillingError = CreditsExhaustedError | BillingPolicyError | PlanResourceLimitError;

export function chatBillingMessage(error: BillingError, language: CompanyChatLanguage) {
  const copy = creditCopy[language];
  if (error instanceof PlanResourceLimitError) {
    const labels = planResourceCopy(language);
    const number = new Intl.NumberFormat(language);
    return chatNotice(labels.exhausted, chatNoticeList([`**${labels[error.resource]}** · ${number.format(error.used)} / ${number.format(error.limit)}`]),
      `[**${copy.upgrade}**](/settings/billing)`);
  }
  if (!(error instanceof CreditsExhaustedError)) {
    if (error.code === "CODE_RUN_PLAN_LIMIT") {
      const message = localizeSavedCodeRunPlanLimit(error.message, language);
      if (message) return message;
    }
    const policies = billingPolicyCopy[language];
    const notice = Object.hasOwn(policies, error.code) ? policies[error.code as keyof typeof policies] : undefined;
    if (!notice) return error.message;
    const [title, next] = notice;
    const upgrade = error.code === "CODE_RUN_PLAN_LIMIT" ? `[**${copy.upgrade}**](/settings/billing)` : "";
    return chatNotice(title, next, upgrade);
  }

  const numbers = new Intl.NumberFormat(language);
  const { available, required } = error.details;
  const reason = error.code === "CREDITS_EXHAUSTED" ? `**${copy.exhausted}**`
    : creditShortfallNotice(language, numbers.format(Math.max(0, available)), numbers.format(required));
  const actions = [`[**${copy.upgrade}**](/settings/billing)`, ...(error.details.actions.includes("buy_credits") ? [copy.buy] : []), copy.own];
  const next = new Intl.ListFormat(language, { type: "disjunction" }).format(actions);
  return `${reason}\n\n${next}${/[。।]$/.test(copy.exhausted) ? copy.exhausted.slice(-1) : "."}`;
}

export function chatBillingErrorBody(error: BillingError, language: CompanyChatLanguage) {
  return { ...billingErrorBody(error), message: chatBillingMessage(error, language) };
}
