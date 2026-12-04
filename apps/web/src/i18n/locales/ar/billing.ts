import type { BillingSchema } from "../../schema/billing";

export const billingAr: BillingSchema = {
  settingsCard: { title: "الخطط والأرصدة", desc: "خطة Npati الخاصة بك، وأرصدة الوضع التلقائي، والمشتريات، وإعادة الشحن التلقائي." },
  source: { platformDesc: "تختار Npati النموذج وتدفع للمزوّد؛ ويُخصم الاستخدام من أرصدة خطتك.", unavailable: "Npati Auto غير متاح مؤقتًا." },
  limits: { renews: "يتجدد في {{date}}", codeTooltip: "ينطبق هذا الحد الشهري على Npati Code على الويب. نزّل تطبيق سطح المكتب لتشغيل Npati Code محليًا دون هذا الحد.", usedPercent: "مُستخدم {{percent}}%" },
  page: { kicker: "الخطط والأرصدة", title: "اختر خطة Npati", intro: "تدفع الأرصدة تكلفة نماذج Npati في وضع الذكاء الاصطناعي «تلقائي». النماذج التي تربطها بمفتاحك الخاص لا تستهلك الأرصدة أبدًا.", back: "العودة إلى الإعدادات", loadFailed: "تعذر تحميل الخطط.", retry: "إعادة المحاولة", notConfigured: "الخطط غير متاحة بعد في هذا التثبيت." },
  intervals: { month: "شهريًا", year: "سنويًا", yearSave: "وفّر 20%", perMonth: "/شهر", perYear: "/سنة", billedYearly: "{{amount}} تُدفع سنويًا" },
  plan: {
    current: "الخطة الحالية", recommended: "الأكثر شيوعًا", free: "مجانًا",
    creditsPerMonth: "{{credits}} رصيد كل شهر", approxChat: "≈ {{count}} رسالة محادثة", approxCode: "≈ {{count}} مهمة في Npati Code",
    modelsFast: "تلقائي · نموذج Fast", modelsFastSmart: "تلقائي · نموذجا Fast وSmart", requestsPerDay: "{{count}} طلب يوميًا",
    parallelRuns: "{{count}} تشغيلات متوازية", context: "حتى {{count}} رمز في الطلب",
    canBuyCredits: "شراء أرصدة إضافية أو تفعيل إعادة الشحن التلقائي", noBuyCredits: "لا أرصدة إضافية - قم بالترقية عندما تحتاج المزيد",
    ownModels: "نماذجك الخاصة بلا حدود للأرصدة", choose: "اختر {{plan}}", upgrade: "الترقية إلى {{plan}}",
    switchToYearly: "التحويل إلى الدفع السنوي", downgrade: "التحويل إلى {{plan}}",
    downgradeConfirm: "التحويل إلى {{plan}} عند انتهاء فترتك الحالية في {{date}}؟", downgradeScheduled: "ستنتقل إلى {{plan}} في {{date}}.",
    unavailable: "غير متاح", monthlyCreditsNote: "في الخطط السنوية تُضاف الأرصدة أيضًا كل شهر.",
  },
  subscription: {
    title: "اشتراكك", renews: "يتجدد في {{date}} مقابل {{amount}}", ends: "ينتهي في {{date}}، ثم تنتقل إلى Free",
    pastDue: "تعذر خصم المبلغ من بطاقتك. حدّثها خلال 3 أيام للاحتفاظ بخطتك.", scheduled: "يتغير إلى {{plan}} في {{date}}",
    cancel: "إلغاء التجديد", cancelConfirm: "هل تريد إلغاء التجديد؟ ستحتفظ بخطتك حتى {{date}}.", resume: "استئناف التجديد",
    cancelled: "تم إلغاء التجديد.", resumed: "تم استئناف التجديد.",
  },
  credits: {
    title: "شراء أرصدة", desc: "اشترِ أرصدة أو فعّل إعادة الشحن التلقائي لمواصلة استخدام Work وNpati Code عند بلوغ حدود الاستخدام.",
    freeCannotBuy: "يمكن شراء الأرصدة في خطتي Pro وBusiness. قم بالترقية للحصول على المزيد.", buy: "شراء",
    buyWithCard: "الشراء بـ {{card}}", buyWithCardConfirm: "خصم {{amount}} من {{card}} مقابل {{credits}} رصيد؟",
    bought: "تمت إضافة {{credits}} رصيد.", perThousand: "{{price}} لكل 1000", validDays: "صالحة {{days}} يومًا", approxCode: "≈ {{count}} مهمة برمجية",
  },
  autoReload: {
    title: "إعادة الشحن التلقائي", desc: "عندما ينخفض رصيدك عن الحد، نشتري الحزمة المختارة ببطاقتك المحفوظة - دون تجاوز حدك الشهري أبدًا.",
    enabled: "تفعيل إعادة الشحن التلقائي", threshold: "عندما يقل الرصيد عن (أرصدة)", pack: "الحزمة المطلوب شراؤها", cap: "الحد الشهري",
    save: "حفظ", saved: "تم حفظ إعدادات إعادة الشحن التلقائي.", needsCard: "ادفع مرة واحدة ببطاقة لحفظها، ثم يمكنك تفعيل إعادة الشحن التلقائي.",
    disabledReason: "تم إيقاف إعادة الشحن التلقائي: {{reason}}",
  },
  usage: {
    title: "الأرصدة", planCredits: "الخطة", bonus: "مكافأة", purchased: "مشتراة", held: "قيد الاستخدام الآن", debt: "مستحقة الدفع", available: "متاح",
    used: "تم استخدام {{percent}}% من أرصدة الخطة", resets: "تتجدد أرصدة الخطة في {{date}}", callsLeft: "≈ {{count}} طلبًا إضافيًا مثل طلباتك المعتادة",
    warning80: "لقد استخدمت معظم أرصدة هذا الشهر.", exhausted: "نفدت أرصدتك.", managePlan: "الخطط والأرصدة", buyCredits: "شراء أرصدة",
  },
  history: { title: "المدفوعات", empty: "لا توجد مدفوعات بعد.", date: "التاريخ", item: "البند", amount: "المبلغ", status: "الحالة", refund: "استرداد" },
  refundPolicy: "يمكن إلغاء الخطط الشهرية في أي وقت وتبقى فعالة حتى نهاية الفترة. لطلب الاسترداد، تواصل مع الدعم.",
  payment: { redirecting: "جارٍ فتح صفحة الدفع الآمنة…", success: "تم استلام الدفع. ستُحدَّث خطتك وأرصدتك خلال ثوانٍ.", failed: "لم يكتمل الدفع. لم يتم خصم أي مبلغ." },
  exhausted: {
    title: "الأرصدة", desc: "اشترِ أرصدة أو فعّل إعادة الشحن التلقائي لمواصلة استخدام Work وNpati Code عند بلوغ حدود الاستخدام.",
    descFree: "لقد استخدمت الأرصدة المجانية لهذا الشهر. قم بالترقية لمواصلة العمل بنماذج Npati، أو استخدم نموذجك الخاص.",
    buy: "شراء أرصدة", autoReload: "تفعيل إعادة الشحن التلقائي", upgrade: "ترقية الخطة", useOwn: "استخدام نموذجي الخاص",
    resets: "تتجدد الأرصدة المجانية في {{date}}.", close: "إغلاق",
  },
  errors: {
    ALREADY_SUBSCRIBED: "لديك هذه الخطة بالفعل.", USE_DOWNGRADE: "تبدأ الخطة الأدنى في نهاية فترتك الحالية.",
    CREDITS_NOT_AVAILABLE_ON_PLAN: "يمكن شراء الأرصدة في خطتي Pro وBusiness.", AUTO_RELOAD_NOT_AVAILABLE_ON_PLAN: "إعادة الشحن التلقائي متاحة في Pro وBusiness.",
    NO_SAVED_CARD: "ادفع مرة واحدة ببطاقة لحفظها.", CAP_BELOW_PACK_PRICE: "يجب ألا يقل الحد الشهري عن سعر حزمة واحدة.",
    BILLING_UNAVAILABLE: "المدفوعات غير متاحة مؤقتًا. حاول لاحقًا.", PAYMENT_PROVIDER_UNAVAILABLE: "خدمة الدفع غير متاحة. حاول لاحقًا.",
    default: "حدث خطأ ما. حاول مرة أخرى.",
  },
};
