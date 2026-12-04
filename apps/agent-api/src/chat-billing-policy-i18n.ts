import type { CompanyChatLanguage } from "@npati/shared";

interface BillingPolicyCopy {
  PLAN_DAILY_LIMIT: [title: string, next: string];
  PLAN_RATE_LIMITED: [title: string, next: string];
  CODE_RUN_PLAN_LIMIT: [title: string, next: string];
  CONTEXT_TOO_LONG_FOR_PLAN: [title: string, next: string];
  MODEL_NOT_IN_PLAN: [title: string, next: string];
  BILLING_UNAVAILABLE: [title: string, next: string];
}

export const billingPolicyCopy: Record<CompanyChatLanguage, BillingPolicyCopy> = {
  en: {
    PLAN_DAILY_LIMIT: ["You’ve reached your daily AI request limit.", "Wait for the daily reset or connect your own AI model."],
    PLAN_RATE_LIMITED: ["You’ve reached your per-minute AI request limit.", "Try again in a minute."],
    CODE_RUN_PLAN_LIMIT: ["You’ve used all your Npati Code runs for this month.", "Wait for the monthly reset or upgrade your plan."],
    CONTEXT_TOO_LONG_FOR_PLAN: ["This request exceeds your plan’s context limit.", "Shorten the request or start a new chat."],
    MODEL_NOT_IN_PLAN: ["This AI model is unavailable on your plan.", "Choose an included model or connect your own."],
    BILLING_UNAVAILABLE: ["Npati could not check your limits.", "Try again shortly or connect your own AI model."],
  },
  uk: {
    PLAN_DAILY_LIMIT: ["Денний ліміт AI-запитів вичерпано.", "Дочекайтеся поновлення ліміту або підключіть власну AI-модель."],
    PLAN_RATE_LIMITED: ["Досягнуто хвилинного ліміту AI-запитів.", "Спробуйте ще раз за хвилину."],
    CODE_RUN_PLAN_LIMIT: ["Місячний ліміт запусків Npati Code вичерпано.", "Дочекайтеся поновлення ліміту або змініть тариф."],
    CONTEXT_TOO_LONG_FOR_PLAN: ["Запит перевищує ліміт контексту вашого тарифу.", "Скоротіть запит або почніть новий чат."],
    MODEL_NOT_IN_PLAN: ["Ця AI-модель недоступна за вашим тарифом.", "Виберіть доступну модель або підключіть власну."],
    BILLING_UNAVAILABLE: ["Не вдалося перевірити ліміти Npati.", "Спробуйте трохи пізніше або підключіть власну AI-модель."],
  },
  ru: {
    PLAN_DAILY_LIMIT: ["Дневной лимит AI-запросов исчерпан.", "Дождитесь обновления лимита или подключите свою AI-модель."],
    PLAN_RATE_LIMITED: ["Достигнут минутный лимит AI-запросов.", "Попробуйте ещё раз через минуту."],
    CODE_RUN_PLAN_LIMIT: ["Месячный лимит запусков Npati Code исчерпан.", "Дождитесь обновления лимита или смените тариф."],
    CONTEXT_TOO_LONG_FOR_PLAN: ["Запрос превышает лимит контекста вашего тарифа.", "Сократите запрос или начните новый чат."],
    MODEL_NOT_IN_PLAN: ["Эта AI-модель недоступна в вашем тарифе.", "Выберите доступную модель или подключите свою."],
    BILLING_UNAVAILABLE: ["Не удалось проверить лимиты Npati.", "Попробуйте позже или подключите свою AI-модель."],
  },
  de: {
    PLAN_DAILY_LIMIT: ["Ihr Tageslimit für KI-Anfragen ist erreicht.", "Warten Sie auf die Zurücksetzung oder verbinden Sie ein eigenes KI-Modell."],
    PLAN_RATE_LIMITED: ["Ihr Minutenlimit für KI-Anfragen ist erreicht.", "Versuchen Sie es in einer Minute erneut."],
    CODE_RUN_PLAN_LIMIT: ["Ihr Monatslimit für Npati-Code-Läufe ist erreicht.", "Warten Sie auf die Zurücksetzung oder wechseln Sie den Tarif."],
    CONTEXT_TOO_LONG_FOR_PLAN: ["Die Anfrage überschreitet das Kontextlimit Ihres Tarifs.", "Kürzen Sie die Anfrage oder beginnen Sie einen neuen Chat."],
    MODEL_NOT_IN_PLAN: ["Dieses KI-Modell ist in Ihrem Tarif nicht verfügbar.", "Wählen Sie ein enthaltenes Modell oder verbinden Sie ein eigenes."],
    BILLING_UNAVAILABLE: ["Npati konnte Ihre Limits nicht prüfen.", "Versuchen Sie es später erneut oder verbinden Sie ein eigenes KI-Modell."],
  },
  fr: {
    PLAN_DAILY_LIMIT: ["Vous avez atteint votre limite quotidienne de requêtes IA.", "Attendez la réinitialisation ou connectez votre propre modèle d’IA."],
    PLAN_RATE_LIMITED: ["Vous avez atteint votre limite de requêtes IA par minute.", "Réessayez dans une minute."],
    CODE_RUN_PLAN_LIMIT: ["Votre quota mensuel d’exécutions Npati Code est épuisé.", "Attendez la réinitialisation ou changez de forfait."],
    CONTEXT_TOO_LONG_FOR_PLAN: ["Cette demande dépasse la limite de contexte de votre forfait.", "Raccourcissez la demande ou ouvrez une nouvelle conversation."],
    MODEL_NOT_IN_PLAN: ["Ce modèle d’IA est indisponible dans votre forfait.", "Choisissez un modèle inclus ou connectez le vôtre."],
    BILLING_UNAVAILABLE: ["Npati n’a pas pu vérifier vos limites.", "Réessayez dans un instant ou connectez votre propre modèle d’IA."],
  },
  es: {
    PLAN_DAILY_LIMIT: ["Has alcanzado el límite diario de solicitudes de IA.", "Espera al restablecimiento o conecta tu propio modelo de IA."],
    PLAN_RATE_LIMITED: ["Has alcanzado el límite de solicitudes de IA por minuto.", "Inténtalo de nuevo en un minuto."],
    CODE_RUN_PLAN_LIMIT: ["Has agotado las ejecuciones mensuales de Npati Code.", "Espera al restablecimiento o cambia de plan."],
    CONTEXT_TOO_LONG_FOR_PLAN: ["La solicitud supera el límite de contexto de tu plan.", "Acorta la solicitud o inicia un nuevo chat."],
    MODEL_NOT_IN_PLAN: ["Este modelo de IA no está disponible en tu plan.", "Elige un modelo incluido o conecta el tuyo."],
    BILLING_UNAVAILABLE: ["Npati no pudo comprobar tus límites.", "Inténtalo más tarde o conecta tu propio modelo de IA."],
  },
  it: {
    PLAN_DAILY_LIMIT: ["Hai raggiunto il limite giornaliero di richieste IA.", "Attendi il ripristino o collega il tuo modello di IA."],
    PLAN_RATE_LIMITED: ["Hai raggiunto il limite di richieste IA al minuto.", "Riprova tra un minuto."],
    CODE_RUN_PLAN_LIMIT: ["Hai esaurito le esecuzioni mensili di Npati Code.", "Attendi il ripristino o cambia piano."],
    CONTEXT_TOO_LONG_FOR_PLAN: ["La richiesta supera il limite di contesto del tuo piano.", "Accorcia la richiesta o avvia una nuova chat."],
    MODEL_NOT_IN_PLAN: ["Questo modello di IA non è disponibile nel tuo piano.", "Scegli un modello incluso o collega il tuo."],
    BILLING_UNAVAILABLE: ["Npati non ha potuto verificare i tuoi limiti.", "Riprova tra poco o collega il tuo modello di IA."],
  },
  pl: {
    PLAN_DAILY_LIMIT: ["Osiągnięto dzienny limit zapytań do AI.", "Poczekaj na odnowienie limitu lub podłącz własny model AI."],
    PLAN_RATE_LIMITED: ["Osiągnięto limit zapytań do AI na minutę.", "Spróbuj ponownie za minutę."],
    CODE_RUN_PLAN_LIMIT: ["Wyczerpano miesięczny limit uruchomień Npati Code.", "Poczekaj na odnowienie limitu lub zmień plan."],
    CONTEXT_TOO_LONG_FOR_PLAN: ["Zapytanie przekracza limit kontekstu Twojego planu.", "Skróć zapytanie lub rozpocznij nową rozmowę."],
    MODEL_NOT_IN_PLAN: ["Ten model AI jest niedostępny w Twoim planie.", "Wybierz dostępny model lub podłącz własny."],
    BILLING_UNAVAILABLE: ["Npati nie udało się sprawdzić Twoich limitów.", "Spróbuj ponownie za chwilę lub podłącz własny model AI."],
  },
  pt: {
    PLAN_DAILY_LIMIT: ["Atingiu o limite diário de pedidos à IA.", "Aguarde a reposição do limite ou ligue o seu próprio modelo de IA."],
    PLAN_RATE_LIMITED: ["Atingiu o limite de pedidos à IA por minuto.", "Tente novamente dentro de um minuto."],
    CODE_RUN_PLAN_LIMIT: ["Esgotou as execuções mensais do Npati Code.", "Aguarde a reposição do limite ou mude de plano."],
    CONTEXT_TOO_LONG_FOR_PLAN: ["O pedido excede o limite de contexto do seu plano.", "Encurte o pedido ou inicie uma nova conversa."],
    MODEL_NOT_IN_PLAN: ["Este modelo de IA não está disponível no seu plano.", "Escolha um modelo incluído ou ligue o seu."],
    BILLING_UNAVAILABLE: ["O Npati não conseguiu verificar os seus limites.", "Tente novamente daqui a pouco ou ligue o seu próprio modelo de IA."],
  },
  nl: {
    PLAN_DAILY_LIMIT: ["Je hebt je daglimiet voor AI-verzoeken bereikt.", "Wacht tot de limiet wordt vernieuwd of koppel je eigen AI-model."],
    PLAN_RATE_LIMITED: ["Je hebt je minuutlimiet voor AI-verzoeken bereikt.", "Probeer het over een minuut opnieuw."],
    CODE_RUN_PLAN_LIMIT: ["Je maandelijkse Npati Code-uitvoeringen zijn opgebruikt.", "Wacht tot de limiet wordt vernieuwd of wijzig je abonnement."],
    CONTEXT_TOO_LONG_FOR_PLAN: ["Dit verzoek overschrijdt de contextlimiet van je abonnement.", "Maak je verzoek korter of begin een nieuw gesprek."],
    MODEL_NOT_IN_PLAN: ["Dit AI-model is niet beschikbaar in je abonnement.", "Kies een inbegrepen model of koppel je eigen model."],
    BILLING_UNAVAILABLE: ["Npati kon je limieten niet controleren.", "Probeer het straks opnieuw of koppel je eigen AI-model."],
  },
  tr: {
    PLAN_DAILY_LIMIT: ["Günlük yapay zekâ istek sınırına ulaştınız.", "Sınırın yenilenmesini bekleyin veya kendi yapay zekâ modelinizi bağlayın."],
    PLAN_RATE_LIMITED: ["Dakikalık yapay zekâ istek sınırına ulaştınız.", "Bir dakika sonra yeniden deneyin."],
    CODE_RUN_PLAN_LIMIT: ["Aylık Npati Code çalıştırma hakkınızı kullandınız.", "Sınırın yenilenmesini bekleyin veya planınızı değiştirin."],
    CONTEXT_TOO_LONG_FOR_PLAN: ["İstek, planınızın bağlam sınırını aşıyor.", "İsteği kısaltın veya yeni bir sohbet başlatın."],
    MODEL_NOT_IN_PLAN: ["Bu yapay zekâ modeli planınızda kullanılamıyor.", "Planınızdaki bir modeli seçin veya kendi modelinizi bağlayın."],
    BILLING_UNAVAILABLE: ["Npati sınırlarınızı kontrol edemedi.", "Biraz sonra yeniden deneyin veya kendi yapay zekâ modelinizi bağlayın."],
  },
  zh: {
    PLAN_DAILY_LIMIT: ["已达到每日 AI 请求上限。", "请等待额度重置，或连接自己的 AI 模型。"],
    PLAN_RATE_LIMITED: ["已达到每分钟 AI 请求上限。", "请一分钟后重试。"],
    CODE_RUN_PLAN_LIMIT: ["本月的 Npati Code 运行次数已用完。", "请等待额度重置，或升级套餐。"],
    CONTEXT_TOO_LONG_FOR_PLAN: ["此请求超出了套餐的上下文限制。", "请缩短请求，或开启新对话。"],
    MODEL_NOT_IN_PLAN: ["当前套餐不支持此 AI 模型。", "请选择套餐所含模型，或连接自己的模型。"],
    BILLING_UNAVAILABLE: ["Npati 未能核查您的限额。", "请稍后重试，或连接自己的 AI 模型。"],
  },
  ja: {
    PLAN_DAILY_LIMIT: ["AI リクエストの1日あたりの上限に達しました。", "上限のリセットを待つか、ご自身の AI モデルを接続してください。"],
    PLAN_RATE_LIMITED: ["AI リクエストの1分あたりの上限に達しました。", "1分後に再試行してください。"],
    CODE_RUN_PLAN_LIMIT: ["今月の Npati Code 実行回数を使い切りました。", "上限のリセットを待つか、プランを変更してください。"],
    CONTEXT_TOO_LONG_FOR_PLAN: ["リクエストがプランのコンテキスト上限を超えています。", "リクエストを短くするか、新しいチャットを開始してください。"],
    MODEL_NOT_IN_PLAN: ["この AI モデルは現在のプランで利用できません。", "利用できるモデルを選ぶか、ご自身のモデルを接続してください。"],
    BILLING_UNAVAILABLE: ["Npati の利用上限を確認できませんでした。", "しばらくしてから再試行するか、ご自身の AI モデルを接続してください。"],
  },
  ko: {
    PLAN_DAILY_LIMIT: ["일일 AI 요청 한도에 도달했습니다.", "한도가 초기화될 때까지 기다리거나 자체 AI 모델을 연결하세요."],
    PLAN_RATE_LIMITED: ["분당 AI 요청 한도에 도달했습니다.", "1분 후에 다시 시도하세요."],
    CODE_RUN_PLAN_LIMIT: ["이번 달 Npati Code 실행 횟수를 모두 사용했습니다.", "한도가 초기화될 때까지 기다리거나 요금제를 변경하세요."],
    CONTEXT_TOO_LONG_FOR_PLAN: ["요청이 요금제의 컨텍스트 한도를 초과했습니다.", "요청을 줄이거나 새 채팅을 시작하세요."],
    MODEL_NOT_IN_PLAN: ["이 AI 모델은 현재 요금제에서 사용할 수 없습니다.", "사용 가능한 모델을 선택하거나 자체 모델을 연결하세요."],
    BILLING_UNAVAILABLE: ["Npati 한도를 확인할 수 없었습니다.", "잠시 후 다시 시도하거나 자체 AI 모델을 연결하세요."],
  },
  ar: {
    PLAN_DAILY_LIMIT: ["بلغت الحد اليومي لطلبات الذكاء الاصطناعي.", "انتظر تجديد الحصة أو اربط نموذج الذكاء الاصطناعي الخاص بك."],
    PLAN_RATE_LIMITED: ["بلغت الحد المسموح لطلبات الذكاء الاصطناعي في الدقيقة.", "حاول مجددًا بعد دقيقة."],
    CODE_RUN_PLAN_LIMIT: ["استنفدت عدد مرات تشغيل Npati Code لهذا الشهر.", "انتظر تجديد الحصة الشهرية أو غيّر خطتك."],
    CONTEXT_TOO_LONG_FOR_PLAN: ["يتجاوز هذا الطلب حد السياق في خطتك.", "اختصر الطلب أو ابدأ محادثة جديدة."],
    MODEL_NOT_IN_PLAN: ["نموذج الذكاء الاصطناعي هذا غير متاح في خطتك.", "اختر نموذجًا متاحًا أو اربط نموذجك الخاص."],
    BILLING_UNAVAILABLE: ["تعذّر التحقق من حدود Npati.", "حاول بعد قليل أو اربط نموذج الذكاء الاصطناعي الخاص بك."],
  },
  hi: {
    PLAN_DAILY_LIMIT: ["आप AI अनुरोधों की दैनिक सीमा तक पहुँच गए हैं।", "सीमा रीसेट होने का इंतज़ार करें या अपना AI मॉडल जोड़ें।"],
    PLAN_RATE_LIMITED: ["आप AI अनुरोधों की प्रति मिनट सीमा तक पहुँच गए हैं।", "एक मिनट बाद फिर कोशिश करें।"],
    CODE_RUN_PLAN_LIMIT: ["इस महीने के सभी Npati Code रन इस्तेमाल हो चुके हैं।", "सीमा रीसेट होने का इंतज़ार करें या अपना प्लान बदलें।"],
    CONTEXT_TOO_LONG_FOR_PLAN: ["यह अनुरोध आपके प्लान की संदर्भ सीमा से लंबा है।", "अनुरोध छोटा करें या नई चैट शुरू करें।"],
    MODEL_NOT_IN_PLAN: ["यह AI मॉडल आपके प्लान में उपलब्ध नहीं है।", "उपलब्ध मॉडल चुनें या अपना मॉडल जोड़ें।"],
    BILLING_UNAVAILABLE: ["Npati आपकी सीमाएँ जाँच नहीं सका।", "कुछ देर बाद फिर कोशिश करें या अपना AI मॉडल जोड़ें।"],
  },
};
