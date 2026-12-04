import type { BillingSchema } from "../schema/billing";

export const billingDe: BillingSchema = {
  settingsCard: { title: "Tarife und Credits", desc: "Ihr NPATI-Tarif, Credits für den Auto-Modus, Käufe und automatisches Aufladen." },
  source: { platformDesc: "Npati wählt das Modell und bezahlt den Anbieter; die Nutzung wird von Ihren Tarif-Credits abgezogen.", unavailable: "Npati Auto ist vorübergehend nicht verfügbar." },
  limits: { renews: "Erneuert sich am {{date}}", codeTooltip: "Dieses Monatslimit gilt für Npati Code im Browser. Lade die Desktop-App herunter, um Npati Code lokal ohne dieses Weblimit zu nutzen.", usedPercent: "{{percent}} % genutzt" },
  page: { kicker: "Tarife und Credits", title: "Wählen Sie Ihren NPATI-Tarif", intro: "Credits bezahlen NPATI-Modelle im KI-Modus Auto. Modelle, die Sie mit Ihrem eigenen Schlüssel verbinden, verbrauchen nie Credits.", back: "Zurück zu den Einstellungen", loadFailed: "Tarife konnten nicht geladen werden.", retry: "Erneut versuchen", notConfigured: "Tarife sind in dieser Installation noch nicht verfügbar." },
  intervals: { month: "Monatlich", year: "Jährlich", yearSave: "20 % sparen", perMonth: "/Monat", perYear: "/Jahr", billedYearly: "{{amount}} jährlich abgerechnet" },
  plan: {
    current: "Aktueller Tarif", recommended: "Am beliebtesten", free: "Kostenlos",
    creditsPerMonth: "{{credits}} Credits jeden Monat", approxChat: "≈ {{count}} Chatnachrichten", approxCode: "≈ {{count}} Npati-Code-Aufgaben",
    modelsFast: "Auto · Fast-Modell", modelsFastSmart: "Auto · Fast- und Smart-Modelle", requestsPerDay: "{{count}} Anfragen pro Tag",
    parallelRuns: "{{count}} parallele Läufe", context: "Bis zu {{count}} Tokens pro Anfrage",
    canBuyCredits: "Zusätzliche Credits kaufen oder automatisches Aufladen aktivieren", noBuyCredits: "Keine Zusatz-Credits - upgraden Sie, wenn Sie mehr brauchen",
    ownModels: "Eigene Modelle ohne Credit-Limit", choose: "{{plan}} wählen", upgrade: "Auf {{plan}} upgraden",
    switchToYearly: "Zu jährlich wechseln", downgrade: "Zu {{plan}} wechseln",
    downgradeConfirm: "Zu {{plan}} wechseln, wenn Ihr aktueller Zeitraum am {{date}} endet?", downgradeScheduled: "Sie wechseln am {{date}} zu {{plan}}.",
    unavailable: "Nicht verfügbar", monthlyCreditsNote: "Auch bei Jahrestarifen werden Credits jeden Monat gutgeschrieben.",
  },
  subscription: {
    title: "Ihr Abonnement", renews: "Verlängert sich am {{date}} für {{amount}}", ends: "Endet am {{date}}, danach wechseln Sie zu Free",
    pastDue: "Wir konnten Ihre Karte nicht belasten. Aktualisieren Sie sie innerhalb von 3 Tagen, um Ihren Tarif zu behalten.", scheduled: "Wechselt am {{date}} zu {{plan}}",
    cancel: "Verlängerung kündigen", cancelConfirm: "Verlängerung kündigen? Ihr Tarif bleibt bis {{date}} aktiv.", resume: "Verlängerung fortsetzen",
    cancelled: "Verlängerung gekündigt.", resumed: "Verlängerung fortgesetzt.",
  },
  credits: {
    title: "Credits kaufen", desc: "Kaufen Sie Credits oder aktivieren Sie automatisches Aufladen, um Work und Npati Code nach Erreichen der Limits weiter zu nutzen.",
    freeCannotBuy: "Credits können in Pro und Business gekauft werden. Upgraden Sie für mehr.", buy: "Kaufen",
    buyWithCard: "Mit {{card}} kaufen", buyWithCardConfirm: "{{amount}} von {{card}} für {{credits}} Credits abbuchen?",
    bought: "{{credits}} Credits hinzugefügt.", perThousand: "{{price}} pro 1.000", validDays: "{{days}} Tage gültig", approxCode: "≈ {{count}} Code-Aufgaben",
  },
  autoReload: {
    title: "Automatisches Aufladen", desc: "Fällt Ihr Guthaben unter den Schwellenwert, kaufen wir das gewählte Paket mit Ihrer gespeicherten Karte - nie über Ihr Monatslimit hinaus.",
    enabled: "Automatisches Aufladen aktivieren", threshold: "Wenn das Guthaben unter (Credits) liegt", pack: "Paket kaufen", cap: "Monatslimit",
    save: "Speichern", saved: "Einstellungen für automatisches Aufladen gespeichert.", needsCard: "Zahlen Sie einmal mit einer Karte, um sie zu speichern; danach können Sie automatisches Aufladen aktivieren.",
    disabledReason: "Automatisches Aufladen wurde deaktiviert: {{reason}}",
  },
  usage: {
    title: "Credits", planCredits: "Tarif", bonus: "Bonus", purchased: "Gekauft", held: "Gerade in Benutzung", debt: "Offen", available: "Verfügbar",
    used: "{{percent}} % der Tarif-Credits verbraucht", resets: "Tarif-Credits erneuern sich am {{date}}", callsLeft: "≈ noch {{count}} Anfragen wie üblich",
    warning80: "Sie haben den Großteil der Credits dieses Monats verbraucht.", exhausted: "Ihre Credits sind aufgebraucht.", managePlan: "Tarife und Credits", buyCredits: "Credits kaufen",
  },
  history: { title: "Zahlungen", empty: "Noch keine Zahlungen.", date: "Datum", item: "Posten", amount: "Betrag", status: "Status", refund: "Erstattung" },
  refundPolicy: "Monatstarife sind jederzeit kündbar und bleiben bis zum Ende des Zeitraums aktiv. Für eine Erstattung wenden Sie sich an den Support.",
  payment: { redirecting: "Die sichere Zahlungsseite wird geöffnet…", success: "Zahlung erhalten. Tarif und Credits werden in wenigen Sekunden aktualisiert.", failed: "Die Zahlung ist nicht durchgegangen. Es wurde nichts abgebucht." },
  exhausted: {
    title: "Credits", desc: "Kaufen Sie Credits oder aktivieren Sie automatisches Aufladen, um Work und Npati Code nach Erreichen der Limits weiter zu nutzen.",
    descFree: "Sie haben die kostenlosen Credits dieses Monats verbraucht. Upgraden Sie, um mit NPATI-Modellen weiterzuarbeiten, oder nutzen Sie Ihr eigenes Modell.",
    buy: "Credits kaufen", autoReload: "Automatisches Aufladen aktivieren", upgrade: "Tarif upgraden", useOwn: "Eigenes Modell nutzen",
    resets: "Kostenlose Credits erneuern sich am {{date}}.", close: "Schließen",
  },
  errors: {
    ALREADY_SUBSCRIBED: "Sie haben diesen Tarif bereits.", USE_DOWNGRADE: "Ein niedrigerer Tarif beginnt am Ende Ihres aktuellen Zeitraums.",
    CREDITS_NOT_AVAILABLE_ON_PLAN: "Credits können in Pro und Business gekauft werden.", AUTO_RELOAD_NOT_AVAILABLE_ON_PLAN: "Automatisches Aufladen ist in Pro und Business verfügbar.",
    NO_SAVED_CARD: "Zahlen Sie einmal mit einer Karte, um sie zu speichern.", CAP_BELOW_PACK_PRICE: "Das Monatslimit muss mindestens dem Preis eines Pakets entsprechen.",
    BILLING_UNAVAILABLE: "Zahlungen sind vorübergehend nicht verfügbar. Versuchen Sie es später erneut.", PAYMENT_PROVIDER_UNAVAILABLE: "Der Zahlungsdienst ist nicht verfügbar. Versuchen Sie es später erneut.",
    default: "Etwas ist schiefgelaufen. Versuchen Sie es erneut.",
  },
};
