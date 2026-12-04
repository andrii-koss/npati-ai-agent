import type { CreatorCabinetSchema } from "../schema/creators";

export const settingsCardIt = { title: "Creator Program", desc: "La tua candidatura, il canale, i video, il link di invito e le ricompense." };

export const cabinetIt: CreatorCabinetSchema = {
  title: "Creator Program",
  intro: "La tua candidatura, il canale, i video, il link di invito e le ricompense in un unico posto.",
  tabsLabel: "Sezioni del Creator Program",
  tabs: { overview: "Panoramica", content: "Contenuti", referrals: "Inviti", rewards: "Ricompense" },
  empty: "Qui non c'è ancora nulla.",
  states: {
    pending: "La tua candidatura è in esame. I vantaggi iniziano solo dopo l'approvazione di una persona.",
    rejected: "La tua candidatura non è stata approvata.", withdrawn: "Hai ritirato la candidatura.", approved: "La tua candidatura è approvata.",
    active: "Sei un partner attivo del Creator Program.",
    expired: "La tua partnership è terminata. Vantaggi e link di invito sono disattivati.",
    suspended: "La tua partnership è sospesa. Vantaggi e link di invito sono in pausa.",
  },
  withdraw: "Ritira candidatura", withdrawConfirm: "Ritirare la candidatura? Potrai candidarti di nuovo in seguito.", withdrawn: "La candidatura è stata ritirata.",
  applyAgain: "Candidati di nuovo", reapplyAfter: "Potrai candidarti di nuovo dopo il {{date}}.",
  overview: {
    status: "Stato", channel: "Canale", noChannel: "Nessun canale ancora collegato.", connectChannel: "Collega il canale YouTube",
    access: "Accesso creator", accessUntil: "Fino al {{date}}, mancano {{days}} giorni", accessLongTerm: "Accesso creator a lungo termine",
    noAccess: "Ancora nessun Pro. Inizia quando una persona approva la tua candidatura.",
    plan: "Piano e limiti", credits: "{{available}} crediti disponibili, {{monthly}} al mese",
    daily: "{{used}} richieste IA su {{limit}} oggi", codeRuns: "{{used}} esecuzioni su {{limit}} nella sandbox di Npati Code questo mese",
    limitsUnavailable: "I limiti del piano non sono disponibili al momento.", nextSteps: "Prossimi passi",
    steps: {
      connect: "Collega il tuo canale YouTube per permetterci di verificarlo.",
      wait: "Attendi l'esame. Ti scriveremo quando una persona avrà visto la tua candidatura.",
      publish: "Pubblica un video onesto su Npati Agent, indica i vantaggi ricevuti e aggiungi il link in Contenuti.",
      share: "Inserisci il link di invito della sezione Inviti nella descrizione del video.",
      reapply: "Potrai inviare una nuova candidatura quando sarà consentito.",
      renew: "Contatta Npati se vuoi proseguire la partnership.",
    },
    channelStates: { meets_criteria: "Soddisfa i criteri", below_criteria: "Sotto i criteri", manual_review: "Revisione manuale", pending: "In verifica", unavailable: "Non disponibile" },
  },
  content: {
    title: "Aggiungi un video, uno short o un post", intro: "Hai realizzato qualcosa su Npati Agent? Aggiungi il link: un video YouTube, uno short (TikTok, Reels, YouTube Shorts) o un post (LinkedIn, X, Facebook, Instagram). Il nostro team lo controlla. Una volta approvato, compare su ai.npati.com nella sezione «Video» e il tuo Pro viene esteso: un video di {{video}} giorni, uno short o un post di {{short}} giorni. Aggiungendo il link ci permetti di mostrarlo lì.",
    url: "Link del video, dello short o del post", urlHint: "Ad esempio https://www.youtube.com/watch?v=…, https://www.tiktok.com/@name/video/… o https://www.linkedin.com/posts/…", submit: "Aggiungi", submitting: "Aggiunta in corso",
    submitted: "Aggiunto. Una persona lo controllerà.", remove: "Rimuovi", removeConfirm: "Rimuovere questo link? Scompare dalla home page di Npati. Il limite di 30 giorni per questa piattaforma conta comunque dal giorno in cui lo hai aggiunto.", removedNotice: "Rimosso.", limitNote: "Un link per piattaforma (YouTube, TikTok, Instagram, Facebook, LinkedIn, X) ogni 30 giorni.", disabledNoChannel: "Collega e verifica prima il tuo canale YouTube.",
    disabledNoYoutube: "La verifica dei video non è ancora disponibile.", disabledNotActive: "Potrai aggiungere video quando la candidatura sarà approvata.",
    list: "I tuoi video", empty: "Nessun video ancora aggiunto.",
    statuses: { submitted: "Inviato", removed: "Rimosso", pending_review: "In esame", approved: "Approvato", rejected: "Non approvato", unavailable: "Non disponibile" },
    published: "Pubblicato il {{date}}", views: "{{count}} visualizzazioni", checked: "Ultimo controllo il {{date}}", notChecked: "Non ancora controllato", reason: "Motivo: {{reason}}",
    errors: {
      INVALID_VIDEO_URL: "Inserisci il link di un video, uno short o un post su YouTube, TikTok, Instagram, Facebook, LinkedIn o X.", PUBLICATION_LIMIT: "Puoi aggiungere un link per piattaforma ogni 30 giorni. Il prossimo dal {{date}}.", ALREADY_SUBMITTED: "Questo video è già stato aggiunto.",
      VIDEO_NOT_FROM_YOUR_CHANNEL: "Questo video non è del tuo canale verificato.", VIDEO_NOT_PUBLIC: "Il video deve essere pubblico.",
      VIDEO_NOT_FOUND: "Il video non è stato trovato o non è pubblico.", NO_VERIFIED_CHANNEL: "Collega e verifica prima il tuo canale YouTube.",
      YOUTUBE_NOT_CONFIGURED: "La verifica dei video non è ancora disponibile.", RATE_LIMITED: "Troppi video oggi. Riprova domani.",
      generic: "Impossibile aggiungere il video. Riprova.",
    },
  },
  referrals: {
    title: "Il tuo link di invito", link: "Link di invito", copy: "Copia link", copied: "Link copiato",
    copyFailed: "Impossibile copiare. Seleziona il link e copialo a mano.", noLink: "Il tuo link di invito compare quando la partnership è attiva.",
    clicks: "Clic", registrations: "Registrazioni", paying: "Clienti paganti", scope: "Npati AI Agent, dall'inizio",
  },
  rewards: {
    trialTitle: "Pro", noTrial: "Ancora nessun Pro.", extensionsTitle: "Giorni di Pro dai tuoi video e post", extensionsNote: "Ogni video approvato aggiunge {{video}} giorni di Pro, ogni short o post {{short}} giorni, anche dopo la fine di Pro. Pro non va mai oltre {{max}} giorni in avanti, quindi un link può aggiungere meno giorni. Senza nuovi link Pro termina alla data indicata sopra e l'account torna Free.", noExtensions: "Ancora nessuna estensione.",
    extension: "Pro +{{days}} giorni → fino al {{date}}", kinds: { video: "Video approvato", short_post: "Short o post approvato", manual: "Aggiunto da Npati" },
    commissionsTitle: "Commissioni", totals: { pending: "Trattenute", available: "In attesa di pagamento", paid: "Pagate", reversed: "Stornate" },
    none: "Ancora nessuna commissione.",
    payoutNote: "Le commissioni sono trattenute per il periodo di rimborso, poi pagate come crediti IA sul saldo di Npati Agent al tasso di fatturazione. Rimborsi e chargeback le annullano.",
    holdUntil: "Trattenuta fino al {{date}}", credits: "{{count}} crediti",
    statuses: { pending: "Trattenuta", available: "In attesa di pagamento", paid: "Pagata", reversed: "Stornata", rejected: "Rifiutata" },
  },
};
