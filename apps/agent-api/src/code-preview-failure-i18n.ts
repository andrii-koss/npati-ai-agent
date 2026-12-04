import { chatNotice, chatNoticeCode, chatNoticeList, type CompanyChatLanguage } from "@npati/shared";

/**
 * The notice added to a finished run's reply when its Preview does not start, in the language of the request. Every
 * chat language is required by the type: a three-language map answered a German or Japanese request in English
 * (V6 step 17). "backend" is a server that did not start; "website" is a site whose Preview did not start.
 */
type PreviewNotice = { title: string; next: string };
const notices: Record<CompanyChatLanguage, Record<"backend" | "website", PreviewNotice>> = {
  en: {
    backend: { title: "The server did not start in Preview", next: "The code and changes are saved; start Preview again or ask the agent to fix the start." },
    website: { title: "The site Preview did not start", next: "The file changes are saved; start Preview again or ask the agent to fix the start." },
  },
  uk: {
    backend: { title: "Сервер не запустився в Preview", next: "Код і зміни збережено; запустіть Preview знову або попросіть агента виправити запуск." },
    website: { title: "Preview сайту не запустився", next: "Зміни у файлах збережено; запустіть Preview знову або попросіть агента виправити запуск." },
  },
  ru: {
    backend: { title: "Сервер не запустился в Preview", next: "Код и изменения сохранены; запустите Preview снова или попросите агента исправить запуск." },
    website: { title: "Preview сайта не запустился", next: "Изменения в файлах сохранены; запустите Preview снова или попросите агента исправить запуск." },
  },
  de: {
    backend: { title: "Der Server ist in der Preview nicht gestartet", next: "Code und Änderungen sind gespeichert; starten Sie die Preview erneut oder bitten Sie den Agenten, den Start zu beheben." },
    website: { title: "Die Preview der Website ist nicht gestartet", next: "Die Dateiänderungen sind gespeichert; starten Sie die Preview erneut oder bitten Sie den Agenten, den Start zu beheben." },
  },
  fr: {
    backend: { title: "Le serveur n'a pas démarré dans la Preview", next: "Le code et les modifications sont enregistrés ; relancez la Preview ou demandez à l'agent de corriger le démarrage." },
    website: { title: "La Preview du site n'a pas démarré", next: "Les modifications des fichiers sont enregistrées ; relancez la Preview ou demandez à l'agent de corriger le démarrage." },
  },
  es: {
    backend: { title: "El servidor no se inició en la Preview", next: "El código y los cambios están guardados; vuelve a iniciar la Preview o pide al agente que corrija el arranque." },
    website: { title: "La Preview del sitio no se inició", next: "Los cambios en los archivos están guardados; vuelve a iniciar la Preview o pide al agente que corrija el arranque." },
  },
  it: {
    backend: { title: "Il server non si è avviato nella Preview", next: "Il codice e le modifiche sono salvati; riavvia la Preview o chiedi all'agente di correggere l'avvio." },
    website: { title: "La Preview del sito non si è avviata", next: "Le modifiche ai file sono salvate; riavvia la Preview o chiedi all'agente di correggere l'avvio." },
  },
  pl: {
    backend: { title: "Serwer nie uruchomił się w Preview", next: "Kod i zmiany są zapisane; uruchom Preview ponownie albo poproś agenta o naprawienie startu." },
    website: { title: "Preview strony się nie uruchomił", next: "Zmiany w plikach są zapisane; uruchom Preview ponownie albo poproś agenta o naprawienie startu." },
  },
  pt: {
    backend: { title: "O servidor não iniciou na Preview", next: "O código e as alterações foram guardados; inicie a Preview novamente ou peça ao agente para corrigir o arranque." },
    website: { title: "A Preview do site não iniciou", next: "As alterações nos ficheiros foram guardadas; inicie a Preview novamente ou peça ao agente para corrigir o arranque." },
  },
  nl: {
    backend: { title: "De server is niet gestart in de Preview", next: "De code en wijzigingen zijn opgeslagen; start de Preview opnieuw of vraag de agent de start te herstellen." },
    website: { title: "De Preview van de site is niet gestart", next: "De bestandswijzigingen zijn opgeslagen; start de Preview opnieuw of vraag de agent de start te herstellen." },
  },
  tr: {
    backend: { title: "Sunucu Preview'da başlamadı", next: "Kod ve değişiklikler kaydedildi; Preview'ı yeniden başlatın veya ajandan başlatmayı düzeltmesini isteyin." },
    website: { title: "Sitenin Preview'ı başlamadı", next: "Dosya değişiklikleri kaydedildi; Preview'ı yeniden başlatın veya ajandan başlatmayı düzeltmesini isteyin." },
  },
  zh: {
    backend: { title: "服务器未能在 Preview 中启动", next: "代码和更改已保存；请重新启动 Preview，或让代理修复启动问题。" },
    website: { title: "网站的 Preview 未能启动", next: "文件更改已保存；请重新启动 Preview，或让代理修复启动问题。" },
  },
  ja: {
    backend: { title: "サーバーが Preview で起動しませんでした", next: "コードと変更は保存されています。Preview を再起動するか、エージェントに起動の修正を依頼してください。" },
    website: { title: "サイトの Preview が起動しませんでした", next: "ファイルの変更は保存されています。Preview を再起動するか、エージェントに起動の修正を依頼してください。" },
  },
  ko: {
    backend: { title: "서버가 Preview에서 시작되지 않았습니다", next: "코드와 변경 사항은 저장되었습니다. Preview를 다시 시작하거나 에이전트에게 시작 문제를 고쳐 달라고 요청하세요." },
    website: { title: "사이트 Preview가 시작되지 않았습니다", next: "파일 변경 사항은 저장되었습니다. Preview를 다시 시작하거나 에이전트에게 시작 문제를 고쳐 달라고 요청하세요." },
  },
  ar: {
    backend: { title: "لم يبدأ الخادم في Preview", next: "تم حفظ الكود والتغييرات؛ أعد تشغيل Preview أو اطلب من الوكيل إصلاح التشغيل." },
    website: { title: "لم تبدأ Preview الموقع", next: "تم حفظ تغييرات الملفات؛ أعد تشغيل Preview أو اطلب من الوكيل إصلاح التشغيل." },
  },
  hi: {
    backend: { title: "सर्वर Preview में शुरू नहीं हुआ", next: "कोड और बदलाव सहेज लिए गए हैं; Preview फिर से शुरू करें या एजेंट से शुरुआत ठीक करने को कहें।" },
    website: { title: "साइट का Preview शुरू नहीं हुआ", next: "फ़ाइलों के बदलाव सहेज लिए गए हैं; Preview फिर से शुरू करें या एजेंट से शुरुआत ठीक करने को कहें।" },
  },
};

export function previewFailedNotice(kind: "backend" | "website", language: string | undefined, reason: string): string {
  const copy = (notices[language as CompanyChatLanguage] ?? notices.en)[kind];
  return chatNotice(copy.title, chatNoticeList(reason.trim() ? [chatNoticeCode(reason)] : []), copy.next);
}
