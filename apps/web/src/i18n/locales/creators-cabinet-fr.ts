import type { CreatorCabinetSchema } from "../schema/creators";

export const settingsCardFr = { title: "Creator Program", desc: "Votre candidature, votre chaîne, vos vidéos, votre lien de parrainage et vos récompenses." };

export const cabinetFr: CreatorCabinetSchema = {
  title: "Creator Program",
  intro: "Votre candidature, votre chaîne, vos vidéos, votre lien de parrainage et vos récompenses au même endroit.",
  tabsLabel: "Sections du Creator Program",
  tabs: { overview: "Aperçu", content: "Contenu", referrals: "Parrainage", rewards: "Récompenses" },
  empty: "Rien pour l'instant.",
  states: {
    pending: "Votre candidature est en cours d'examen. Les avantages ne commencent qu'après l'approbation par une personne.",
    rejected: "Votre candidature n'a pas été approuvée.", withdrawn: "Vous avez retiré votre candidature.", approved: "Votre candidature est approuvée.",
    active: "Vous êtes un partenaire actif du Creator Program.",
    expired: "Votre partenariat est terminé. Les avantages et le lien de parrainage sont désactivés.",
    suspended: "Votre partenariat est suspendu. Les avantages et le lien de parrainage sont en pause.",
  },
  withdraw: "Retirer la candidature", withdrawConfirm: "Retirer votre candidature ? Vous pourrez candidater à nouveau plus tard.", withdrawn: "Votre candidature a été retirée.",
  applyAgain: "Candidater à nouveau", reapplyAfter: "Vous pourrez candidater à nouveau après le {{date}}.",
  overview: {
    status: "Statut", channel: "Chaîne", noChannel: "Aucune chaîne connectée pour l'instant.", connectChannel: "Connecter la chaîne YouTube",
    access: "Accès créateur", accessUntil: "Jusqu'au {{date}}, {{days}} jours restants", accessLongTerm: "Accès créateur de longue durée",
    noAccess: "Pas encore de Pro. Il commence dès qu'une personne approuve votre candidature.",
    plan: "Forfait et limites", credits: "{{available}} crédits disponibles, {{monthly}} par mois",
    daily: "{{used}} requêtes IA sur {{limit}} aujourd'hui", codeRuns: "{{used}} exécutions sur {{limit}} dans le bac à sable Npati Code ce mois-ci",
    limitsUnavailable: "Les limites du forfait ne sont pas disponibles pour le moment.", nextSteps: "Prochaines étapes",
    steps: {
      connect: "Connectez votre chaîne YouTube pour que nous puissions la vérifier.",
      wait: "Attendez l'examen. Nous vous écrirons quand une personne aura consulté votre candidature.",
      publish: "Publiez une vidéo honnête sur Npati Agent, signalez les avantages reçus, puis ajoutez son lien dans Contenu.",
      share: "Ajoutez votre lien de parrainage (onglet Parrainage) dans la description de la vidéo.",
      reapply: "Vous pourrez envoyer une nouvelle candidature lorsque ce sera permis.",
      renew: "Contactez Npati si vous souhaitez poursuivre le partenariat.",
    },
    channelStates: { meets_criteria: "Répond aux critères", below_criteria: "En dessous des critères", manual_review: "Examen manuel", pending: "En cours de vérification", unavailable: "Indisponible" },
  },
  content: {
    title: "Ajouter une vidéo, un short ou une publication", intro: "Vous avez créé quelque chose sur Npati Agent ? Ajoutez le lien : une vidéo YouTube, un short (TikTok, Reels, YouTube Shorts) ou une publication (LinkedIn, X, Facebook, Instagram). Notre équipe le vérifie. Une fois approuvé, il apparaît sur ai.npati.com dans la section « Vidéos » et votre Pro est prolongé : une vidéo de {{video}} jours, un short ou une publication de {{short}} jours. En ajoutant le lien, vous nous autorisez à l'y afficher.",
    url: "Lien de la vidéo, du short ou de la publication", urlHint: "Par exemple https://www.youtube.com/watch?v=…, https://www.tiktok.com/@name/video/… ou https://www.linkedin.com/posts/…", submit: "Ajouter", submitting: "Ajout",
    submitted: "Ajouté. Une personne va le vérifier.", remove: "Retirer", removeConfirm: "Retirer ce lien ? Il disparaît de la page d'accueil de Npati. La limite de 30 jours pour cette plateforme compte toujours depuis son ajout.", removedNotice: "Retiré.", limitNote: "Un lien par plateforme (YouTube, TikTok, Instagram, Facebook, LinkedIn, X) tous les 30 jours.", disabledNoChannel: "Connectez et vérifiez d'abord votre chaîne YouTube.",
    disabledNoYoutube: "La vérification des vidéos n'est pas encore disponible.", disabledNotActive: "Vous pourrez ajouter des vidéos une fois votre candidature approuvée.",
    list: "Vos vidéos", empty: "Aucune vidéo ajoutée pour l'instant.",
    statuses: { submitted: "Envoyée", removed: "Retiré", pending_review: "En examen", approved: "Approuvée", rejected: "Non approuvée", unavailable: "Indisponible" },
    published: "Publiée le {{date}}", views: "{{count}} vues", checked: "Dernière vérification le {{date}}", notChecked: "Pas encore vérifiée", reason: "Motif : {{reason}}",
    errors: {
      INVALID_VIDEO_URL: "Saisissez le lien d'une vidéo, d'un short ou d'une publication sur YouTube, TikTok, Instagram, Facebook, LinkedIn ou X.", PUBLICATION_LIMIT: "Vous pouvez ajouter un lien par plateforme tous les 30 jours. Le prochain à partir du {{date}}.", ALREADY_SUBMITTED: "Cette vidéo a déjà été ajoutée.",
      VIDEO_NOT_FROM_YOUR_CHANNEL: "Cette vidéo ne provient pas de votre chaîne vérifiée.", VIDEO_NOT_PUBLIC: "La vidéo doit être publique.",
      VIDEO_NOT_FOUND: "La vidéo est introuvable ou n'est pas publique.", NO_VERIFIED_CHANNEL: "Connectez et vérifiez d'abord votre chaîne YouTube.",
      YOUTUBE_NOT_CONFIGURED: "La vérification des vidéos n'est pas encore disponible.", RATE_LIMITED: "Trop de vidéos aujourd'hui. Réessayez demain.",
      generic: "La vidéo n'a pas pu être ajoutée. Réessayez.",
    },
  },
  referrals: {
    title: "Votre lien de parrainage", link: "Lien de parrainage", copy: "Copier le lien", copied: "Lien copié",
    copyFailed: "Impossible de copier. Sélectionnez le lien et copiez-le manuellement.", noLink: "Votre lien de parrainage apparaît lorsque votre partenariat est actif.",
    clicks: "Clics", registrations: "Inscriptions", paying: "Clients payants", scope: "Npati AI Agent, depuis le début",
  },
  rewards: {
    trialTitle: "Pro", noTrial: "Pas encore de Pro.", extensionsTitle: "Jours de Pro gagnés par vos vidéos et publications", extensionsNote: "Chaque vidéo approuvée ajoute {{video}} jours de Pro, chaque short ou publication {{short}} jours, même si Pro est terminé. Pro ne dépasse jamais {{max}} jours à l'avance, un lien peut donc ajouter moins de jours. Sans nouveau lien, Pro se termine à la date ci-dessus et votre compte repasse en Free.", noExtensions: "Pas encore de prolongation.",
    extension: "Pro +{{days}} jours → jusqu'au {{date}}", kinds: { video: "Vidéo approuvée", short_post: "Short ou publication approuvé", manual: "Ajouté par Npati" },
    commissionsTitle: "Commissions", totals: { pending: "En attente", available: "En attente de versement", paid: "Versées", reversed: "Annulées" },
    none: "Pas encore de commission.",
    payoutNote: "Les commissions sont retenues pendant la période de remboursement, puis versées en crédits IA sur votre solde Npati Agent au taux de facturation. Les remboursements et rétrofacturations les annulent.",
    holdUntil: "Retenue jusqu'au {{date}}", credits: "{{count}} crédits",
    statuses: { pending: "En attente", available: "En attente de versement", paid: "Versée", reversed: "Annulée", rejected: "Refusée" },
  },
};
