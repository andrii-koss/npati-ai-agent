import type { BillingSchema } from "../../schema/billing";

export const billingNl: BillingSchema = {
  settingsCard: { title: "Abonnementen en credits", desc: "Je NPATI-abonnement, credits voor de Auto-modus, aankopen en automatisch bijladen." },
  source: { platformDesc: "Npati kiest het model en betaalt de provider; het gebruik gaat van je abonnementscredits af.", unavailable: "Npati Auto is tijdelijk niet beschikbaar." },
  limits: { renews: "Vernieuwt op {{date}}", codeTooltip: "Deze maandlimiet geldt voor Npati Code op het web. Download de desktopapp om Npati Code lokaal zonder deze limiet te gebruiken.", usedPercent: "{{percent}}% gebruikt" },
  page: { kicker: "Abonnementen en credits", title: "Kies je NPATI-abonnement", intro: "Credits betalen voor NPATI-modellen in AI-modus Auto. Modellen die je met je eigen sleutel koppelt, gebruiken nooit credits.", back: "Terug naar instellingen", loadFailed: "Abonnementen konden niet worden geladen.", retry: "Opnieuw proberen", notConfigured: "Abonnementen zijn op deze installatie nog niet beschikbaar." },
  intervals: { month: "Maandelijks", year: "Jaarlijks", yearSave: "bespaar 20%", perMonth: "/maand", perYear: "/jaar", billedYearly: "{{amount}} per jaar gefactureerd" },
  plan: {
    current: "Huidig abonnement", recommended: "Populairst", free: "Gratis",
    creditsPerMonth: "{{credits}} credits per maand", approxChat: "≈ {{count}} chatberichten", approxCode: "≈ {{count}} Npati Code-taken",
    modelsFast: "Auto · Fast-model", modelsFastSmart: "Auto · Fast- en Smart-modellen", requestsPerDay: "{{count}} verzoeken per dag",
    parallelRuns: "{{count}} parallelle runs", context: "Tot {{count}} tokens per verzoek",
    canBuyCredits: "Extra credits kopen of automatisch bijladen aanzetten", noBuyCredits: "Geen extra credits - upgrade wanneer je meer nodig hebt",
    ownModels: "Je eigen modellen zonder creditlimiet", choose: "Kies {{plan}}", upgrade: "Upgraden naar {{plan}}",
    switchToYearly: "Overstappen op jaarlijks", downgrade: "Overstappen op {{plan}}",
    downgradeConfirm: "Overstappen op {{plan}} wanneer je huidige periode eindigt op {{date}}?", downgradeScheduled: "Je stapt op {{date}} over op {{plan}}.",
    unavailable: "Niet beschikbaar", monthlyCreditsNote: "Bij jaarabonnementen worden credits ook elke maand toegevoegd.",
  },
  subscription: {
    title: "Je abonnement", renews: "Verlengt op {{date}} voor {{amount}}", ends: "Eindigt op {{date}}, daarna ga je naar Free",
    pastDue: "We konden je kaart niet belasten. Werk hem binnen 3 dagen bij om je abonnement te houden.", scheduled: "Wijzigt naar {{plan}} op {{date}}",
    cancel: "Verlenging opzeggen", cancelConfirm: "Verlenging opzeggen? Je houdt je abonnement tot {{date}}.", resume: "Verlenging hervatten",
    cancelled: "Verlenging opgezegd.", resumed: "Verlenging hervat.",
  },
  credits: {
    title: "Credits kopen", desc: "Koop credits of zet automatisch bijladen aan om Work en Npati Code te blijven gebruiken als je limiet bereikt is.",
    freeCannotBuy: "Credits kun je kopen bij Pro en Business. Upgrade om meer te krijgen.", buy: "Kopen",
    buyWithCard: "Kopen met {{card}}", buyWithCardConfirm: "{{amount}} afschrijven van {{card}} voor {{credits}} credits?",
    bought: "{{credits}} credits toegevoegd.", perThousand: "{{price}} per 1.000", validDays: "{{days}} dagen geldig", approxCode: "≈ {{count}} codetaken",
  },
  autoReload: {
    title: "Automatisch bijladen", desc: "Als je saldo onder de drempel zakt, kopen we het gekozen pakket met je opgeslagen kaart - nooit meer dan je maandlimiet.",
    enabled: "Automatisch bijladen aanzetten", threshold: "Als saldo lager is dan (credits)", pack: "Pakket kopen", cap: "Maandlimiet",
    save: "Opslaan", saved: "Instellingen voor bijladen opgeslagen.", needsCard: "Betaal één keer met een kaart om die op te slaan; daarna kun je automatisch bijladen aanzetten.",
    disabledReason: "Automatisch bijladen is uitgezet: {{reason}}",
  },
  usage: {
    title: "Credits", planCredits: "Abonnement", bonus: "Bonus", purchased: "Gekocht", held: "Nu in gebruik", debt: "Te betalen", available: "Beschikbaar",
    used: "{{percent}}% van de abonnementscredits gebruikt", resets: "Abonnementscredits worden vernieuwd op {{date}}", callsLeft: "≈ nog {{count}} verzoeken zoals gewoonlijk",
    warning80: "Je hebt het grootste deel van de credits van deze maand gebruikt.", exhausted: "Je credits zijn op.", managePlan: "Abonnementen en credits", buyCredits: "Credits kopen",
  },
  history: { title: "Betalingen", empty: "Nog geen betalingen.", date: "Datum", item: "Item", amount: "Bedrag", status: "Status", refund: "Terugbetaling" },
  refundPolicy: "Maandabonnementen zijn altijd opzegbaar en blijven actief tot het einde van de periode. Neem voor een terugbetaling contact op met support.",
  payment: { redirecting: "De beveiligde betaalpagina wordt geopend…", success: "Betaling ontvangen. Je abonnement en credits worden binnen enkele seconden bijgewerkt.", failed: "De betaling is niet gelukt. Er is niets afgeschreven." },
  exhausted: {
    title: "Credits", desc: "Koop credits of zet automatisch bijladen aan om Work en Npati Code te blijven gebruiken als je limiet bereikt is.",
    descFree: "Je hebt de gratis credits van deze maand gebruikt. Upgrade om door te gaan met NPATI-modellen, of gebruik je eigen model.",
    buy: "Credits kopen", autoReload: "Automatisch bijladen aanzetten", upgrade: "Abonnement upgraden", useOwn: "Mijn eigen model gebruiken",
    resets: "Gratis credits worden vernieuwd op {{date}}.", close: "Sluiten",
  },
  errors: {
    ALREADY_SUBSCRIBED: "Je hebt dit abonnement al.", USE_DOWNGRADE: "Een lager abonnement begint aan het einde van je huidige periode.",
    CREDITS_NOT_AVAILABLE_ON_PLAN: "Credits kun je kopen bij Pro en Business.", AUTO_RELOAD_NOT_AVAILABLE_ON_PLAN: "Automatisch bijladen is beschikbaar bij Pro en Business.",
    NO_SAVED_CARD: "Betaal één keer met een kaart om die op te slaan.", CAP_BELOW_PACK_PRICE: "De maandlimiet moet minstens de prijs van één pakket zijn.",
    BILLING_UNAVAILABLE: "Betalingen zijn tijdelijk niet beschikbaar. Probeer het later opnieuw.", PAYMENT_PROVIDER_UNAVAILABLE: "De betaaldienst is niet beschikbaar. Probeer het later opnieuw.",
    default: "Er ging iets mis. Probeer het opnieuw.",
  },
};
