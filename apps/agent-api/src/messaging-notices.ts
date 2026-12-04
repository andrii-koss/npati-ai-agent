import type { CompanyChatLanguage } from "@npati/shared";
import { noticeLanguage, publicChatError } from "./chat-public-errors";
import { OutboundExfiltrationError } from "./outbound-exfiltration-guard";

/**
 * What a messaging bot (Telegram, WhatsApp, Slack, Discord, email) says about its own work, in the language the person
 * writes in: the 16 interface languages of the Agent.
 */
export interface MessagingNotices {
  working: string;
  developmentStarted: string;
  changesStarted: string;
  projectCreated: (name: string, link: string) => string;
  projectUpdated: (name: string, link: string) => string;
  projectFailed: (name: string, link: string) => string;
  answerInApp: (link: string) => string;
}

const COPY: Record<CompanyChatLanguage, MessagingNotices> = {
  en: {
    working: "Working on your request…",
    developmentStarted: "Development has started: the agent is building your project. It takes about 2-5 minutes, and I will send the result here as soon as it is ready.",
    changesStarted: "I am making the changes to your project now. It takes about 1-3 minutes, and I will send the result here as soon as it is ready.",
    projectCreated: (name, link) => `Done! The project “${name}” is ready.\nOpen it: ${link}`,
    projectUpdated: (name, link) => `Done! The changes to “${name}” are ready.\nOpen it: ${link}`,
    projectFailed: (name, link) => `The work on “${name}” could not be finished. Details and the next step are in the app: ${link}`,
    answerInApp: (link) => `The answer contains code or internal project data, so it is not sent to a messenger. Read it in the app: ${link}`,
  },
  uk: {
    working: "Працюю над вашим запитом…",
    developmentStarted: "Розробку запущено: агент уже створює ваш проєкт. Це займе приблизно 2-5 хвилин. Щойно все буде готово, я надішлю результат сюди.",
    changesStarted: "Вношу зміни у ваш проєкт. Це займе приблизно 1-3 хвилини. Щойно все буде готово, я надішлю результат сюди.",
    projectCreated: (name, link) => `Готово! Проєкт «${name}» створено.\nВідкрити: ${link}`,
    projectUpdated: (name, link) => `Готово! Зміни в проєкті «${name}» внесено.\nВідкрити: ${link}`,
    projectFailed: (name, link) => `Не вдалося завершити роботу над «${name}». Подробиці й наступний крок, у застосунку: ${link}`,
    answerInApp: (link) => `Відповідь містить код або службові дані проєкту, тому в месенджер її не надіслано. Прочитайте її в застосунку: ${link}`,
  },
  ru: {
    working: "Работаю над вашим запросом…",
    developmentStarted: "Разработка запущена: агент уже создаёт ваш проект. Это займёт примерно 2-5 минут. Как только всё будет готово, я пришлю результат сюда.",
    changesStarted: "Вношу изменения в ваш проект. Это займёт примерно 1-3 минуты. Как только всё будет готово, я пришлю результат сюда.",
    projectCreated: (name, link) => `Готово! Проект «${name}» создан.\nОткрыть: ${link}`,
    projectUpdated: (name, link) => `Готово! Изменения в проекте «${name}» внесены.\nОткрыть: ${link}`,
    projectFailed: (name, link) => `Не удалось завершить работу над «${name}». Подробности и следующий шаг, в приложении: ${link}`,
    answerInApp: (link) => `Ответ содержит код или служебные данные проекта, поэтому он не отправлен в мессенджер. Прочитайте его в приложении: ${link}`,
  },
  de: {
    working: "Ich arbeite an Ihrer Anfrage…",
    developmentStarted: "Die Entwicklung läuft: Der Agent erstellt Ihr Projekt. Das dauert etwa 2-5 Minuten. Sobald alles fertig ist, schicke ich das Ergebnis hierher.",
    changesStarted: "Ich setze die Änderungen an Ihrem Projekt jetzt um. Das dauert etwa 1-3 Minuten. Sobald alles fertig ist, schicke ich das Ergebnis hierher.",
    projectCreated: (name, link) => `Fertig! Das Projekt „${name}“ ist erstellt.\nÖffnen: ${link}`,
    projectUpdated: (name, link) => `Fertig! Die Änderungen an „${name}“ sind umgesetzt.\nÖffnen: ${link}`,
    projectFailed: (name, link) => `Die Arbeit an „${name}“ konnte nicht abgeschlossen werden. Details und nächster Schritt in der App: ${link}`,
    answerInApp: (link) => `Die Antwort enthält Code oder interne Projektdaten und wird daher nicht in den Messenger gesendet. Lesen Sie sie in der App: ${link}`,
  },
  fr: {
    working: "Je travaille sur votre demande…",
    developmentStarted: "Le développement a commencé : l’agent crée votre projet. Cela prend environ 2 à 5 minutes, et je vous enverrai le résultat ici dès qu’il sera prêt.",
    changesStarted: "J’applique maintenant les modifications à votre projet. Cela prend environ 1 à 3 minutes, et je vous enverrai le résultat ici dès qu’il sera prêt.",
    projectCreated: (name, link) => `C’est prêt ! Le projet « ${name} » est créé.\nOuvrir : ${link}`,
    projectUpdated: (name, link) => `C’est prêt ! Les modifications de « ${name} » sont faites.\nOuvrir : ${link}`,
    projectFailed: (name, link) => `Le travail sur « ${name} » n’a pas pu être terminé. Détails et étape suivante dans l’application : ${link}`,
    answerInApp: (link) => `La réponse contient du code ou des données internes du projet, elle n’est donc pas envoyée dans la messagerie. Lisez-la dans l’application : ${link}`,
  },
  es: {
    working: "Estoy trabajando en tu solicitud…",
    developmentStarted: "El desarrollo ha comenzado: el agente está creando tu proyecto. Tardará unos 2-5 minutos y te enviaré el resultado aquí en cuanto esté listo.",
    changesStarted: "Estoy aplicando los cambios a tu proyecto. Tardará unos 1-3 minutos y te enviaré el resultado aquí en cuanto esté listo.",
    projectCreated: (name, link) => `¡Listo! El proyecto «${name}» está creado.\nÁbrelo: ${link}`,
    projectUpdated: (name, link) => `¡Listo! Los cambios en «${name}» están hechos.\nÁbrelo: ${link}`,
    projectFailed: (name, link) => `No se pudo terminar el trabajo en «${name}». Detalles y siguiente paso en la aplicación: ${link}`,
    answerInApp: (link) => `La respuesta contiene código o datos internos del proyecto, por eso no se envía al mensajero. Léela en la aplicación: ${link}`,
  },
  it: {
    working: "Sto lavorando alla tua richiesta…",
    developmentStarted: "Lo sviluppo è iniziato: l’agente sta creando il tuo progetto. Ci vorranno circa 2-5 minuti e ti invierò qui il risultato appena è pronto.",
    changesStarted: "Sto applicando le modifiche al tuo progetto. Ci vorranno circa 1-3 minuti e ti invierò qui il risultato appena è pronto.",
    projectCreated: (name, link) => `Fatto! Il progetto «${name}» è pronto.\nAprilo: ${link}`,
    projectUpdated: (name, link) => `Fatto! Le modifiche a «${name}» sono pronte.\nAprilo: ${link}`,
    projectFailed: (name, link) => `Non è stato possibile completare il lavoro su «${name}». Dettagli e passo successivo nell’app: ${link}`,
    answerInApp: (link) => `La risposta contiene codice o dati interni del progetto, quindi non viene inviata nel messenger. Leggila nell’app: ${link}`,
  },
  pl: {
    working: "Pracuję nad Twoją prośbą…",
    developmentStarted: "Rozpoczęto tworzenie: agent buduje Twój projekt. Potrwa to około 2-5 minut. Gdy wszystko będzie gotowe, wyślę wynik tutaj.",
    changesStarted: "Wprowadzam zmiany w Twoim projekcie. Potrwa to około 1-3 minut. Gdy wszystko będzie gotowe, wyślę wynik tutaj.",
    projectCreated: (name, link) => `Gotowe! Projekt „${name}” został utworzony.\nOtwórz: ${link}`,
    projectUpdated: (name, link) => `Gotowe! Zmiany w projekcie „${name}” są wprowadzone.\nOtwórz: ${link}`,
    projectFailed: (name, link) => `Nie udało się dokończyć pracy nad „${name}”. Szczegóły i kolejny krok w aplikacji: ${link}`,
    answerInApp: (link) => `Odpowiedź zawiera kod lub wewnętrzne dane projektu, dlatego nie została wysłana do komunikatora. Przeczytaj ją w aplikacji: ${link}`,
  },
  pt: {
    working: "Estou trabalhando no seu pedido…",
    developmentStarted: "O desenvolvimento começou: o agente está criando o seu projeto. Leva cerca de 2-5 minutos e enviarei o resultado aqui assim que estiver pronto.",
    changesStarted: "Estou aplicando as alterações no seu projeto. Leva cerca de 1-3 minutos e enviarei o resultado aqui assim que estiver pronto.",
    projectCreated: (name, link) => `Pronto! O projeto “${name}” foi criado.\nAbrir: ${link}`,
    projectUpdated: (name, link) => `Pronto! As alterações em “${name}” foram feitas.\nAbrir: ${link}`,
    projectFailed: (name, link) => `Não foi possível concluir o trabalho em “${name}”. Detalhes e próximo passo no aplicativo: ${link}`,
    answerInApp: (link) => `A resposta contém código ou dados internos do projeto, por isso não foi enviada ao mensageiro. Leia no aplicativo: ${link}`,
  },
  nl: {
    working: "Ik werk aan je verzoek…",
    developmentStarted: "De ontwikkeling is gestart: de agent bouwt je project. Dit duurt ongeveer 2-5 minuten en ik stuur het resultaat hierheen zodra het klaar is.",
    changesStarted: "Ik voer nu de wijzigingen in je project door. Dit duurt ongeveer 1-3 minuten en ik stuur het resultaat hierheen zodra het klaar is.",
    projectCreated: (name, link) => `Klaar! Het project “${name}” is aangemaakt.\nOpenen: ${link}`,
    projectUpdated: (name, link) => `Klaar! De wijzigingen in “${name}” zijn doorgevoerd.\nOpenen: ${link}`,
    projectFailed: (name, link) => `Het werk aan “${name}” kon niet worden afgerond. Details en de volgende stap in de app: ${link}`,
    answerInApp: (link) => `Het antwoord bevat code of interne projectgegevens en wordt daarom niet naar de messenger gestuurd. Lees het in de app: ${link}`,
  },
  tr: {
    working: "İsteğiniz üzerinde çalışıyorum…",
    developmentStarted: "Geliştirme başladı: ajan projenizi oluşturuyor. Bu yaklaşık 2-5 dakika sürer; her şey hazır olduğunda sonucu buraya göndereceğim.",
    changesStarted: "Projenizdeki değişiklikleri şimdi yapıyorum. Bu yaklaşık 1-3 dakika sürer; hazır olduğunda sonucu buraya göndereceğim.",
    projectCreated: (name, link) => `Hazır! “${name}” projesi oluşturuldu.\nAç: ${link}`,
    projectUpdated: (name, link) => `Hazır! “${name}” projesindeki değişiklikler yapıldı.\nAç: ${link}`,
    projectFailed: (name, link) => `“${name}” üzerindeki çalışma tamamlanamadı. Ayrıntılar ve sonraki adım uygulamada: ${link}`,
    answerInApp: (link) => `Yanıt kod veya proje içi veriler içerdiği için mesajlaşma uygulamasına gönderilmedi. Uygulamada okuyun: ${link}`,
  },
  zh: {
    working: "正在处理您的请求…",
    developmentStarted: "开发已开始：代理正在创建您的项目。大约需要 2-5 分钟，完成后我会把结果发到这里。",
    changesStarted: "正在修改您的项目。大约需要 1-3 分钟，完成后我会把结果发到这里。",
    projectCreated: (name, link) => `完成！项目“${name}”已创建。\n打开：${link}`,
    projectUpdated: (name, link) => `完成！“${name}”的修改已完成。\n打开：${link}`,
    projectFailed: (name, link) => `“${name}”的工作未能完成。详情和下一步请在应用中查看：${link}`,
    answerInApp: (link) => `回复中包含代码或项目内部数据，因此未发送到消息应用。请在应用中查看：${link}`,
  },
  ja: {
    working: "リクエストを処理しています…",
    developmentStarted: "開発を開始しました。エージェントがプロジェクトを作成しています。2～5分ほどかかります。完了したらここに結果をお送りします。",
    changesStarted: "プロジェクトの変更を行っています。1～3分ほどかかります。完了したらここに結果をお送りします。",
    projectCreated: (name, link) => `完了しました！プロジェクト「${name}」を作成しました。\n開く：${link}`,
    projectUpdated: (name, link) => `完了しました！「${name}」の変更が完了しました。\n開く：${link}`,
    projectFailed: (name, link) => `「${name}」の作業を完了できませんでした。詳細と次の手順はアプリで確認できます：${link}`,
    answerInApp: (link) => `回答にコードやプロジェクトの内部データが含まれるため、メッセンジャーには送信していません。アプリでご確認ください：${link}`,
  },
  ko: {
    working: "요청을 처리하고 있습니다…",
    developmentStarted: "개발을 시작했습니다. 에이전트가 프로젝트를 만들고 있습니다. 약 2~5분 걸리며, 준비되면 결과를 여기로 보내 드리겠습니다.",
    changesStarted: "프로젝트를 수정하고 있습니다. 약 1~3분 걸리며, 준비되면 결과를 여기로 보내 드리겠습니다.",
    projectCreated: (name, link) => `완료되었습니다! 프로젝트 “${name}”을(를) 만들었습니다.\n열기: ${link}`,
    projectUpdated: (name, link) => `완료되었습니다! “${name}”의 변경 사항이 적용되었습니다.\n열기: ${link}`,
    projectFailed: (name, link) => `“${name}” 작업을 완료하지 못했습니다. 자세한 내용과 다음 단계는 앱에서 확인하세요: ${link}`,
    answerInApp: (link) => `답변에 코드나 프로젝트 내부 데이터가 포함되어 메신저로 보내지 않았습니다. 앱에서 확인하세요: ${link}`,
  },
  ar: {
    working: "أعمل على طلبك…",
    developmentStarted: "بدأ التطوير: يقوم الوكيل بإنشاء مشروعك. يستغرق ذلك حوالي 2-5 دقائق، وسأرسل النتيجة هنا فور جاهزيتها.",
    changesStarted: "أُجري الآن التغييرات على مشروعك. يستغرق ذلك حوالي 1-3 دقائق، وسأرسل النتيجة هنا فور جاهزيتها.",
    projectCreated: (name, link) => `تم! تم إنشاء المشروع «${name}».\nافتحه: ${link}`,
    projectUpdated: (name, link) => `تم! تم تنفيذ التغييرات على «${name}».\nافتحه: ${link}`,
    projectFailed: (name, link) => `تعذّر إكمال العمل على «${name}». التفاصيل والخطوة التالية في التطبيق: ${link}`,
    answerInApp: (link) => `يحتوي الرد على تعليمات برمجية أو بيانات داخلية للمشروع، لذلك لم يُرسل إلى تطبيق المراسلة. اقرأه في التطبيق: ${link}`,
  },
  hi: {
    working: "आपके अनुरोध पर काम कर रहा हूँ…",
    developmentStarted: "डेवलपमेंट शुरू हो गया है: एजेंट आपका प्रोजेक्ट बना रहा है। इसमें लगभग 2-5 मिनट लगेंगे, और तैयार होते ही मैं परिणाम यहाँ भेज दूँगा।",
    changesStarted: "मैं अभी आपके प्रोजेक्ट में बदलाव कर रहा हूँ। इसमें लगभग 1-3 मिनट लगेंगे, और तैयार होते ही मैं परिणाम यहाँ भेज दूँगा।",
    projectCreated: (name, link) => `हो गया! प्रोजेक्ट “${name}” बन गया है।\nखोलें: ${link}`,
    projectUpdated: (name, link) => `हो गया! “${name}” में बदलाव कर दिए गए हैं।\nखोलें: ${link}`,
    projectFailed: (name, link) => `“${name}” पर काम पूरा नहीं हो सका। विवरण और अगला कदम ऐप में देखें: ${link}`,
    answerInApp: (link) => `उत्तर में कोड या प्रोजेक्ट का आंतरिक डेटा है, इसलिए इसे मैसेंजर में नहीं भेजा गया। इसे ऐप में पढ़ें: ${link}`,
  },
};

/** Notices in the language of the person's message (short Latin messages fall back to English, as chat notices do). */
export function messagingNotices(message: string): MessagingNotices {
  return COPY[noticeLanguage(message) as CompanyChatLanguage] ?? COPY.en;
}

const FAILED_RUN = new Set(["failed", "error", "cancelled", "canceled", "timed_out", "blocked"]);

/** Whether the project work of a chat result ended without success. */
export function projectRunFailed(result: Record<string, unknown>): boolean {
  const card = (result.projectCard ?? {}) as { status?: unknown };
  const run = (result.run ?? {}) as { status?: unknown; run?: { status?: unknown } };
  return FAILED_RUN.has(String(run.status ?? run.run?.status ?? card.status ?? "").toLowerCase());
}

/**
 * The message for a turn that created or changed a project. The chat's full report lists files and code, which the
 * messaging exfiltration guard rightly refuses, so a messenger gets the outcome and a link instead.
 */
export function projectOutcomeMessage(result: Record<string, unknown>, link: string, message: string, announced?: "create" | "change" | null): string {
  const notices = messagingNotices(message);
  const card = (result.projectCard ?? {}) as { name?: unknown; status?: unknown };
  const name = typeof card.name === "string" && card.name.trim() ? card.name.trim() : "Npati";
  if (projectRunFailed(result)) return notices.projectFailed(name, link);
  if (announced) return announced === "create" ? notices.projectCreated(name, link) : notices.projectUpdated(name, link);
  const created = result.intent === "CREATE_WEBSITE" || result.intent === "CREATE_PROJECT" || result.routed === "code_project_batch"
    || (result.projectAction as { action?: unknown } | undefined)?.action === "create";
  return created ? notices.projectCreated(name, link) : notices.projectUpdated(name, link);
}

/**
 * What a messenger shows when a turn fails. An answer the exfiltration guard kept out of the messenger (code,
 * secrets, internal data) is pointed to in the app; every other failure gets the chat's own localized notice.
 */
export function messagingFailureText(error: unknown, message: string, appOrigin: string | undefined, conversationId: string | null | undefined): string {
  if (error instanceof OutboundExfiltrationError && appOrigin && conversationId) {
    return messagingNotices(message).answerInApp(`${appOrigin.replace(/\/+$/, "")}/c/${encodeURIComponent(conversationId)}`);
  }
  return publicChatError(error, undefined, message);
}

const CREATE_INTENTS = new Set(["CREATE_WEBSITE", "CREATE_PROJECT"]);

/**
 * Whether a chat stream event means project work has started, and which kind. The web chat sends a "code_runner"
 * progress event when a coding run starts (with its intent) and "chat_development" when it builds several projects.
 */
export function developmentStartFromEvent(event: string, data: unknown): "create" | "change" | null {
  const payload = (data ?? {}) as { routed?: unknown; intent?: unknown };
  if (event === "progress" && payload.routed === "chat_development") return "create";
  if (event === "progress" && payload.routed === "code_runner") return CREATE_INTENTS.has(String(payload.intent)) ? "create" : "change";
  if (event === "code_session") return "change";
  return null;
}
