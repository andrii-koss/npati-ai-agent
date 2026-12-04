import type { CreatorCabinetSchema } from "../../schema/creators";

export const settingsCardHi = { title: "Creator Program", desc: "आपका आवेदन, चैनल, वीडियो, रेफ़रल लिंक और इनाम।" };

export const cabinetHi: CreatorCabinetSchema = {
  title: "Creator Program",
  intro: "आपका आवेदन, चैनल, वीडियो, रेफ़रल लिंक और इनाम एक ही जगह।",
  tabsLabel: "Creator Program के हिस्से",
  tabs: { overview: "सारांश", content: "कॉन्टेंट", referrals: "रेफ़रल", rewards: "इनाम" },
  empty: "यहाँ अभी कुछ नहीं है।",
  states: {
    pending: "आपका आवेदन समीक्षा में है। लाभ केवल किसी व्यक्ति की स्वीकृति के बाद शुरू होते हैं।",
    rejected: "आपका आवेदन स्वीकृत नहीं हुआ।", withdrawn: "आपने अपना आवेदन वापस ले लिया।", approved: "आपका आवेदन स्वीकृत हो गया।",
    active: "आप Creator Program के सक्रिय पार्टनर हैं।",
    expired: "आपकी पार्टनरशिप समाप्त हो गई है। लाभ और रेफ़रल लिंक बंद हैं।",
    suspended: "आपकी पार्टनरशिप निलंबित है। लाभ और रेफ़रल लिंक रुके हुए हैं।",
  },
  withdraw: "आवेदन वापस लें", withdrawConfirm: "आवेदन वापस लेना है? आप बाद में फिर से आवेदन कर सकते हैं।", withdrawn: "आपका आवेदन वापस ले लिया गया।",
  applyAgain: "फिर से आवेदन करें", reapplyAfter: "आप {{date}} के बाद फिर से आवेदन कर सकते हैं।",
  overview: {
    status: "स्थिति", channel: "चैनल", noChannel: "अभी कोई चैनल कनेक्ट नहीं है।", connectChannel: "YouTube चैनल कनेक्ट करें",
    access: "क्रिएटर पहुँच", accessUntil: "{{date}} तक, {{days}} दिन बाकी", accessLongTerm: "दीर्घकालिक क्रिएटर पहुँच",
    noAccess: "अभी कोई Pro नहीं है। यह स्वीकृति और सत्यापित चैनल के बाद शुरू होता है।",
    plan: "प्लान और सीमाएँ", credits: "{{available}} क्रेडिट उपलब्ध, हर महीने {{monthly}}",
    daily: "आज {{limit}} में से {{used}} AI अनुरोध", codeRuns: "इस महीने {{limit}} में से {{used}} Npati Code सैंडबॉक्स रन",
    limitsUnavailable: "प्लान की सीमाएँ अभी उपलब्ध नहीं हैं।", nextSteps: "अगले कदम",
    steps: {
      connect: "अपना YouTube चैनल कनेक्ट करें ताकि हम उसे सत्यापित कर सकें।",
      wait: "समीक्षा की प्रतीक्षा करें। किसी व्यक्ति के देख लेने पर हम आपको ईमेल करेंगे।",
      publish: "Npati Agent के बारे में ईमानदार वीडियो प्रकाशित करें, मिले लाभों का खुलासा करें और उसका लिंक कॉन्टेंट में जोड़ें।",
      share: "रेफ़रल से अपना रेफ़रल लिंक वीडियो के विवरण में डालें।",
      reapply: "अनुमति मिलने पर आप नया आवेदन भेज सकते हैं।",
      renew: "पार्टनरशिप जारी रखनी हो तो Npati से संपर्क करें।",
    },
    channelStates: { meets_criteria: "मानदंड पूरे करता है", below_criteria: "मानदंड से कम", manual_review: "मैन्युअल समीक्षा", pending: "जाँच जारी", unavailable: "उपलब्ध नहीं" },
  },
  content: {
    title: "वीडियो, शॉर्ट या पोस्ट जोड़ें", intro: "Npati Agent के बारे में कुछ बनाया? लिंक जोड़ें: YouTube वीडियो, शॉर्ट (TikTok, Reels, YouTube Shorts) या पोस्ट (LinkedIn, X, Facebook, Instagram)। हमारी टीम इसे जांचेगी। मंज़ूरी के बाद यह ai.npati.com पर «Videos» सेक्शन में दिखेगा और आपका Pro बढ़ जाएगा: वीडियो पर {{video}} दिन, शॉर्ट या पोस्ट पर {{short}} दिन। लिंक जोड़कर आप हमें इसे वहां दिखाने की अनुमति देते हैं।",
    url: "वीडियो, शॉर्ट या पोस्ट का लिंक", urlHint: "उदाहरण https://www.youtube.com/watch?v=…, https://www.tiktok.com/@name/video/… या https://www.linkedin.com/posts/…", submit: "जोड़ें", submitting: "जोड़ा जा रहा है",
    submitted: "जोड़ दिया गया। एक व्यक्ति इसे जांचेगा।", remove: "हटाएं", removeConfirm: "यह लिंक हटाएं? यह Npati होम पेज से हट जाएगा। इस प्लेटफ़ॉर्म की 30 दिन की सीमा जोड़ने के दिन से गिनी जाती रहेगी।", removedNotice: "हटा दिया गया।", limitNote: "हर प्लेटफ़ॉर्म (YouTube, TikTok, Instagram, Facebook, LinkedIn, X) पर 30 दिन में एक लिंक।", disabledNoChannel: "पहले अपना YouTube चैनल कनेक्ट और सत्यापित करें।",
    disabledNoYoutube: "वीडियो की जाँच अभी उपलब्ध नहीं है।", disabledNotActive: "आवेदन मंज़ूर होने के बाद आप वीडियो जोड़ सकते हैं।",
    list: "आपके वीडियो, शॉर्ट और पोस्ट", empty: "अभी तक कोई वीडियो नहीं जोड़ा गया।",
    statuses: { submitted: "भेजा गया", removed: "हटाया गया", pending_review: "समीक्षा में", approved: "स्वीकृत", rejected: "स्वीकृत नहीं", unavailable: "उपलब्ध नहीं" },
    published: "{{date}} को प्रकाशित", views: "{{count}} व्यू", checked: "आख़िरी जाँच {{date}}", notChecked: "अभी जाँच नहीं हुई", reason: "कारण: {{reason}}",
    errors: {
      INVALID_VIDEO_URL: "YouTube, TikTok, Instagram, Facebook, LinkedIn या X पर किसी वीडियो, शॉर्ट या पोस्ट का लिंक दर्ज करें।", PUBLICATION_LIMIT: "आप हर प्लेटफ़ॉर्म पर 30 दिन में एक लिंक जोड़ सकते हैं। अगला {{date}} से।", ALREADY_SUBMITTED: "यह वीडियो पहले ही जोड़ा जा चुका है।",
      VIDEO_NOT_FROM_YOUR_CHANNEL: "यह वीडियो आपके सत्यापित चैनल का नहीं है।", VIDEO_NOT_PUBLIC: "वीडियो सार्वजनिक होना चाहिए।",
      VIDEO_NOT_FOUND: "वीडियो नहीं मिला या सार्वजनिक नहीं है।", NO_VERIFIED_CHANNEL: "पहले अपना YouTube चैनल कनेक्ट और सत्यापित करें।",
      YOUTUBE_NOT_CONFIGURED: "वीडियो की जाँच अभी उपलब्ध नहीं है।", RATE_LIMITED: "आज बहुत अधिक वीडियो जोड़े गए। कल फिर कोशिश करें।",
      generic: "वीडियो नहीं जोड़ा जा सका। फिर से कोशिश करें।",
    },
  },
  referrals: {
    title: "आपका रेफ़रल लिंक", link: "रेफ़रल लिंक", copy: "लिंक कॉपी करें", copied: "लिंक कॉपी हो गया",
    copyFailed: "कॉपी नहीं हो सका। लिंक चुनकर ख़ुद कॉपी करें।", noLink: "पार्टनरशिप सक्रिय होने पर आपका रेफ़रल लिंक दिखेगा।",
    clicks: "क्लिक", registrations: "साइन-अप", paying: "भुगतान करने वाले ग्राहक", scope: "Npati AI Agent, शुरू से अब तक",
  },
  rewards: {
    trialTitle: "Pro", noTrial: "अभी कोई Pro नहीं है।", extensionsTitle: "आपके वीडियो और पोस्ट के लिए Pro के दिन", extensionsNote: "हर मंज़ूर वीडियो {{video}} दिन Pro जोड़ता है, हर शॉर्ट या पोस्ट {{short}} दिन, Pro खत्म होने के बाद भी। Pro कभी भी {{max}} दिन से आगे नहीं जाता, इसलिए कोई लिंक कम दिन जोड़ सकता है। नए लिंक के बिना Pro ऊपर लिखी तारीख को खत्म होगा और खाता Free पर लौट आएगा।", noExtensions: "अभी कोई अवधि नहीं बढ़ाई गई।",
    extension: "Pro +{{days}} दिन → {{date}} तक", kinds: { video: "वीडियो मंज़ूर", short_post: "शॉर्ट या पोस्ट मंज़ूर", manual: "Npati द्वारा जोड़ा गया" },
    commissionsTitle: "कमीशन", totals: { pending: "रोका गया", available: "भुगतान की प्रतीक्षा", paid: "भुगतान हुआ", reversed: "रद्द" },
    none: "अभी कोई कमीशन नहीं है।",
    payoutNote: "रिफ़ंड अवधि तक कमीशन रोके जाते हैं, फिर बिलिंग दर पर आपके Npati Agent बैलेंस में AI क्रेडिट के रूप में दिए जाते हैं। रिफ़ंड और चार्जबैक उन्हें रद्द कर देते हैं।",
    holdUntil: "{{date}} तक रोका गया", credits: "{{count}} क्रेडिट",
    statuses: { pending: "रोका गया", available: "भुगतान की प्रतीक्षा", paid: "भुगतान हुआ", reversed: "रद्द", rejected: "अस्वीकृत" },
  },
};
