import type { BillingSchema } from "../schema/billing";

export const billingFr: BillingSchema = {
  settingsCard: { title: "Offres et crédits", desc: "Votre offre Npati, les crédits du mode Auto, les achats et la recharge automatique." },
  source: { platformDesc: "Npati choisit le modèle et paie le fournisseur ; l'usage est décompté des crédits de votre offre.", unavailable: "Npati Auto est temporairement indisponible." },
  limits: { renews: "Renouvellement le {{date}}", codeTooltip: "Cette limite mensuelle s’applique à Npati Code sur le web. Téléchargez l’application de bureau pour utiliser Npati Code en local sans cette limite.", usedPercent: "{{percent}} % utilisé" },
  page: { kicker: "Offres et crédits", title: "Choisissez votre offre Npati", intro: "Les crédits paient les modèles Npati en mode IA Auto. Les modèles connectés avec votre propre clé n'utilisent jamais de crédits.", back: "Retour aux paramètres", loadFailed: "Impossible de charger les offres.", retry: "Réessayer", notConfigured: "Les offres ne sont pas encore disponibles sur cette installation." },
  intervals: { month: "Mensuel", year: "Annuel", yearSave: "−20 %", perMonth: "/mois", perYear: "/an", billedYearly: "{{amount}} facturés par an" },
  plan: {
    current: "Offre actuelle", recommended: "La plus choisie", free: "Gratuit",
    creditsPerMonth: "{{credits}} crédits chaque mois", approxChat: "≈ {{count}} messages de chat", approxCode: "≈ {{count}} tâches Npati Code",
    modelsFast: "Auto · modèle Fast", modelsFastSmart: "Auto · modèles Fast et Smart", requestsPerDay: "{{count}} requêtes par jour",
    parallelRuns: "{{count}} exécutions en parallèle", context: "Jusqu'à {{count}} tokens par requête",
    canBuyCredits: "Achetez des crédits supplémentaires ou activez la recharge automatique", noBuyCredits: "Pas de crédits supplémentaires - passez à l'offre supérieure si besoin",
    ownModels: "Vos propres modèles sans limite de crédits", choose: "Choisir {{plan}}", upgrade: "Passer à {{plan}}",
    switchToYearly: "Passer à l'annuel", downgrade: "Passer à {{plan}}",
    downgradeConfirm: "Passer à {{plan}} à la fin de votre période actuelle le {{date}} ?", downgradeScheduled: "Vous passerez à {{plan}} le {{date}}.",
    unavailable: "Indisponible", monthlyCreditsNote: "Avec les offres annuelles, les crédits sont aussi ajoutés chaque mois.",
  },
  subscription: {
    title: "Votre abonnement", renews: "Se renouvelle le {{date}} pour {{amount}}", ends: "Se termine le {{date}}, puis vous passez à Free",
    pastDue: "Nous n'avons pas pu débiter votre carte. Mettez-la à jour sous 3 jours pour garder votre offre.", scheduled: "Passe à {{plan}} le {{date}}",
    cancel: "Annuler le renouvellement", cancelConfirm: "Annuler le renouvellement ? Vous gardez votre offre jusqu'au {{date}}.", resume: "Reprendre le renouvellement",
    cancelled: "Renouvellement annulé.", resumed: "Renouvellement repris.",
  },
  credits: {
    title: "Acheter des crédits", desc: "Achetez des crédits ou activez la recharge automatique pour continuer à utiliser Work et Npati Code lorsque vous atteignez vos limites.",
    freeCannotBuy: "Les crédits s'achètent avec Pro et Business. Passez à l'offre supérieure pour en avoir plus.", buy: "Acheter",
    buyWithCard: "Acheter avec {{card}}", buyWithCardConfirm: "Débiter {{amount}} sur {{card}} pour {{credits}} crédits ?",
    bought: "{{credits}} crédits ajoutés.", perThousand: "{{price}} les 1 000", validDays: "Valables {{days}} jours", approxCode: "≈ {{count}} tâches de code",
  },
  autoReload: {
    title: "Recharge automatique", desc: "Quand votre solde passe sous le seuil, nous achetons le pack choisi avec votre carte enregistrée - jamais au-delà de votre limite mensuelle.",
    enabled: "Activer la recharge automatique", threshold: "Quand le solde est inférieur à (crédits)", pack: "Pack à acheter", cap: "Limite mensuelle",
    save: "Enregistrer", saved: "Paramètres de recharge enregistrés.", needsCard: "Payez une fois par carte pour l'enregistrer, puis activez la recharge automatique.",
    disabledReason: "La recharge automatique a été désactivée : {{reason}}",
  },
  usage: {
    title: "Crédits", planCredits: "Offre", bonus: "Bonus", purchased: "Achetés", held: "En cours d'utilisation", debt: "À régler", available: "Disponibles",
    used: "{{percent}} % des crédits de l'offre utilisés", resets: "Les crédits de l'offre se renouvellent le {{date}}", callsLeft: "≈ encore {{count}} requêtes comme d'habitude",
    warning80: "Vous avez utilisé la majeure partie des crédits de ce mois.", exhausted: "Vos crédits sont épuisés.", managePlan: "Offres et crédits", buyCredits: "Acheter des crédits",
  },
  history: { title: "Paiements", empty: "Aucun paiement pour l'instant.", date: "Date", item: "Article", amount: "Montant", status: "Statut", refund: "Remboursement" },
  refundPolicy: "Les offres mensuelles peuvent être annulées à tout moment et restent actives jusqu'à la fin de la période. Pour demander un remboursement, contactez le support.",
  payment: { redirecting: "Ouverture de la page de paiement sécurisée…", success: "Paiement reçu. Votre offre et vos crédits seront mis à jour dans quelques secondes.", failed: "Le paiement n'a pas abouti. Aucun montant n'a été débité." },
  exhausted: {
    title: "Crédits", desc: "Achetez des crédits ou activez la recharge automatique pour continuer à utiliser Work et Npati Code lorsque vous atteignez vos limites.",
    descFree: "Vous avez utilisé les crédits gratuits de ce mois. Passez à l'offre supérieure pour continuer avec les modèles Npati, ou utilisez votre propre modèle.",
    buy: "Acheter des crédits", autoReload: "Activer la recharge automatique", upgrade: "Changer d'offre", useOwn: "Utiliser mon propre modèle",
    resets: "Les crédits gratuits se renouvellent le {{date}}.", close: "Fermer",
  },
  errors: {
    ALREADY_SUBSCRIBED: "Vous avez déjà cette offre.", USE_DOWNGRADE: "Une offre inférieure commence à la fin de votre période actuelle.",
    CREDITS_NOT_AVAILABLE_ON_PLAN: "Les crédits s'achètent avec Pro et Business.", AUTO_RELOAD_NOT_AVAILABLE_ON_PLAN: "La recharge automatique est disponible avec Pro et Business.",
    NO_SAVED_CARD: "Payez une fois par carte pour l'enregistrer.", CAP_BELOW_PACK_PRICE: "La limite mensuelle doit être au moins égale au prix d'un pack.",
    BILLING_UNAVAILABLE: "Les paiements sont temporairement indisponibles. Réessayez plus tard.", PAYMENT_PROVIDER_UNAVAILABLE: "Le service de paiement est indisponible. Réessayez plus tard.",
    default: "Un problème est survenu. Réessayez.",
  },
};
