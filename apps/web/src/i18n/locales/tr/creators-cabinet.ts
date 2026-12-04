import type { CreatorCabinetSchema } from "../../schema/creators";

export const settingsCardTr = { title: "Creator Program", desc: "Başvurunuz, kanalınız, videolarınız, davet bağlantınız ve ödülleriniz." };

export const cabinetTr: CreatorCabinetSchema = {
  title: "Creator Program",
  intro: "Başvurunuz, kanalınız, videolarınız, davet bağlantınız ve ödülleriniz tek yerde.",
  tabsLabel: "Creator Program bölümleri",
  tabs: { overview: "Genel bakış", content: "İçerik", referrals: "Davetler", rewards: "Ödüller" },
  empty: "Burada henüz bir şey yok.",
  states: {
    pending: "Başvurunuz inceleniyor. Avantajlar ancak bir kişi onayladıktan sonra başlar.",
    rejected: "Başvurunuz onaylanmadı.", withdrawn: "Başvurunuzu geri çektiniz.", approved: "Başvurunuz onaylandı.",
    active: "Creator Program'ın aktif bir ortağısınız.",
    expired: "Ortaklığınız sona erdi. Avantajlar ve davet bağlantısı kapalı.",
    suspended: "Ortaklığınız askıya alındı. Avantajlar ve davet bağlantısı duraklatıldı.",
  },
  withdraw: "Başvuruyu geri çek", withdrawConfirm: "Başvurunuz geri çekilsin mi? Daha sonra tekrar başvurabilirsiniz.", withdrawn: "Başvurunuz geri çekildi.",
  applyAgain: "Tekrar başvur", reapplyAfter: "{{date}} tarihinden sonra tekrar başvurabilirsiniz.",
  overview: {
    status: "Durum", channel: "Kanal", noChannel: "Henüz bağlı kanal yok.", connectChannel: "YouTube kanalını bağla",
    access: "İçerik üretici erişimi", accessUntil: "{{date}} tarihine kadar, {{days}} gün kaldı", accessLongTerm: "Uzun süreli içerik üretici erişimi",
    noAccess: "Henüz Pro yok. Onay ve doğrulanmış bir kanaldan sonra başlar.",
    plan: "Plan ve limitler", credits: "{{available}} kredi kullanılabilir, ayda {{monthly}}",
    daily: "Bugün {{limit}} yapay zekâ isteğinden {{used}} kullanıldı", codeRuns: "Bu ay {{limit}} Npati Code sanal alan çalıştırmasından {{used}} kullanıldı",
    limitsUnavailable: "Plan limitleri şu anda kullanılamıyor.", nextSteps: "Sonraki adımlar",
    steps: {
      connect: "Doğrulayabilmemiz için YouTube kanalınızı bağlayın.",
      wait: "İncelemeyi bekleyin. Bir kişi başvurunuza baktığında size e-posta göndereceğiz.",
      publish: "Npati Agent hakkında dürüst bir video yayımlayın, avantajları açıklayın ve bağlantısını İçerik bölümüne ekleyin.",
      share: "Davetler bölümündeki davet bağlantınızı video açıklamanıza ekleyin.",
      reapply: "İzin verildiğinde yeni bir başvuru gönderebilirsiniz.",
      renew: "Ortaklığa devam etmek isterseniz Npati ile iletişime geçin.",
    },
    channelStates: { meets_criteria: "Kriterleri karşılıyor", below_criteria: "Kriterlerin altında", manual_review: "Manuel inceleme", pending: "Kontrol ediliyor", unavailable: "Kullanılamıyor" },
  },
  content: {
    title: "Video, short veya gönderi ekle", intro: "Npati Agent hakkında bir şey mi hazırladın? Bağlantıyı ekle: bir YouTube videosu, bir short (TikTok, Reels, YouTube Shorts) veya bir gönderi (LinkedIn, X, Facebook, Instagram). Ekibimiz kontrol eder. Onaylanınca ai.npati.com’daki «Videolar» bölümünde görünür ve Pro süren uzar: video için {{video}} gün, short veya gönderi için {{short}} gün. Bağlantıyı ekleyerek onu orada göstermemize izin verirsin.",
    url: "Video, short veya gönderi bağlantısı", urlHint: "Örneğin https://www.youtube.com/watch?v=…, https://www.tiktok.com/@name/video/… veya https://www.linkedin.com/posts/…", submit: "Ekle", submitting: "Ekleniyor",
    submitted: "Eklendi. Bir kişi kontrol edecek.", remove: "Kaldır", removeConfirm: "Bu bağlantı kaldırılsın mı? Npati ana sayfasından kalkar. Bu platform için 30 günlük sınır, eklediğin günden itibaren saymaya devam eder.", removedNotice: "Kaldırıldı.", limitNote: "Her platform (YouTube, TikTok, Instagram, Facebook, LinkedIn, X) için 30 günde bir bağlantı.", disabledNoChannel: "Önce YouTube kanalınızı bağlayıp doğrulayın.",
    disabledNoYoutube: "Video kontrolleri henüz kullanılamıyor.", disabledNotActive: "Başvurun onaylandıktan sonra video ekleyebilirsin.",
    list: "Videoların, short’ların ve gönderilerin", empty: "Henüz video eklenmedi.",
    statuses: { submitted: "Gönderildi", removed: "Kaldırıldı", pending_review: "İncelemede", approved: "Onaylandı", rejected: "Onaylanmadı", unavailable: "Kullanılamıyor" },
    published: "Yayımlanma: {{date}}", views: "{{count}} görüntülenme", checked: "Son kontrol: {{date}}", notChecked: "Henüz kontrol edilmedi", reason: "Neden: {{reason}}",
    errors: {
      INVALID_VIDEO_URL: "YouTube, TikTok, Instagram, Facebook, LinkedIn veya X’te bir video, short ya da gönderi bağlantısı girin.", PUBLICATION_LIMIT: "Her platform için 30 günde bir bağlantı ekleyebilirsin. Bir sonraki {{date}} tarihinden itibaren.", ALREADY_SUBMITTED: "Bu video zaten eklendi.",
      VIDEO_NOT_FROM_YOUR_CHANNEL: "Bu video doğrulanmış kanalınızdan değil.", VIDEO_NOT_PUBLIC: "Video herkese açık olmalı.",
      VIDEO_NOT_FOUND: "Video bulunamadı veya herkese açık değil.", NO_VERIFIED_CHANNEL: "Önce YouTube kanalınızı bağlayıp doğrulayın.",
      YOUTUBE_NOT_CONFIGURED: "Video kontrolleri henüz kullanılamıyor.", RATE_LIMITED: "Bugün çok fazla video eklendi. Yarın tekrar deneyin.",
      generic: "Video eklenemedi. Tekrar deneyin.",
    },
  },
  referrals: {
    title: "Davet bağlantınız", link: "Davet bağlantısı", copy: "Bağlantıyı kopyala", copied: "Bağlantı kopyalandı",
    copyFailed: "Kopyalanamadı. Bağlantıyı seçip elle kopyalayın.", noLink: "Davet bağlantınız ortaklığınız aktif olduğunda görünür.",
    clicks: "Tıklamalar", registrations: "Kayıtlar", paying: "Ödeme yapan müşteriler", scope: "Npati AI Agent, tüm zamanlar",
  },
  rewards: {
    trialTitle: "Pro", noTrial: "Henüz Pro yok.", extensionsTitle: "Videoların ve gönderilerin için Pro günleri", extensionsNote: "Onaylanan her video {{video}} gün, her short veya gönderi {{short}} gün Pro ekler; Pro bitmiş olsa bile. Pro hiçbir zaman {{max}} günden fazla ileriye gitmez, bu yüzden bir bağlantı daha az gün ekleyebilir. Yeni bağlantı olmazsa Pro yukarıdaki tarihte biter ve hesabın Free’ye döner.", noExtensions: "Henüz uzatma yok.",
    extension: "Pro +{{days}} gün → {{date}} tarihine kadar", kinds: { video: "Video onaylandı", short_post: "Short veya gönderi onaylandı", manual: "Npati tarafından eklendi" },
    commissionsTitle: "Komisyonlar", totals: { pending: "Bekletiliyor", available: "Ödeme bekliyor", paid: "Ödendi", reversed: "İptal edildi" },
    none: "Henüz komisyon yok.",
    payoutNote: "Komisyonlar iade süresi boyunca bekletilir, ardından faturalandırma kuruyla Npati Agent bakiyenize yapay zekâ kredisi olarak ödenir. İadeler ve ters ibrazlar bunları iptal eder.",
    holdUntil: "{{date}} tarihine kadar bekletiliyor", credits: "{{count}} kredi",
    statuses: { pending: "Bekletiliyor", available: "Ödeme bekliyor", paid: "Ödendi", reversed: "İptal edildi", rejected: "Reddedildi" },
  },
};
