import type { CompanyChatLanguage } from "./chat-language";

type CompanyOfferCopy = {
  legacy: string;
  heading: string;
  intro: string;
  withoutName: string;
  confirm: string;
  withName: string;
  example: string;
  next: string;
};

const companyOfferCopy: Record<CompanyChatLanguage, CompanyOfferCopy> = {
  en: { legacy: "To create a website you need a company first: every project belongs to one. I can create it right now. Reply \"yes\" or give its name, for example \"yes, Sunrise Bakery\". I will select it in this chat and start the website straight away.", heading: "You need a company before creating a website.", intro: "Every project belongs to a company. I can create one now.", withoutName: "Without a name", confirm: "Reply “yes”.", withName: "With a name", example: "For example, reply “yes, Sunrise Bakery”.", next: "I’ll select the company in this chat and start building the website." },
  uk: { legacy: "Щоб створити сайт, спершу потрібна компанія: кожен проєкт належить компанії. Я можу створити її просто зараз. Відповідайте «так» або вкажіть назву, наприклад «так, Пекарня Світанок». Я оберу її в цьому чаті й одразу почну створювати сайт.", heading: "Щоб створити сайт, спершу потрібна компанія.", intro: "Кожен проєкт належить компанії. Я можу створити її просто зараз.", withoutName: "Без назви", confirm: "відповідайте «так».", withName: "З назвою", example: "введіть, наприклад, «так, Пекарня Світанок».", next: "Я оберу компанію в цьому чаті й одразу почну створювати сайт." },
  ru: { legacy: "Чтобы создать сайт, сначала нужна компания: каждый проект принадлежит компании. Я могу создать её прямо сейчас. Ответьте «да» или укажите название, например «да, Пекарня Рассвет». Я выберу её в этом чате и сразу начну создавать сайт.", heading: "Чтобы создать сайт, сначала нужна компания.", intro: "Каждый проект принадлежит компании. Я могу создать её прямо сейчас.", withoutName: "Без названия", confirm: "ответьте «да».", withName: "С названием", example: "напишите, например, «да, Пекарня Рассвет».", next: "Я выберу компанию в этом чате и сразу начну создавать сайт." },
  de: { legacy: "Für eine Website brauchen Sie zuerst eine Firma: Jedes Projekt gehört zu einer Firma. Ich kann sie sofort anlegen. Antworten Sie mit „ja“ oder nennen Sie den Namen, zum Beispiel „ja, Sonnenbäckerei“. Ich wähle sie in diesem Chat aus und beginne sofort mit der Website.", heading: "Für eine Website brauchen Sie zuerst eine Firma.", intro: "Jedes Projekt gehört zu einer Firma. Ich kann sie jetzt anlegen.", withoutName: "Ohne Namen", confirm: "Antworten Sie mit „ja“.", withName: "Mit Namen", example: "Antworten Sie zum Beispiel mit „ja, Sonnenbäckerei“.", next: "Ich wähle die Firma in diesem Chat aus und beginne mit der Website." },
  fr: { legacy: "Pour créer un site web, il faut d'abord une entreprise : chaque projet appartient à une entreprise. Je peux la créer tout de suite. Répondez « oui » ou donnez son nom, par exemple « oui, Boulangerie Aurore ». Je la sélectionnerai dans ce chat et je commencerai le site aussitôt.", heading: "Il faut d’abord une entreprise pour créer un site web.", intro: "Chaque projet appartient à une entreprise. Je peux la créer dès maintenant.", withoutName: "Sans nom", confirm: "Répondez « oui ».", withName: "Avec un nom", example: "Répondez par exemple « oui, Boulangerie Aurore ».", next: "Je sélectionnerai l’entreprise dans ce chat et commencerai à créer le site." },
  es: { legacy: "Para crear un sitio web primero necesitas una empresa: cada proyecto pertenece a una. Puedo crearla ahora mismo. Responde «sí» o indica su nombre, por ejemplo «sí, Panadería Amanecer». La seleccionaré en este chat y empezaré el sitio enseguida.", heading: "Para crear un sitio web, primero necesitas una empresa.", intro: "Cada proyecto pertenece a una empresa. Puedo crearla ahora mismo.", withoutName: "Sin nombre", confirm: "responde «sí».", withName: "Con nombre", example: "responde, por ejemplo, «sí, Panadería Amanecer».", next: "Seleccionaré la empresa en este chat y empezaré a crear el sitio." },
  it: { legacy: "Per creare un sito web serve prima un'azienda: ogni progetto appartiene a un'azienda. Posso crearla subito. Rispondi «sì» oppure indica il nome, per esempio «sì, Forno Aurora». La selezionerò in questa chat e inizierò subito il sito.", heading: "Per creare un sito web serve prima un’azienda.", intro: "Ogni progetto appartiene a un’azienda. Posso crearla subito.", withoutName: "Senza nome", confirm: "rispondi «sì».", withName: "Con un nome", example: "rispondi, per esempio, «sì, Forno Aurora».", next: "Selezionerò l’azienda in questa chat e inizierò a creare il sito." },
  pl: { legacy: "Aby utworzyć stronę, najpierw potrzebna jest firma: każdy projekt należy do firmy. Mogę ją utworzyć od razu. Odpowiedz „tak” albo podaj nazwę, na przykład „tak, Piekarnia Świt”. Wybiorę ją w tym czacie i od razu zacznę tworzyć stronę.", heading: "Aby utworzyć stronę, najpierw potrzebna jest firma.", intro: "Każdy projekt należy do firmy. Mogę ją utworzyć od razu.", withoutName: "Bez nazwy", confirm: "odpowiedz „tak”.", withName: "Z nazwą", example: "odpowiedz na przykład „tak, Piekarnia Świt”.", next: "Wybiorę firmę w tym czacie i zacznę tworzyć stronę." },
  pt: { legacy: "Para criar um site é preciso primeiro uma empresa: cada projeto pertence a uma. Posso criá-la agora mesmo. Responde «sim» ou indica o nome, por exemplo «sim, Padaria Aurora». Vou selecioná-la neste chat e começar o site de imediato.", heading: "Para criar um site, é preciso primeiro uma empresa.", intro: "Cada projeto pertence a uma empresa. Posso criá-la agora mesmo.", withoutName: "Sem nome", confirm: "responde «sim».", withName: "Com nome", example: "responde, por exemplo, «sim, Padaria Aurora».", next: "Vou selecionar a empresa nesta conversa e começar a criar o site." },
  nl: { legacy: "Voor een website is eerst een bedrijf nodig: elk project hoort bij een bedrijf. Ik kan het nu meteen aanmaken. Antwoord met „ja” of geef de naam, bijvoorbeeld „ja, Bakkerij Dageraad”. Ik selecteer het in deze chat en begin direct aan de website.", heading: "Voor een website is eerst een bedrijf nodig.", intro: "Elk project hoort bij een bedrijf. Ik kan er nu een aanmaken.", withoutName: "Zonder naam", confirm: "antwoord met ‘ja’.", withName: "Met naam", example: "antwoord bijvoorbeeld met ‘ja, Bakkerij Dageraad’.", next: "Ik selecteer het bedrijf in deze chat en begin met de website." },
  tr: { legacy: "Web sitesi oluşturmak için önce bir şirket gerekir: her proje bir şirkete aittir. Şirketi hemen oluşturabilirim. «evet» yazın ya da adını verin, örneğin «evet, Şafak Fırını». Onu bu sohbette seçip web sitesine hemen başlayacağım.", heading: "Web sitesi oluşturmak için önce bir şirket gerekir.", intro: "Her proje bir şirkete aittir. Şirketi şimdi oluşturabilirim.", withoutName: "Ad belirtmeden", confirm: "“evet” yazın.", withName: "Ad belirterek", example: "örneğin “evet, Şafak Fırını” yazın.", next: "Şirketi bu sohbette seçip web sitesini oluşturmaya başlayacağım." },
  zh: { legacy: "创建网站需要先有一个公司：每个项目都属于一个公司。我现在就可以为你创建。回复“是”，或直接给出名称，例如“是，晨光面包店”。我会在这个聊天中选中它，并立即开始创建网站。", heading: "创建网站前，需要先创建公司。", intro: "每个项目都属于一家公司。我现在就可以为你创建。", withoutName: "使用默认名称", confirm: "回复“是”。", withName: "指定名称", example: "例如，回复“是，晨光面包店”。", next: "我会在当前对话中选择这家公司，然后开始创建网站。" },
  ja: { legacy: "ウェブサイトを作成するには、まず会社が必要です（プロジェクトは会社に属します）。今すぐ作成できます。「はい」と返信するか、「はい、朝焼けベーカリー」のように名前を指定してください。このチャットで会社を選択し、すぐにウェブサイトの作成を始めます。", heading: "ウェブサイトを作成するには、まず会社が必要です。", intro: "すべてのプロジェクトは会社に属します。今すぐ会社を作成できます。", withoutName: "名前を指定しない場合", confirm: "「はい」と返信してください。", withName: "名前を指定する場合", example: "たとえば「はい、朝焼けベーカリー」と返信してください。", next: "このチャットで作成した会社を選択し、ウェブサイトの作成を始めます。" },
  ko: { legacy: "웹사이트를 만들려면 먼저 회사가 필요합니다. 모든 프로젝트는 회사에 속합니다. 지금 바로 만들어 드릴 수 있습니다. \"네\"라고 답하거나 \"네, 새벽 베이커리\"처럼 이름을 알려 주세요. 이 채팅에서 회사를 선택하고 바로 웹사이트를 만들기 시작하겠습니다.", heading: "웹사이트를 만들려면 먼저 회사가 필요합니다.", intro: "모든 프로젝트는 회사에 속합니다. 지금 바로 회사를 만들 수 있습니다.", withoutName: "이름을 지정하지 않으려면", confirm: "“네”라고 답해 주세요.", withName: "이름을 지정하려면", example: "예를 들어 “네, 새벽 베이커리”라고 답해 주세요.", next: "이 채팅에서 회사를 선택하고 웹사이트 만들기를 시작하겠습니다." },
  ar: { legacy: "لإنشاء موقع ويب تحتاج أولًا إلى شركة، فكل مشروع ينتمي إلى شركة. يمكنني إنشاؤها الآن. أجب بـ «نعم» أو اذكر اسمها، مثل «نعم، مخبز الفجر». سأختارها في هذه الدردشة وأبدأ الموقع فورًا.", heading: "تحتاج إلى شركة قبل إنشاء موقع ويب.", intro: "ينتمي كل مشروع إلى شركة. يمكنني إنشاء شركة لك الآن.", withoutName: "بالاسم الافتراضي", confirm: "أجب بـ «نعم».", withName: "باسم تختاره", example: "أجب مثلًا بـ «نعم، مخبز الفجر».", next: "سأختار الشركة في هذه الدردشة وأبدأ إنشاء الموقع." },
  hi: { legacy: "वेबसाइट बनाने के लिए पहले एक कंपनी चाहिए: हर प्रोजेक्ट किसी कंपनी का होता है। मैं इसे अभी बना सकता हूँ। «हाँ» लिखें या नाम बताएं, जैसे «हाँ, सूर्योदय बेकरी»। मैं इसे इस चैट में चुनकर तुरंत वेबसाइट बनाना शुरू करूँगा।", heading: "वेबसाइट बनाने से पहले एक कंपनी चाहिए।", intro: "हर प्रोजेक्ट किसी कंपनी से जुड़ा होता है। मैं अभी कंपनी बना सकता हूँ।", withoutName: "नाम दिए बिना", confirm: "«हाँ» लिखें।", withName: "अपना नाम देने के लिए", example: "उदाहरण के लिए, «हाँ, सूर्योदय बेकरी» लिखें।", next: "मैं इस चैट में कंपनी चुनकर वेबसाइट बनाना शुरू करूँगा।" },
};

type CreditShortfallCopy = { legacy: string; retry: string; heading: string; available: string; required: string };

const creditShortfallCopy: Record<CompanyChatLanguage, CreditShortfallCopy> = {
  en: { legacy: "You have {available} Npati credits available. This request needs at least {required}.", retry: "Try a shorter request or start a new chat.", heading: "This request needs more Npati credits.", available: "Available balance", required: "Minimum to start" },
  uk: { legacy: "Доступний залишок у кредитах Npati становить {available}. Для цього запиту потрібно щонайменше {required}.", retry: "Спробуйте скоротити запит або почніть новий чат.", heading: "Для цього запиту бракує кредитів Npati.", available: "Доступний залишок", required: "Мінімум для запуску" },
  ru: { legacy: "Доступный остаток в кредитах Npati составляет {available}. Для этого запроса нужно не менее {required}.", retry: "Попробуйте сократить запрос или начните новый чат.", heading: "Для этого запроса не хватает кредитов Npati.", available: "Доступный остаток", required: "Минимум для запуска" },
  de: { legacy: "Sie haben {available} Npati-Credits zur Verfügung. Diese Anfrage benötigt mindestens {required}.", retry: "Kürzen Sie die Anfrage oder starten Sie einen neuen Chat.", heading: "Für diese Anfrage sind mehr Npati-Credits erforderlich.", available: "Verfügbares Guthaben", required: "Mindestbedarf für den Start" },
  fr: { legacy: "Vous disposez de {available} crédits Npati. Cette requête en exige au moins {required}.", retry: "Raccourcissez-la ou ouvrez une nouvelle conversation.", heading: "Cette requête nécessite davantage de crédits Npati.", available: "Solde disponible", required: "Minimum requis pour démarrer" },
  es: { legacy: "Tienes {available} créditos Npati disponibles. Esta solicitud requiere al menos {required}.", retry: "Prueba con una solicitud más corta o un chat nuevo.", heading: "Esta solicitud requiere más créditos Npati.", available: "Saldo disponible", required: "Mínimo para iniciar" },
  it: { legacy: "Hai {available} crediti Npati disponibili. Questa richiesta ne richiede almeno {required}.", retry: "Accorciala o avvia una nuova chat.", heading: "Questa richiesta richiede più crediti Npati.", available: "Saldo disponibile", required: "Minimo per iniziare" },
  pl: { legacy: "Dostępne kredyty Npati to {available}. To żądanie wymaga co najmniej {required}.", retry: "Skróć je lub rozpocznij nowy czat.", heading: "To żądanie wymaga więcej kredytów Npati.", available: "Dostępne saldo", required: "Minimum do uruchomienia" },
  pt: { legacy: "Tem {available} créditos Npati disponíveis. Este pedido requer pelo menos {required}.", retry: "Encurte o pedido ou inicie uma nova conversa.", heading: "Este pedido requer mais créditos Npati.", available: "Saldo disponível", required: "Mínimo para iniciar" },
  nl: { legacy: "U hebt {available} Npati-tegoeden beschikbaar. Voor dit verzoek zijn er minstens {required} nodig.", retry: "Probeer een korter verzoek of start een nieuwe chat.", heading: "Voor dit verzoek zijn meer Npati-tegoeden nodig.", available: "Beschikbaar tegoed", required: "Minimum om te starten" },
  tr: { legacy: "Kullanılabilir Npati krediniz {available}. Bu istek en az {required} kredi gerektiriyor.", retry: "Daha kısa bir istek deneyin veya yeni bir sohbet başlatın.", heading: "Bu istek için daha fazla Npati kredisi gerekiyor.", available: "Kullanılabilir bakiye", required: "Başlamak için gereken en az kredi" },
  zh: { legacy: "您有 {available} 个可用 Npati 积分。此请求至少需要 {required} 个。", retry: "请缩短请求或开始新对话。", heading: "此请求需要更多 Npati 积分。", available: "可用余额", required: "启动所需的最低积分" },
  ja: { legacy: "利用可能な Npati クレジットは {available} です。このリクエストには少なくとも {required} 必要です。", retry: "リクエストを短くするか、新しいチャットを開始してください。", heading: "このリクエストには追加の Npati クレジットが必要です。", available: "利用可能な残高", required: "開始に必要な最低クレジット" },
  ko: { legacy: "사용 가능한 Npati 크레딧은 {available}입니다. 이 요청에는 최소 {required}이 필요합니다.", retry: "요청을 줄이거나 새 채팅을 시작하세요.", heading: "이 요청을 시작하려면 Npati 크레딧이 더 필요합니다.", available: "사용 가능한 잔액", required: "시작에 필요한 최소 크레딧" },
  ar: { legacy: "لديك {available} من أرصدة Npati المتاحة. يتطلب هذا الطلب {required} على الأقل.", retry: "اختصر الطلب أو ابدأ محادثة جديدة.", heading: "يتطلب هذا الطلب مزيدًا من أرصدة Npati.", available: "الرصيد المتاح", required: "الحد الأدنى للبدء" },
  hi: { legacy: "आपके पास {available} Npati क्रेडिट उपलब्ध हैं। इस अनुरोध के लिए कम से कम {required} चाहिए।", retry: "अनुरोध छोटा करें या नई चैट शुरू करें।", heading: "इस अनुरोध के लिए और Npati क्रेडिट चाहिए।", available: "उपलब्ध शेष", required: "शुरू करने के लिए न्यूनतम क्रेडिट" },
};

const companyOffersByLanguage = Object.entries(companyOfferCopy) as [CompanyChatLanguage, CompanyOfferCopy][];

export function websiteCompanyOffer(language: CompanyChatLanguage) {
  const copy = companyOfferCopy[language];
  return [
    `**${copy.heading}**`,
    copy.intro,
    `- **${copy.withoutName}** - ${copy.confirm}\n- **${copy.withName}** - ${copy.example}`,
    copy.next,
  ].join("\n\n");
}

export function isWebsiteCompanyOffer(content: string) {
  const text = content.trim();
  return companyOffersByLanguage.some(([language, copy]) =>
    text === websiteCompanyOffer(language) || text.startsWith(copy.legacy.slice(0, 40)));
}

export function creditShortfallNotice(language: CompanyChatLanguage, available: string, required: string) {
  const copy = creditShortfallCopy[language];
  const punctuation = copy.heading.slice(-1);
  return [
    `**${copy.heading}**`,
    `- **${copy.available}** - **${available}**${punctuation}\n- **${copy.required}** - **${required}**${punctuation}`,
    copy.retry,
  ].join("\n\n");
}

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const creditAmount = String.raw`(?:\*\*)?(\p{Nd}+(?:[.,٬، \u00a0\u202f]\p{Nd}+)*)(?:\*\*)?`;
const plainCreditNotices = Object.entries(creditShortfallCopy).map(([lang, copy]) => {
  const pattern = escapeRegex(copy.legacy)
    .replace("\\{available\\}", creditAmount)
    .replace("\\{required\\}", creditAmount);
  return { language: lang as CompanyChatLanguage, pattern: new RegExp("^" + pattern, "u"), retry: copy.retry };
});

/** Upgrade the display of notices saved before they used lists. Keep the original conversation text intact. */
export function formatSavedChatSystemNotice(content: string) {
  const text = content.trim();
  const originalCompany = companyOffersByLanguage.find(([, copy]) => text === copy.legacy);
  if (originalCompany) return websiteCompanyOffer(originalCompany[0]);

  for (const { language, pattern, retry } of plainCreditNotices) {
    const amounts = text.match(pattern);
    if (!amounts) continue;
    const remainder = text.slice(amounts[0].length).trimStart();
    if (!remainder.startsWith(retry)) continue;
    const actions = remainder.slice(retry.length).trimStart()
      .replace(/^\[([^*[\]\n]+)\]\(\/settings\/billing\)/u, "[**$1**](/settings/billing)");
    return [creditShortfallNotice(language, amounts[1]!, amounts[2]!), actions].filter(Boolean).join("\n\n");
  }

  const oldUkrainianCreditReason = /^(Залишку кредитів Npati за вашим тарифом недостатньо для цього запиту\.|Ви використали всі доступні кредити Npati за вашим тарифом\.)/u;
  return oldUkrainianCreditReason.test(text)
    ? text.replace(oldUkrainianCreditReason, "**$1**").replace(
        / (?:\[Перейдіть на вищий тариф\]\(\/settings\/billing\)|Перейдіть на вищий тариф)/u,
        "\n\n[**Перейдіть на вищий тариф**](/settings/billing)",
      )
    : content;
}
