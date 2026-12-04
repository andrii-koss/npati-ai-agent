import type { BillingSchema } from "../../schema/billing";

export const billingHi: BillingSchema = {
  settingsCard: { title: "प्लान और क्रेडिट", desc: "आपका Npati प्लान, Auto मोड के क्रेडिट, खरीदारी और ऑटो-रीलोड।" },
  source: { platformDesc: "Npati मॉडल चुनता है और प्रदाता को भुगतान करता है; उपयोग आपके प्लान क्रेडिट से कटता है।", unavailable: "Npati Auto अभी अस्थायी रूप से उपलब्ध नहीं है।" },
  limits: { renews: "{{date}} को नवीनीकृत", codeTooltip: "यह मासिक सीमा वेब पर Npati Code के लिए है। इस सीमा के बिना अपने कंप्यूटर पर Npati Code चलाने के लिए डेस्कटॉप ऐप डाउनलोड करें।", usedPercent: "{{percent}}% इस्तेमाल" },
  page: { kicker: "प्लान और क्रेडिट", title: "अपना Npati प्लान चुनें", intro: "क्रेडिट AI मोड Auto में Npati मॉडल का भुगतान करते हैं। अपनी कुंजी से जोड़े गए मॉडल कभी क्रेडिट इस्तेमाल नहीं करते।", back: "सेटिंग्स पर वापस जाएँ", loadFailed: "प्लान लोड नहीं हो सके।", retry: "फिर से कोशिश करें", notConfigured: "इस इंस्टॉलेशन पर अभी प्लान उपलब्ध नहीं हैं।" },
  intervals: { month: "मासिक", year: "वार्षिक", yearSave: "20% बचत", perMonth: "/माह", perYear: "/वर्ष", billedYearly: "{{amount}} सालाना बिल" },
  plan: {
    current: "मौजूदा प्लान", recommended: "सबसे लोकप्रिय", free: "मुफ़्त",
    creditsPerMonth: "हर महीने {{credits}} क्रेडिट", approxChat: "≈ {{count}} चैट संदेश", approxCode: "≈ {{count}} Npati Code कार्य",
    modelsFast: "Auto · Fast मॉडल", modelsFastSmart: "Auto · Fast और Smart मॉडल", requestsPerDay: "रोज़ {{count}} अनुरोध",
    parallelRuns: "{{count}} समानांतर रन", context: "हर अनुरोध में अधिकतम {{count}} टोकन",
    canBuyCredits: "अतिरिक्त क्रेडिट खरीदें या ऑटो-रीलोड चालू करें", noBuyCredits: "अतिरिक्त क्रेडिट नहीं - ज़्यादा चाहिए तो अपग्रेड करें",
    ownModels: "अपने मॉडल बिना क्रेडिट सीमा के", choose: "{{plan}} चुनें", upgrade: "{{plan}} पर अपग्रेड करें",
    switchToYearly: "वार्षिक पर जाएँ", downgrade: "{{plan}} पर जाएँ",
    downgradeConfirm: "{{date}} को मौजूदा अवधि खत्म होने पर {{plan}} पर जाएँ?", downgradeScheduled: "आप {{date}} को {{plan}} पर चले जाएँगे।",
    unavailable: "उपलब्ध नहीं", monthlyCreditsNote: "वार्षिक प्लान में भी क्रेडिट हर महीने जुड़ते हैं।",
  },
  subscription: {
    title: "आपकी सदस्यता", renews: "{{date}} को {{amount}} में नवीनीकृत होगी", ends: "{{date}} को समाप्त होगी, फिर आप Free पर आ जाएँगे",
    pastDue: "हम आपके कार्ड से भुगतान नहीं ले सके। प्लान बनाए रखने के लिए 3 दिनों में कार्ड अपडेट करें।", scheduled: "{{date}} को {{plan}} में बदलेगा",
    cancel: "नवीनीकरण रद्द करें", cancelConfirm: "नवीनीकरण रद्द करें? आपका प्लान {{date}} तक रहेगा।", resume: "नवीनीकरण फिर शुरू करें",
    cancelled: "नवीनीकरण रद्द हो गया।", resumed: "नवीनीकरण फिर शुरू हो गया।",
  },
  credits: {
    title: "क्रेडिट खरीदें", desc: "उपयोग सीमा पूरी होने पर Work और Npati Code इस्तेमाल करते रहने के लिए क्रेडिट खरीदें या ऑटो-रीलोड चालू करें।",
    freeCannotBuy: "क्रेडिट Pro और Business पर खरीदे जा सकते हैं। ज़्यादा पाने के लिए अपग्रेड करें।", buy: "खरीदें",
    buyWithCard: "{{card}} से खरीदें", buyWithCardConfirm: "{{credits}} क्रेडिट के लिए {{card}} से {{amount}} काटें?",
    bought: "{{credits}} क्रेडिट जोड़े गए।", perThousand: "प्रति 1,000 {{price}}", validDays: "{{days}} दिन मान्य", approxCode: "≈ {{count}} कोड कार्य",
  },
  autoReload: {
    title: "ऑटो-रीलोड", desc: "जब बैलेंस सीमा से नीचे जाता है, तो हम आपके सहेजे गए कार्ड से चुना हुआ पैक खरीदते हैं - मासिक सीमा से कभी ज़्यादा नहीं।",
    enabled: "ऑटो-रीलोड चालू करें", threshold: "जब बैलेंस इससे कम हो (क्रेडिट)", pack: "खरीदने वाला पैक", cap: "मासिक सीमा",
    save: "सहेजें", saved: "ऑटो-रीलोड सेटिंग्स सहेजी गईं।", needsCard: "कार्ड सहेजने के लिए एक बार कार्ड से भुगतान करें, फिर ऑटो-रीलोड चालू कर सकते हैं।",
    disabledReason: "ऑटो-रीलोड बंद कर दिया गया: {{reason}}",
  },
  usage: {
    title: "क्रेडिट", planCredits: "प्लान", bonus: "बोनस", purchased: "खरीदे गए", held: "अभी उपयोग में", debt: "भुगतान बाकी", available: "उपलब्ध",
    used: "प्लान के {{percent}}% क्रेडिट इस्तेमाल हुए", resets: "प्लान क्रेडिट {{date}} को नवीनीकृत होंगे", callsLeft: "≈ आपके सामान्य जैसे {{count}} और अनुरोध",
    warning80: "आपने इस महीने के ज़्यादातर क्रेडिट इस्तेमाल कर लिए हैं।", exhausted: "आपके क्रेडिट खत्म हो गए हैं।", managePlan: "प्लान और क्रेडिट", buyCredits: "क्रेडिट खरीदें",
  },
  history: { title: "भुगतान", empty: "अभी कोई भुगतान नहीं।", date: "तारीख", item: "आइटम", amount: "राशि", status: "स्थिति", refund: "रिफ़ंड" },
  refundPolicy: "मासिक प्लान कभी भी रद्द किए जा सकते हैं और अवधि के अंत तक सक्रिय रहते हैं। रिफ़ंड के लिए सहायता टीम से संपर्क करें।",
  payment: { redirecting: "सुरक्षित भुगतान पेज खुल रहा है…", success: "भुगतान मिल गया। आपका प्लान और क्रेडिट कुछ सेकंड में अपडेट होंगे।", failed: "भुगतान पूरा नहीं हुआ। कोई राशि नहीं काटी गई।" },
  exhausted: {
    title: "क्रेडिट", desc: "उपयोग सीमा पूरी होने पर Work और Npati Code इस्तेमाल करते रहने के लिए क्रेडिट खरीदें या ऑटो-रीलोड चालू करें।",
    descFree: "आपने इस महीने के मुफ़्त क्रेडिट इस्तेमाल कर लिए हैं। Npati मॉडल के साथ जारी रखने के लिए अपग्रेड करें, या अपना मॉडल इस्तेमाल करें।",
    buy: "क्रेडिट खरीदें", autoReload: "ऑटो-रीलोड चालू करें", upgrade: "प्लान अपग्रेड करें", useOwn: "अपना मॉडल इस्तेमाल करें",
    resets: "मुफ़्त क्रेडिट {{date}} को नवीनीकृत होंगे।", close: "बंद करें",
  },
  errors: {
    ALREADY_SUBSCRIBED: "आपके पास यह प्लान पहले से है।", USE_DOWNGRADE: "निचला प्लान मौजूदा अवधि के अंत में शुरू होगा।",
    CREDITS_NOT_AVAILABLE_ON_PLAN: "क्रेडिट Pro और Business पर खरीदे जा सकते हैं।", AUTO_RELOAD_NOT_AVAILABLE_ON_PLAN: "ऑटो-रीलोड Pro और Business पर उपलब्ध है।",
    NO_SAVED_CARD: "कार्ड सहेजने के लिए एक बार कार्ड से भुगतान करें।", CAP_BELOW_PACK_PRICE: "मासिक सीमा कम से कम एक पैक की कीमत जितनी होनी चाहिए।",
    BILLING_UNAVAILABLE: "भुगतान अस्थायी रूप से उपलब्ध नहीं है। बाद में कोशिश करें।", PAYMENT_PROVIDER_UNAVAILABLE: "भुगतान सेवा उपलब्ध नहीं है। बाद में कोशिश करें।",
    default: "कुछ गलत हो गया। फिर से कोशिश करें।",
  },
};
