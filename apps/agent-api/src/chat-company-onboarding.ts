/**
 * A person with no company asks for a website. The chat offers to create a company at once; on "yes" it creates the
 * company, selects it in the chat and builds the website from the original request in the same turn, so a first test
 * site does not start with a trip to the company settings (V6 step 13, owner's request).
 */
import type { AuthContext, WorkspaceStore } from "@npati/workspace";
import { isWebsiteCompanyOffer, websiteCompanyOffer } from "@npati/shared";
import type { CompanyChatLanguage } from "./company-chat-i18n";

type Copy = { offer: string; yes: string; defaultName: string; created: (name: string) => string };

const COPY: Record<CompanyChatLanguage, Omit<Copy, "offer">> = {
  en: { yes: "Yes, create a company", defaultName: "My company", created: (n) => `Company «${n}» is created and selected in this chat. Starting the website.` },
  uk: { yes: "Так, створи компанію", defaultName: "Моя компанія", created: (n) => `Компанію «${n}» створено й обрано в цьому чаті. Починаю створювати сайт.` },
  ru: { yes: "Да, создай компанию", defaultName: "Моя компания", created: (n) => `Компания «${n}» создана и выбрана в этом чате. Начинаю создавать сайт.` },
  de: { yes: "Ja, Firma anlegen", defaultName: "Meine Firma", created: (n) => `Die Firma «${n}» ist angelegt und in diesem Chat ausgewählt. Die Website wird jetzt erstellt.` },
  fr: { yes: "Oui, créer une entreprise", defaultName: "Mon entreprise", created: (n) => `L'entreprise «${n}» est créée et sélectionnée dans ce chat. Je commence le site.` },
  es: { yes: "Sí, crear una empresa", defaultName: "Mi empresa", created: (n) => `La empresa «${n}» está creada y seleccionada en este chat. Empiezo el sitio web.` },
  it: { yes: "Sì, crea un'azienda", defaultName: "La mia azienda", created: (n) => `L'azienda «${n}» è stata creata e selezionata in questa chat. Inizio il sito web.` },
  pl: { yes: "Tak, utwórz firmę", defaultName: "Moja firma", created: (n) => `Firma «${n}» została utworzona i wybrana w tym czacie. Zaczynam tworzyć stronę.` },
  pt: { yes: "Sim, criar uma empresa", defaultName: "A minha empresa", created: (n) => `A empresa «${n}» foi criada e selecionada neste chat. A começar o site.` },
  nl: { yes: "Ja, maak een bedrijf aan", defaultName: "Mijn bedrijf", created: (n) => `Bedrijf «${n}» is aangemaakt en geselecteerd in deze chat. De website wordt nu gemaakt.` },
  tr: { yes: "Evet, şirket oluştur", defaultName: "Şirketim", created: (n) => `«${n}» şirketi oluşturuldu ve bu sohbette seçildi. Web sitesi oluşturuluyor.` },
  zh: { yes: "是，创建公司", defaultName: "我的公司", created: (n) => `公司「${n}」已创建并在此聊天中选中。正在开始创建网站。` },
  ja: { yes: "はい、会社を作成", defaultName: "マイカンパニー", created: (n) => `会社「${n}」を作成し、このチャットで選択しました。ウェブサイトの作成を始めます。` },
  ko: { yes: "네, 회사 만들기", defaultName: "내 회사", created: (n) => `회사 «${n}»를 만들고 이 채팅에서 선택했습니다. 웹사이트를 만들기 시작합니다.` },
  ar: { yes: "نعم، أنشئ شركة", defaultName: "شركتي", created: (n) => `تم إنشاء الشركة «${n}» واختيارها في هذه الدردشة. أبدأ الآن بإنشاء الموقع.` },
  hi: { yes: "हाँ, कंपनी बनाएं", defaultName: "मेरी कंपनी", created: (n) => `कंपनी «${n}» बनाई गई और इस चैट में चुनी गई। वेबसाइट बनाना शुरू कर रहा हूँ।` },
};

export function companyOnboardingCopy(language: CompanyChatLanguage): Copy {
  const locale = COPY[language] ? language : "en";
  return { ...COPY[locale], offer: websiteCompanyOffer(locale) };
}

/** Whether an assistant message is the offer above, in any language. */
export function isCompanyOffer(text: string | undefined): boolean {
  return isWebsiteCompanyOffer(text ?? "");
}

const DECLINE = /^(?:no|nope|ні|нет|nein|non|nee|nie|não|nao|hayır|hayir|不|いいえ|아니|لا|नहीं|nahi)(?![\p{L}])/iu;
const CONFIRM = /^(?:sì|yes|yep|ok|okay|sure|go|так|да|ага|ок|ja|jawohl|oui|sí|si|tak|sim|evet|是|好|对|行|はい|ええ|네|예|نعم|حسنا|हाँ|हां|haan|ha)(?![\p{L}])/iu;

/**
 * The reply to the offer: undefined when it is not one (a decline or another request), otherwise the company name it
 * gives (a quoted name, or a short name after "yes,") or the default name.
 */
export function onboardingReply(message: string, language: CompanyChatLanguage): { name: string } | undefined {
  const value = message.trim();
  if (!value || DECLINE.test(value)) return undefined;
  const copy = companyOnboardingCopy(language);
  if (value === copy.yes || Object.values(COPY).some((item) => value === item.yes)) return { name: copy.defaultName };
  if (!CONFIRM.test(value)) return undefined;
  const quoted = /[«"“„'']([^«»"“”„'']{2,60})[»"”'']/u.exec(value)?.[1]?.trim();
  if (quoted) return { name: quoted };
  const rest = value.replace(CONFIRM, "").replace(/^[\s,.:;!،，、。！-]+/u, "").trim();
  const words = rest.split(/\s+/u).filter(Boolean);
  return rest && rest.length <= 60 && words.length <= 5 && !/[?？]/u.test(rest) ? { name: rest } : { name: copy.defaultName };
}

/**
 * The turn that answers the offer: when the person has no company yet and the previous assistant message is the offer,
 * a confirmation creates the company and returns the original website request to run in this turn.
 */
export async function continueCompanyOnboarding(input: {
  store: WorkspaceStore; auth: AuthContext; message: string; language: CompanyChatLanguage;
  history: Array<{ role: string; content: string }>; idempotencyKey: string;
}): Promise<{ companyId: string; name: string; request: string; announcement: string } | undefined> {
  const { history } = input;
  const lastAssistant = [...history].reverse().find((item) => item.role === "assistant");
  if (!lastAssistant || !isCompanyOffer(lastAssistant.content)) return undefined;
  const offerIndex = history.lastIndexOf(lastAssistant);
  const request = [...history.slice(0, offerIndex)].reverse().find((item) => item.role === "user")?.content;
  if (!request) return undefined;
  const reply = onboardingReply(input.message, input.language);
  if (!reply) return undefined;
  const companies = (await input.store.listCompanies(input.auth, 1)).items;
  if (companies.length) return undefined;
  const company = await input.store.createCompany(input.auth, { name: reply.name }, input.idempotencyKey);
  return { companyId: company.id, name: company.name, request, announcement: companyOnboardingCopy(input.language).created(company.name) };
}
