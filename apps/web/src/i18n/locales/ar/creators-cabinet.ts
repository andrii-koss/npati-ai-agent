import type { CreatorCabinetSchema } from "../../schema/creators";

export const settingsCardAr = { title: "Creator Program", desc: "طلبك وقناتك ومقاطعك ورابط الإحالة والمكافآت." };

export const cabinetAr: CreatorCabinetSchema = {
  title: "Creator Program",
  intro: "طلبك وقناتك ومقاطعك ورابط الإحالة والمكافآت في مكان واحد.",
  tabsLabel: "أقسام Creator Program",
  tabs: { overview: "نظرة عامة", content: "المحتوى", referrals: "الإحالات", rewards: "المكافآت" },
  empty: "لا يوجد شيء هنا بعد.",
  states: {
    pending: "طلبك قيد المراجعة. لا تبدأ المزايا إلا بعد موافقة شخص عليه.",
    rejected: "لم تتم الموافقة على طلبك.", withdrawn: "سحبت طلبك.", approved: "تمت الموافقة على طلبك.",
    active: "أنت شريك نشط في Creator Program.",
    expired: "انتهت شراكتك. المزايا ورابط الإحالة متوقفة.",
    suspended: "شراكتك معلّقة. المزايا ورابط الإحالة متوقفة مؤقتًا.",
  },
  withdraw: "سحب الطلب", withdrawConfirm: "هل تريد سحب طلبك؟ يمكنك التقديم مجددًا لاحقًا.", withdrawn: "تم سحب طلبك.",
  applyAgain: "التقديم مجددًا", reapplyAfter: "يمكنك التقديم مجددًا بعد {{date}}.",
  overview: {
    status: "الحالة", channel: "القناة", noChannel: "لا توجد قناة مرتبطة بعد.", connectChannel: "ربط قناة YouTube",
    access: "وصول صانع المحتوى", accessUntil: "حتى {{date}}، متبقٍّ {{days}} يومًا", accessLongTerm: "وصول طويل الأمد لصانع المحتوى",
    noAccess: "لا يوجد Pro بعد. يبدأ بعد الموافقة والتحقق من القناة.",
    plan: "الخطة والحدود", credits: "{{available}} رصيد متاح، {{monthly}} شهريًا",
    daily: "{{used}} من {{limit}} طلبات ذكاء اصطناعي اليوم", codeRuns: "{{used}} من {{limit}} تشغيلات بيئة Npati Code هذا الشهر",
    limitsUnavailable: "حدود الخطة غير متاحة الآن.", nextSteps: "الخطوات التالية",
    steps: {
      connect: "اربط قناتك على YouTube حتى نتمكن من التحقق منها.",
      wait: "انتظر المراجعة. سنراسلك عندما يطّلع شخص على طلبك.",
      publish: "انشر مقطعًا صادقًا عن Npati Agent وأفصح عن المزايا، ثم أضف رابطه في قسم المحتوى.",
      share: "ضع رابط الإحالة من قسم الإحالات في وصف المقطع.",
      reapply: "يمكنك إرسال طلب جديد عندما يُسمح بذلك.",
      renew: "تواصل مع Npati إذا أردت مواصلة الشراكة.",
    },
    channelStates: { meets_criteria: "تستوفي المعايير", below_criteria: "دون المعايير", manual_review: "مراجعة يدوية", pending: "قيد الفحص", unavailable: "غير متاحة" },
  },
  content: {
    title: "إضافة فيديو أو مقطع قصير أو منشور", intro: "صنعت شيئًا عن Npati Agent؟ أضف الرابط: فيديو على YouTube أو مقطعًا قصيرًا (TikTok أو Reels أو YouTube Shorts) أو منشورًا (LinkedIn أو X أو Facebook أو Instagram). يراجعه فريقنا. بعد الموافقة يظهر على ai.npati.com في قسم «الفيديوهات» ويُمدَّد Pro لديك: الفيديو {{video}} يومًا، والمقطع القصير أو المنشور {{short}} يومًا. بإضافة الرابط تسمح لنا بعرضه هناك.",
    url: "رابط الفيديو أو المقطع القصير أو المنشور", urlHint: "مثلًا https://www.youtube.com/watch?v=… أو https://www.tiktok.com/@name/video/… أو https://www.linkedin.com/posts/…", submit: "إضافة", submitting: "جارٍ الإضافة",
    submitted: "تمت الإضافة. سيراجعه شخص.", remove: "إزالة", removeConfirm: "إزالة هذا الرابط؟ سيختفي من الصفحة الرئيسية لـ Npati. يبقى حد الثلاثين يومًا لهذه المنصة محسوبًا من يوم الإضافة.", removedNotice: "تمت الإزالة.", limitNote: "رابط واحد لكل منصة (YouTube وTikTok وInstagram وFacebook وLinkedIn وX) كل 30 يومًا.", disabledNoChannel: "اربط قناتك على YouTube ووثّقها أولًا.",
    disabledNoYoutube: "فحص المقاطع غير متاح بعد.", disabledNotActive: "يمكنك إضافة الفيديوهات بعد الموافقة على طلبك.",
    list: "فيديوهاتك ومقاطعك القصيرة ومنشوراتك", empty: "لم تُضف أي مقاطع بعد.",
    statuses: { submitted: "مُرسل", removed: "تمت الإزالة", pending_review: "قيد المراجعة", approved: "مقبول", rejected: "غير مقبول", unavailable: "غير متاح" },
    published: "نُشر في {{date}}", views: "{{count}} مشاهدة", checked: "آخر فحص في {{date}}", notChecked: "لم يُفحص بعد", reason: "السبب: {{reason}}",
    errors: {
      INVALID_VIDEO_URL: "أدخل رابط فيديو أو مقطع قصير أو منشور على YouTube أو TikTok أو Instagram أو Facebook أو LinkedIn أو X.", PUBLICATION_LIMIT: "يمكنك إضافة رابط واحد لكل منصة كل 30 يومًا. الرابط التالي اعتبارًا من {{date}}.", ALREADY_SUBMITTED: "أُضيف هذا المقطع من قبل.",
      VIDEO_NOT_FROM_YOUR_CHANNEL: "هذا المقطع ليس من قناتك الموثّقة.", VIDEO_NOT_PUBLIC: "يجب أن يكون المقطع عامًا.",
      VIDEO_NOT_FOUND: "لم يُعثر على المقطع أو أنه ليس عامًا.", NO_VERIFIED_CHANNEL: "اربط قناتك على YouTube ووثّقها أولًا.",
      YOUTUBE_NOT_CONFIGURED: "فحص المقاطع غير متاح بعد.", RATE_LIMITED: "أضفت مقاطع كثيرة اليوم. حاول غدًا.",
      generic: "تعذّرت إضافة المقطع. حاول مرة أخرى.",
    },
  },
  referrals: {
    title: "رابط الإحالة الخاص بك", link: "رابط الإحالة", copy: "نسخ الرابط", copied: "تم نسخ الرابط",
    copyFailed: "تعذّر النسخ. حدّد الرابط وانسخه يدويًا.", noLink: "يظهر رابط الإحالة عندما تكون شراكتك نشطة.",
    clicks: "النقرات", registrations: "التسجيلات", paying: "العملاء الدافعون", scope: "Npati AI Agent، منذ البداية",
  },
  rewards: {
    trialTitle: "Pro", noTrial: "لا يوجد Pro بعد.", extensionsTitle: "أيام Pro مقابل فيديوهاتك ومنشوراتك", extensionsNote: "كل فيديو مُوافَق عليه يضيف {{video}} يومًا من Pro، وكل مقطع قصير أو منشور {{short}} يومًا، حتى بعد انتهاء Pro. لا يمتد Pro أكثر من {{max}} يومًا إلى الأمام، لذا قد يضيف الرابط أيامًا أقل. من دون روابط جديدة ينتهي Pro في التاريخ أعلاه ويعود حسابك إلى Free.", noExtensions: "لا توجد تمديدات بعد.",
    extension: "Pro +{{days}} يومًا → حتى {{date}}", kinds: { video: "تمت الموافقة على الفيديو", short_post: "تمت الموافقة على المقطع القصير أو المنشور", manual: "أضافته Npati" },
    commissionsTitle: "العمولات", totals: { pending: "محتجزة", available: "بانتظار الصرف", paid: "مدفوعة", reversed: "ملغاة" },
    none: "لا توجد عمولات بعد.",
    payoutNote: "تُحتجز العمولات خلال فترة الاسترداد، ثم تُصرف أرصدة ذكاء اصطناعي في رصيد Npati Agent وفق سعر الفوترة. وتلغيها عمليات الاسترداد والاعتراض على الدفع.",
    holdUntil: "محتجزة حتى {{date}}", credits: "{{count}} رصيد",
    statuses: { pending: "محتجزة", available: "بانتظار الصرف", paid: "مدفوعة", reversed: "ملغاة", rejected: "مرفوضة" },
  },
};
