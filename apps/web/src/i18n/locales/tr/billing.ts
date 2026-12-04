import type { BillingSchema } from "../../schema/billing";

export const billingTr: BillingSchema = {
  settingsCard: { title: "Planlar ve krediler", desc: "Npati planınız, Otomatik mod kredileri, satın almalar ve otomatik yükleme." },
  source: { platformDesc: "Npati modeli seçer ve sağlayıcıya öder; kullanım plan kredilerinizden düşülür.", unavailable: "Npati Auto geçici olarak kullanılamıyor." },
  limits: { renews: "{{date}} tarihinde yenilenir", codeTooltip: "Bu aylık sınır, web'de Npati Code için geçerlidir. Npati Code'u bu sınır olmadan yerel olarak çalıştırmak için masaüstü uygulamasını indirin.", usedPercent: "%{{percent}} kullanıldı" },
  page: { kicker: "Planlar ve krediler", title: "Npati planınızı seçin", intro: "Krediler, Otomatik yapay zekâ modunda Npati modellerinin ücretini karşılar. Kendi anahtarınızla bağladığınız modeller kredi kullanmaz.", back: "Ayarlara dön", loadFailed: "Planlar yüklenemedi.", retry: "Tekrar dene", notConfigured: "Planlar bu kurulumda henüz kullanılamıyor." },
  intervals: { month: "Aylık", year: "Yıllık", yearSave: "%20 tasarruf", perMonth: "/ay", perYear: "/yıl", billedYearly: "yılda bir {{amount}}" },
  plan: {
    current: "Mevcut plan", recommended: "En popüler", free: "Ücretsiz",
    creditsPerMonth: "Her ay {{credits}} kredi", approxChat: "≈ {{count}} sohbet mesajı", approxCode: "≈ {{count}} Npati Code görevi",
    modelsFast: "Otomatik · Fast modeli", modelsFastSmart: "Otomatik · Fast ve Smart modelleri", requestsPerDay: "Günde {{count}} istek",
    parallelRuns: "{{count}} paralel çalıştırma", context: "İstek başına en fazla {{count}} token",
    canBuyCredits: "Ek kredi satın alın veya otomatik yüklemeyi açın", noBuyCredits: "Ek kredi yok - daha fazlası gerektiğinde planı yükseltin",
    ownModels: "Kredi sınırı olmadan kendi modelleriniz", choose: "{{plan}} planını seç", upgrade: "{{plan}} planına yükselt",
    switchToYearly: "Yıllığa geç", downgrade: "{{plan}} planına geç",
    downgradeConfirm: "Mevcut döneminiz {{date}} tarihinde bitince {{plan}} planına geçilsin mi?", downgradeScheduled: "{{date}} tarihinde {{plan}} planına geçeceksiniz.",
    unavailable: "Kullanılamıyor", monthlyCreditsNote: "Yıllık planlarda da krediler her ay eklenir.",
  },
  subscription: {
    title: "Aboneliğiniz", renews: "{{date}} tarihinde {{amount}} karşılığında yenilenir", ends: "{{date}} tarihinde biter, ardından Free planına geçersiniz",
    pastDue: "Kartınızdan ödeme alınamadı. Planınızı korumak için 3 gün içinde kartınızı güncelleyin.", scheduled: "{{date}} tarihinde {{plan}} planına geçer",
    cancel: "Yenilemeyi iptal et", cancelConfirm: "Yenileme iptal edilsin mi? Planınız {{date}} tarihine kadar devam eder.", resume: "Yenilemeyi sürdür",
    cancelled: "Yenileme iptal edildi.", resumed: "Yenileme sürdürüldü.",
  },
  credits: {
    title: "Kredi satın al", desc: "Kullanım sınırına ulaştığınızda Work ve Npati Code'u kullanmaya devam etmek için kredi satın alın veya otomatik yüklemeyi açın.",
    freeCannotBuy: "Kredi Pro ve Business planlarında satın alınabilir. Daha fazlası için planı yükseltin.", buy: "Satın al",
    buyWithCard: "{{card}} ile satın al", buyWithCardConfirm: "{{credits}} kredi için {{card}} kartından {{amount}} çekilsin mi?",
    bought: "{{credits}} kredi eklendi.", perThousand: "1.000 kredi başına {{price}}", validDays: "{{days}} gün geçerli", approxCode: "≈ {{count}} kod görevi",
  },
  autoReload: {
    title: "Otomatik yükleme", desc: "Bakiyeniz eşiğin altına düştüğünde seçilen paketi kayıtlı kartınızla satın alırız - aylık sınırınızı asla aşmadan.",
    enabled: "Otomatik yüklemeyi aç", threshold: "Bakiye şunun altına düşünce (kredi)", pack: "Satın alınacak paket", cap: "Aylık sınır",
    save: "Kaydet", saved: "Otomatik yükleme ayarları kaydedildi.", needsCard: "Kartı kaydetmek için bir kez kartla ödeme yapın, ardından otomatik yüklemeyi açabilirsiniz.",
    disabledReason: "Otomatik yükleme kapatıldı: {{reason}}",
  },
  usage: {
    title: "Krediler", planCredits: "Plan", bonus: "Bonus", purchased: "Satın alınan", held: "Şu an kullanımda", debt: "Ödenecek", available: "Kullanılabilir",
    used: "Plan kredilerinin %{{percent}} kadarı kullanıldı", resets: "Plan kredileri {{date}} tarihinde yenilenir", callsLeft: "≈ alışık olduğunuz türden {{count}} istek daha",
    warning80: "Bu ayın kredilerinin çoğunu kullandınız.", exhausted: "Kredileriniz tükendi.", managePlan: "Planlar ve krediler", buyCredits: "Kredi satın al",
  },
  history: { title: "Ödemeler", empty: "Henüz ödeme yok.", date: "Tarih", item: "Ürün", amount: "Tutar", status: "Durum", refund: "İade" },
  refundPolicy: "Aylık planlar istediğiniz zaman iptal edilebilir ve dönem sonuna kadar etkin kalır. İade için destek ekibine yazın.",
  payment: { redirecting: "Güvenli ödeme sayfası açılıyor…", success: "Ödeme alındı. Planınız ve kredileriniz birkaç saniye içinde güncellenir.", failed: "Ödeme gerçekleşmedi. Hiçbir ücret alınmadı." },
  exhausted: {
    title: "Krediler", desc: "Kullanım sınırına ulaştığınızda Work ve Npati Code'u kullanmaya devam etmek için kredi satın alın veya otomatik yüklemeyi açın.",
    descFree: "Bu ayın ücretsiz kredilerini kullandınız. Npati modelleriyle devam etmek için planı yükseltin veya kendi modelinizi kullanın.",
    buy: "Kredi satın al", autoReload: "Otomatik yüklemeyi aç", upgrade: "Planı yükselt", useOwn: "Kendi modelimi kullan",
    resets: "Ücretsiz krediler {{date}} tarihinde yenilenir.", close: "Kapat",
  },
  errors: {
    ALREADY_SUBSCRIBED: "Bu plana zaten sahipsiniz.", USE_DOWNGRADE: "Daha düşük bir plan mevcut dönemin sonunda başlar.",
    CREDITS_NOT_AVAILABLE_ON_PLAN: "Kredi Pro ve Business planlarında satın alınabilir.", AUTO_RELOAD_NOT_AVAILABLE_ON_PLAN: "Otomatik yükleme Pro ve Business planlarında kullanılabilir.",
    NO_SAVED_CARD: "Kartı kaydetmek için bir kez kartla ödeme yapın.", CAP_BELOW_PACK_PRICE: "Aylık sınır en az bir paketin fiyatı kadar olmalıdır.",
    BILLING_UNAVAILABLE: "Ödemeler geçici olarak kullanılamıyor. Daha sonra tekrar deneyin.", PAYMENT_PROVIDER_UNAVAILABLE: "Ödeme hizmeti kullanılamıyor. Daha sonra tekrar deneyin.",
    default: "Bir sorun oluştu. Tekrar deneyin.",
  },
};
