import type { CreatorCabinetSchema } from "../../schema/creators";

export const settingsCardNl = { title: "Creator Program", desc: "Je aanmelding, kanaal, video's, referral-link en beloningen." };

export const cabinetNl: CreatorCabinetSchema = {
  title: "Creator Program",
  intro: "Je aanmelding, kanaal, video's, referral-link en beloningen op één plek.",
  tabsLabel: "Onderdelen van het Creator Program",
  tabs: { overview: "Overzicht", content: "Content", referrals: "Referrals", rewards: "Beloningen" },
  empty: "Hier staat nog niets.",
  states: {
    pending: "Je aanmelding wordt beoordeeld. Voordelen beginnen pas nadat een mens haar heeft goedgekeurd.",
    rejected: "Je aanmelding is niet goedgekeurd.", withdrawn: "Je hebt je aanmelding ingetrokken.", approved: "Je aanmelding is goedgekeurd.",
    active: "Je bent een actieve partner van het Creator Program.",
    expired: "Je partnerschap is beëindigd. Voordelen en de referral-link staan uit.",
    suspended: "Je partnerschap is opgeschort. Voordelen en de referral-link zijn gepauzeerd.",
  },
  withdraw: "Aanmelding intrekken", withdrawConfirm: "Je aanmelding intrekken? Je kunt je later opnieuw aanmelden.", withdrawn: "Je aanmelding is ingetrokken.",
  applyAgain: "Opnieuw aanmelden", reapplyAfter: "Je kunt je na {{date}} opnieuw aanmelden.",
  overview: {
    status: "Status", channel: "Kanaal", noChannel: "Nog geen kanaal gekoppeld.", connectChannel: "YouTube-kanaal koppelen",
    access: "Maker-toegang", accessUntil: "Tot {{date}}, nog {{days}} dagen", accessLongTerm: "Langdurige maker-toegang",
    noAccess: "Nog geen Pro. Die begint na goedkeuring en een geverifieerd kanaal.",
    plan: "Abonnement en limieten", credits: "{{available}} credits beschikbaar, {{monthly}} per maand",
    daily: "{{used}} van {{limit}} AI-verzoeken vandaag", codeRuns: "{{used}} van {{limit}} sandbox-runs van Npati Code deze maand",
    limitsUnavailable: "De limieten van het abonnement zijn nu niet beschikbaar.", nextSteps: "Volgende stappen",
    steps: {
      connect: "Koppel je YouTube-kanaal zodat we het kunnen verifiëren.",
      wait: "Wacht op de beoordeling. We mailen je zodra een mens je aanmelding heeft bekeken.",
      publish: "Publiceer een eerlijke video over Npati Agent, vermeld de voordelen en voeg de link toe onder Content.",
      share: "Zet je referral-link uit Referrals in de beschrijving van je video.",
      reapply: "Je kunt een nieuwe aanmelding sturen zodra dat mag.",
      renew: "Neem contact op met Npati als je het partnerschap wilt voortzetten.",
    },
    channelStates: { meets_criteria: "Voldoet aan de criteria", below_criteria: "Onder de criteria", manual_review: "Handmatige controle", pending: "Wordt gecontroleerd", unavailable: "Niet beschikbaar" },
  },
  content: {
    title: "Video, short of post toevoegen", intro: "Iets gemaakt over Npati Agent? Voeg de link toe: een YouTube-video, een short (TikTok, Reels, YouTube Shorts) of een post (LinkedIn, X, Facebook, Instagram). Ons team controleert het. Na goedkeuring verschijnt het op ai.npati.com in de sectie „Video’s” en wordt je Pro verlengd: een video met {{video}} dagen, een short of post met {{short}} dagen. Door de link toe te voegen sta je ons toe het daar te tonen.",
    url: "Link naar video, short of post", urlHint: "Bijvoorbeeld https://www.youtube.com/watch?v=…, https://www.tiktok.com/@name/video/… of https://www.linkedin.com/posts/…", submit: "Toevoegen", submitting: "Toevoegen",
    submitted: "Toegevoegd. Een mens controleert het.", remove: "Verwijderen", removeConfirm: "Deze link verwijderen? Hij verdwijnt van de Npati-homepage. De limiet van 30 dagen voor dit platform telt nog vanaf de dag van toevoegen.", removedNotice: "Verwijderd.", limitNote: "Eén link per platform (YouTube, TikTok, Instagram, Facebook, LinkedIn, X) per 30 dagen.", disabledNoChannel: "Koppel en verifieer eerst je YouTube-kanaal.",
    disabledNoYoutube: "Videocontroles zijn nog niet beschikbaar.", disabledNotActive: "Je kunt video’s toevoegen zodra je aanvraag is goedgekeurd.",
    list: "Je video’s, shorts en posts", empty: "Nog geen video's toegevoegd.",
    statuses: { submitted: "Ingediend", removed: "Verwijderd", pending_review: "In beoordeling", approved: "Goedgekeurd", rejected: "Niet goedgekeurd", unavailable: "Niet beschikbaar" },
    published: "Gepubliceerd op {{date}}", views: "{{count}} weergaven", checked: "Laatst gecontroleerd op {{date}}", notChecked: "Nog niet gecontroleerd", reason: "Reden: {{reason}}",
    errors: {
      INVALID_VIDEO_URL: "Vul de link in naar een video, short of post op YouTube, TikTok, Instagram, Facebook, LinkedIn of X.", PUBLICATION_LIMIT: "Je kunt per platform één link per 30 dagen toevoegen. De volgende vanaf {{date}}.", ALREADY_SUBMITTED: "Deze video is al toegevoegd.",
      VIDEO_NOT_FROM_YOUR_CHANNEL: "Deze video komt niet van je geverifieerde kanaal.", VIDEO_NOT_PUBLIC: "De video moet openbaar zijn.",
      VIDEO_NOT_FOUND: "Deze video is niet gevonden of is niet openbaar.", NO_VERIFIED_CHANNEL: "Koppel en verifieer eerst je YouTube-kanaal.",
      YOUTUBE_NOT_CONFIGURED: "Videocontroles zijn nog niet beschikbaar.", RATE_LIMITED: "Te veel video's vandaag. Probeer het morgen opnieuw.",
      generic: "De video kon niet worden toegevoegd. Probeer het opnieuw.",
    },
  },
  referrals: {
    title: "Je referral-link", link: "Referral-link", copy: "Link kopiëren", copied: "Link gekopieerd",
    copyFailed: "Kopiëren is mislukt. Selecteer de link en kopieer hem handmatig.", noLink: "Je referral-link verschijnt zodra je partnerschap actief is.",
    clicks: "Klikken", registrations: "Aanmeldingen", paying: "Betalende klanten", scope: "Npati AI Agent, vanaf het begin",
  },
  rewards: {
    trialTitle: "Pro", noTrial: "Nog geen Pro.", extensionsTitle: "Pro-dagen voor je video’s en posts", extensionsNote: "Elke goedgekeurde video geeft {{video}} dagen Pro, elke short of post {{short}} dagen, ook als Pro al is afgelopen. Pro loopt nooit meer dan {{max}} dagen vooruit, dus een link kan minder dagen geven. Zonder nieuwe links eindigt Pro op de datum hierboven en gaat je account terug naar Free.", noExtensions: "Nog geen verlengingen.",
    extension: "Pro +{{days}} dagen → tot {{date}}", kinds: { video: "Video goedgekeurd", short_post: "Short of post goedgekeurd", manual: "Toegevoegd door Npati" },
    commissionsTitle: "Commissies", totals: { pending: "Vastgehouden", available: "Wacht op uitbetaling", paid: "Uitbetaald", reversed: "Teruggedraaid" },
    none: "Nog geen commissies.",
    payoutNote: "Commissies worden tijdens de terugbetalingsperiode vastgehouden en daarna als AI-credits op je Npati Agent-saldo uitbetaald tegen het factuurtarief. Terugbetalingen en chargebacks annuleren ze.",
    holdUntil: "Vastgehouden tot {{date}}", credits: "{{count}} credits",
    statuses: { pending: "Vastgehouden", available: "Wacht op uitbetaling", paid: "Uitbetaald", reversed: "Teruggedraaid", rejected: "Afgewezen" },
  },
};
