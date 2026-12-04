import type { CreatorCabinetSchema } from "../../schema/creators";

export const settingsCardRu = { title: "Creator Program", desc: "Ваша заявка, канал, видео, реферальная ссылка и вознаграждения." };

export const cabinetRu: CreatorCabinetSchema = {
  title: "Creator Program",
  intro: "Ваша заявка, канал, видео, реферальная ссылка и вознаграждения в одном месте.",
  tabsLabel: "Разделы Creator Program",
  tabs: { overview: "Обзор", content: "Контент", referrals: "Рефералы", rewards: "Вознаграждения" },
  empty: "Здесь пока ничего нет.",
  states: {
    pending: "Ваша заявка на рассмотрении. Преимущества появятся только после одобрения человеком.",
    rejected: "Ваша заявка не одобрена.", withdrawn: "Вы отозвали заявку.", approved: "Ваша заявка одобрена.",
    active: "Вы активный партнёр Creator Program.",
    expired: "Партнёрство завершилось. Преимущества и реферальная ссылка отключены.",
    suspended: "Партнёрство приостановлено. Преимущества и реферальная ссылка на паузе.",
  },
  withdraw: "Отозвать заявку", withdrawConfirm: "Отозвать заявку? Подать новую можно будет позже.", withdrawn: "Заявка отозвана.",
  applyAgain: "Подать заявку снова", reapplyAfter: "Подать заявку снова можно после {{date}}.",
  overview: {
    status: "Статус", channel: "Канал", noChannel: "Канал ещё не подключён.", connectChannel: "Подключить YouTube-канал",
    access: "Доступ автора", accessUntil: "До {{date}}, осталось дней: {{days}}", accessLongTerm: "Долгосрочный доступ автора",
    noAccess: "Pro пока нет. Он начинается после одобрения и проверки канала.",
    plan: "Тариф и лимиты", credits: "Доступно кредитов: {{available}}, в месяц: {{monthly}}",
    daily: "Запросов к ИИ сегодня: {{used}} из {{limit}}", codeRuns: "Запусков песочницы Npati Code в этом месяце: {{used}} из {{limit}}",
    limitsUnavailable: "Лимиты тарифа сейчас недоступны.", nextSteps: "Следующие шаги",
    steps: {
      connect: "Подключите YouTube-канал, чтобы мы могли его проверить.",
      wait: "Дождитесь рассмотрения. Мы напишем, когда заявку просмотрит человек.",
      publish: "Опубликуйте честное видео о Npati Agent, раскройте полученные преимущества и добавьте ссылку в разделе «Контент».",
      share: "Добавьте реферальную ссылку из раздела «Рефералы» в описание видео.",
      reapply: "Новую заявку можно будет отправить, когда это разрешено.",
      renew: "Свяжитесь с Npati, если хотите продолжить партнёрство.",
    },
    channelStates: { meets_criteria: "Соответствует критериям", below_criteria: "Ниже критериев", manual_review: "Ручная проверка", pending: "Проверяется", unavailable: "Недоступен" },
  },
  content: {
    title: "Добавить видео, шортс или пост", intro: "Сняли что-то о Npati Agent? Добавьте ссылку: видео на YouTube, шортс (TikTok, Reels, YouTube Shorts) или пост (LinkedIn, X, Facebook, Instagram). Наша команда его проверит. После одобрения оно появится на ai.npati.com в разделе «Видео», а ваш Pro продлится: видео — на {{video}} дней, шортс или пост — на {{short}} дней. Добавляя ссылку, вы разрешаете нам показывать её там.",
    url: "Ссылка на видео, шортс или пост", urlHint: "Например https://www.youtube.com/watch?v=…, https://www.tiktok.com/@name/video/… или https://www.linkedin.com/posts/…", submit: "Добавить", submitting: "Добавление",
    submitted: "Добавлено. Его проверит человек.", remove: "Удалить", removeConfirm: "Удалить эту ссылку? Она исчезнет с главной страницы Npati. Лимит 30 дней для этой платформы считается со дня добавления.", removedNotice: "Удалено.", limitNote: "Одна ссылка на каждую платформу (YouTube, TikTok, Instagram, Facebook, LinkedIn, X) раз в 30 дней.", disabledNoChannel: "Сначала подключите и подтвердите YouTube-канал.",
    disabledNoYoutube: "Проверка видео пока недоступна.", disabledNotActive: "Видео можно добавлять после одобрения заявки.",
    list: "Ваши видео, шортсы и посты", empty: "Видео ещё не добавлены.",
    statuses: { submitted: "Отправлено", removed: "Удалено", pending_review: "На проверке", approved: "Одобрено", rejected: "Не одобрено", unavailable: "Недоступно" },
    published: "Опубликовано {{date}}", views: "Просмотров: {{count}}", checked: "Проверено {{date}}", notChecked: "Ещё не проверено", reason: "Причина: {{reason}}",
    errors: {
      INVALID_VIDEO_URL: "Укажите ссылку на видео, шортс или пост в YouTube, TikTok, Instagram, Facebook, LinkedIn или X.", PUBLICATION_LIMIT: "Можно добавить одну ссылку на платформу раз в 30 дней. Следующую — с {{date}}.", ALREADY_SUBMITTED: "Это видео уже добавлено.",
      VIDEO_NOT_FROM_YOUR_CHANNEL: "Это видео не с вашего проверенного канала.", VIDEO_NOT_PUBLIC: "Видео должно быть публичным.",
      VIDEO_NOT_FOUND: "Видео не найдено или не является публичным.", NO_VERIFIED_CHANNEL: "Сначала подключите и подтвердите YouTube-канал.",
      YOUTUBE_NOT_CONFIGURED: "Проверка видео пока недоступна.", RATE_LIMITED: "Слишком много видео за сегодня. Попробуйте завтра.",
      generic: "Не удалось добавить видео. Попробуйте ещё раз.",
    },
  },
  referrals: {
    title: "Ваша реферальная ссылка", link: "Реферальная ссылка", copy: "Копировать ссылку", copied: "Ссылка скопирована",
    copyFailed: "Не удалось скопировать. Выделите ссылку и скопируйте вручную.", noLink: "Реферальная ссылка появится, когда партнёрство станет активным.",
    clicks: "Клики", registrations: "Регистрации", paying: "Платящие клиенты", scope: "Npati AI Agent, за всё время",
  },
  rewards: {
    trialTitle: "Pro", noTrial: "Pro пока нет.", extensionsTitle: "Дни Pro за ваши видео и посты", extensionsNote: "Каждое одобренное видео добавляет {{video}} дней Pro, каждый шортс или пост — {{short}} дней, даже если Pro уже закончился. Pro не может длиться больше чем на {{max}} дней вперёд, поэтому ссылка может добавить меньше дней. Без новых ссылок Pro закончится в указанную выше дату, и аккаунт вернётся на Free.", noExtensions: "Продлений пока нет.",
    extension: "Pro +{{days}} дней → до {{date}}", kinds: { video: "Видео одобрено", short_post: "Шортс или пост одобрен", manual: "Добавлено Npati" },
    commissionsTitle: "Комиссии", totals: { pending: "Удерживается", available: "Ожидает выплаты", paid: "Выплачено", reversed: "Отменено" },
    none: "Комиссий пока нет.",
    payoutNote: "Комиссии удерживаются на период возврата средств, затем выплачиваются AI-кредитами на баланс Npati Agent по курсу биллинга. Возвраты и chargeback их отменяют.",
    holdUntil: "Удерживается до {{date}}", credits: "Кредитов: {{count}}",
    statuses: { pending: "Удерживается", available: "Ожидает выплаты", paid: "Выплачено", reversed: "Отменено", rejected: "Отклонено" },
  },
};
