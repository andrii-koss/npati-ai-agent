import type { BillingSchema } from "../schema/billing";

export const billingIt: BillingSchema = {
  settingsCard: { title: "Piani e crediti", desc: "Il tuo piano Npati, i crediti per la modalità Auto, gli acquisti e la ricarica automatica." },
  source: { platformDesc: "Npati sceglie il modello e paga il fornitore; l'uso viene scalato dai crediti del tuo piano.", unavailable: "Npati Auto non è temporaneamente disponibile." },
  limits: { renews: "Si rinnova il {{date}}", codeTooltip: "Questo limite mensile si applica a Npati Code sul web. Scarica l’app desktop per usare Npati Code in locale senza questo limite.", usedPercent: "{{percent}}% usato" },
  page: { kicker: "Piani e crediti", title: "Scegli il tuo piano Npati", intro: "I crediti pagano i modelli Npati nella modalità IA Auto. I modelli collegati con la tua chiave non usano mai crediti.", back: "Torna alle impostazioni", loadFailed: "Impossibile caricare i piani.", retry: "Riprova", notConfigured: "I piani non sono ancora disponibili su questa installazione." },
  intervals: { month: "Mensile", year: "Annuale", yearSave: "risparmi il 20%", perMonth: "/mese", perYear: "/anno", billedYearly: "{{amount}} fatturati ogni anno" },
  plan: {
    current: "Piano attuale", recommended: "Il più scelto", free: "Gratis",
    creditsPerMonth: "{{credits}} crediti ogni mese", approxChat: "≈ {{count}} messaggi in chat", approxCode: "≈ {{count}} attività Npati Code",
    modelsFast: "Auto · modello Fast", modelsFastSmart: "Auto · modelli Fast e Smart", requestsPerDay: "{{count}} richieste al giorno",
    parallelRuns: "{{count}} esecuzioni in parallelo", context: "Fino a {{count}} token per richiesta",
    canBuyCredits: "Acquista crediti extra o attiva la ricarica automatica", noBuyCredits: "Nessun credito extra - passa a un piano superiore quando ne servono di più",
    ownModels: "I tuoi modelli senza limiti di crediti", choose: "Scegli {{plan}}", upgrade: "Passa a {{plan}}",
    switchToYearly: "Passa all'annuale", downgrade: "Passa a {{plan}}",
    downgradeConfirm: "Passare a {{plan}} alla fine del periodo attuale il {{date}}?", downgradeScheduled: "Passerai a {{plan}} il {{date}}.",
    unavailable: "Non disponibile", monthlyCreditsNote: "Anche nei piani annuali i crediti vengono aggiunti ogni mese.",
  },
  subscription: {
    title: "Il tuo abbonamento", renews: "Si rinnova il {{date}} per {{amount}}", ends: "Termina il {{date}}, poi passi a Free",
    pastDue: "Non siamo riusciti ad addebitare la tua carta. Aggiornala entro 3 giorni per mantenere il piano.", scheduled: "Passa a {{plan}} il {{date}}",
    cancel: "Annulla il rinnovo", cancelConfirm: "Annullare il rinnovo? Mantieni il piano fino al {{date}}.", resume: "Riprendi il rinnovo",
    cancelled: "Rinnovo annullato.", resumed: "Rinnovo ripreso.",
  },
  credits: {
    title: "Acquista crediti", desc: "Acquista crediti o attiva la ricarica automatica per continuare a usare Work e Npati Code quando raggiungi i limiti di utilizzo.",
    freeCannotBuy: "I crediti si possono acquistare con Pro e Business. Passa a un piano superiore per averne di più.", buy: "Acquista",
    buyWithCard: "Acquista con {{card}}", buyWithCardConfirm: "Addebitare {{amount}} su {{card}} per {{credits}} crediti?",
    bought: "{{credits}} crediti aggiunti.", perThousand: "{{price}} ogni 1.000", validDays: "Validi {{days}} giorni", approxCode: "≈ {{count}} attività di codice",
  },
  autoReload: {
    title: "Ricarica automatica", desc: "Quando il saldo scende sotto la soglia, acquistiamo il pacchetto scelto con la tua carta salvata, senza mai superare il limite mensile.",
    enabled: "Attiva la ricarica automatica", threshold: "Quando il saldo è inferiore a (crediti)", pack: "Pacchetto da acquistare", cap: "Limite mensile",
    save: "Salva", saved: "Impostazioni di ricarica salvate.", needsCard: "Paga una volta con una carta per salvarla, poi potrai attivare la ricarica automatica.",
    disabledReason: "La ricarica automatica è stata disattivata: {{reason}}",
  },
  usage: {
    title: "Crediti", planCredits: "Piano", bonus: "Bonus", purchased: "Acquistati", held: "In uso ora", debt: "Da pagare", available: "Disponibili",
    used: "{{percent}}% dei crediti del piano usati", resets: "I crediti del piano si rinnovano il {{date}}", callsLeft: "≈ ancora {{count}} richieste come al solito",
    warning80: "Hai usato gran parte dei crediti di questo mese.", exhausted: "I tuoi crediti sono esauriti.", managePlan: "Piani e crediti", buyCredits: "Acquista crediti",
  },
  history: { title: "Pagamenti", empty: "Nessun pagamento finora.", date: "Data", item: "Voce", amount: "Importo", status: "Stato", refund: "Rimborso" },
  refundPolicy: "I piani mensili si possono annullare in qualsiasi momento e restano attivi fino alla fine del periodo. Per chiedere un rimborso, contatta l'assistenza.",
  payment: { redirecting: "Apertura della pagina di pagamento sicura…", success: "Pagamento ricevuto. Piano e crediti si aggiornano tra pochi secondi.", failed: "Il pagamento non è andato a buon fine. Non è stato addebitato nulla." },
  exhausted: {
    title: "Crediti", desc: "Acquista crediti o attiva la ricarica automatica per continuare a usare Work e Npati Code quando raggiungi i limiti di utilizzo.",
    descFree: "Hai usato i crediti gratuiti di questo mese. Passa a un piano superiore per continuare con i modelli Npati o usa il tuo modello.",
    buy: "Acquista crediti", autoReload: "Attiva la ricarica automatica", upgrade: "Cambia piano", useOwn: "Usa il mio modello",
    resets: "I crediti gratuiti si rinnovano il {{date}}.", close: "Chiudi",
  },
  errors: {
    ALREADY_SUBSCRIBED: "Hai già questo piano.", USE_DOWNGRADE: "Un piano inferiore inizia alla fine del periodo attuale.",
    CREDITS_NOT_AVAILABLE_ON_PLAN: "I crediti si possono acquistare con Pro e Business.", AUTO_RELOAD_NOT_AVAILABLE_ON_PLAN: "La ricarica automatica è disponibile con Pro e Business.",
    NO_SAVED_CARD: "Paga una volta con una carta per salvarla.", CAP_BELOW_PACK_PRICE: "Il limite mensile deve essere almeno pari al prezzo di un pacchetto.",
    BILLING_UNAVAILABLE: "I pagamenti non sono temporaneamente disponibili. Riprova più tardi.", PAYMENT_PROVIDER_UNAVAILABLE: "Il servizio di pagamento non è disponibile. Riprova più tardi.",
    default: "Qualcosa è andato storto. Riprova.",
  },
};
