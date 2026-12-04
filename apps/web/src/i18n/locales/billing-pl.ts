import type { BillingSchema } from "../schema/billing";

export const billingPl: BillingSchema = {
  settingsCard: { title: "Plany i kredyty", desc: "Twój plan Npati, kredyty dla trybu Auto, zakupy i automatyczne doładowanie." },
  source: { platformDesc: "Npati wybiera model i płaci dostawcy; użycie jest pobierane z kredytów Twojego planu.", unavailable: "Npati Auto jest chwilowo niedostępne." },
  limits: { renews: "Odnowi się {{date}}", codeTooltip: "Ten miesięczny limit dotyczy Npati Code w przeglądarce. Pobierz aplikację, aby korzystać z Npati Code lokalnie bez tego limitu.", usedPercent: "Wykorzystano {{percent}}%" },
  page: { kicker: "Plany i kredyty", title: "Wybierz plan Npati", intro: "Kredyty opłacają modele Npati w trybie AI Auto. Modele podłączone Twoim własnym kluczem nigdy nie zużywają kredytów.", back: "Wróć do ustawień", loadFailed: "Nie udało się wczytać planów.", retry: "Spróbuj ponownie", notConfigured: "Plany nie są jeszcze dostępne w tej instalacji." },
  intervals: { month: "Miesięcznie", year: "Rocznie", yearSave: "oszczędzasz 20%", perMonth: "/mies.", perYear: "/rok", billedYearly: "{{amount}} płatne raz w roku" },
  plan: {
    current: "Obecny plan", recommended: "Najpopularniejszy", free: "Za darmo",
    creditsPerMonth: "{{credits}} kredytów co miesiąc", approxChat: "≈ {{count}} wiadomości na czacie", approxCode: "≈ {{count}} zadań Npati Code",
    modelsFast: "Auto · model Fast", modelsFastSmart: "Auto · modele Fast i Smart", requestsPerDay: "{{count}} zapytań dziennie",
    parallelRuns: "{{count}} równoległych uruchomień", context: "Do {{count}} tokenów na zapytanie",
    canBuyCredits: "Dokupuj kredyty lub włącz automatyczne doładowanie", noBuyCredits: "Bez dodatkowych kredytów - przejdź na wyższy plan, gdy potrzebujesz więcej",
    ownModels: "Własne modele bez limitu kredytów", choose: "Wybierz {{plan}}", upgrade: "Przejdź na {{plan}}",
    switchToYearly: "Przejdź na płatność roczną", downgrade: "Przejdź na {{plan}}",
    downgradeConfirm: "Przejść na {{plan}} po zakończeniu bieżącego okresu {{date}}?", downgradeScheduled: "Przejdziesz na {{plan}} {{date}}.",
    unavailable: "Niedostępny", monthlyCreditsNote: "W planach rocznych kredyty również są dodawane co miesiąc.",
  },
  subscription: {
    title: "Twoja subskrypcja", renews: "Odnowi się {{date}} za {{amount}}", ends: "Kończy się {{date}}, potem przechodzisz na Free",
    pastDue: "Nie udało się obciążyć Twojej karty. Zaktualizuj ją w ciągu 3 dni, aby zachować plan.", scheduled: "Zmieni się na {{plan}} {{date}}",
    cancel: "Anuluj odnowienie", cancelConfirm: "Anulować odnowienie? Plan pozostanie aktywny do {{date}}.", resume: "Wznów odnowienie",
    cancelled: "Odnowienie anulowane.", resumed: "Odnowienie wznowione.",
  },
  credits: {
    title: "Kup kredyty", desc: "Kup kredyty lub włącz automatyczne doładowanie, aby dalej korzystać z Work i Npati Code po osiągnięciu limitów.",
    freeCannotBuy: "Kredyty można kupić w planach Pro i Business. Przejdź na wyższy plan, aby mieć więcej.", buy: "Kup",
    buyWithCard: "Kup kartą {{card}}", buyWithCardConfirm: "Obciążyć kartę {{card}} kwotą {{amount}} za {{credits}} kredytów?",
    bought: "Dodano {{credits}} kredytów.", perThousand: "{{price}} za 1000", validDays: "Ważne {{days}} dni", approxCode: "≈ {{count}} zadań programistycznych",
  },
  autoReload: {
    title: "Automatyczne doładowanie", desc: "Gdy saldo spadnie poniżej progu, kupimy wybrany pakiet zapisaną kartą - nigdy ponad Twój miesięczny limit.",
    enabled: "Włącz automatyczne doładowanie", threshold: "Gdy saldo jest niższe niż (kredyty)", pack: "Pakiet do kupienia", cap: "Limit miesięczny",
    save: "Zapisz", saved: "Ustawienia doładowania zapisane.", needsCard: "Zapłać raz kartą, aby ją zapisać, a potem włącz automatyczne doładowanie.",
    disabledReason: "Automatyczne doładowanie wyłączono: {{reason}}",
  },
  usage: {
    title: "Kredyty", planCredits: "Plan", bonus: "Bonus", purchased: "Dokupione", held: "Teraz w użyciu", debt: "Do zapłaty", available: "Dostępne",
    used: "Wykorzystano {{percent}}% kredytów planu", resets: "Kredyty planu odnowią się {{date}}", callsLeft: "≈ jeszcze {{count}} zapytań takich jak zwykle",
    warning80: "Wykorzystałeś większość kredytów w tym miesiącu.", exhausted: "Kredyty się skończyły.", managePlan: "Plany i kredyty", buyCredits: "Kup kredyty",
  },
  history: { title: "Płatności", empty: "Brak płatności.", date: "Data", item: "Pozycja", amount: "Kwota", status: "Status", refund: "Zwrot" },
  refundPolicy: "Plany miesięczne można anulować w dowolnym momencie i pozostają aktywne do końca okresu. Aby poprosić o zwrot, skontaktuj się z pomocą techniczną.",
  payment: { redirecting: "Otwieramy bezpieczną stronę płatności…", success: "Płatność otrzymana. Plan i kredyty zaktualizują się za kilka sekund.", failed: "Płatność się nie powiodła. Nic nie zostało pobrane." },
  exhausted: {
    title: "Kredyty", desc: "Kup kredyty lub włącz automatyczne doładowanie, aby dalej korzystać z Work i Npati Code po osiągnięciu limitów.",
    descFree: "Wykorzystałeś darmowe kredyty w tym miesiącu. Przejdź na wyższy plan, aby dalej korzystać z modeli Npati, albo użyj własnego modelu.",
    buy: "Kup kredyty", autoReload: "Włącz automatyczne doładowanie", upgrade: "Zmień plan", useOwn: "Użyj własnego modelu",
    resets: "Darmowe kredyty odnowią się {{date}}.", close: "Zamknij",
  },
  errors: {
    ALREADY_SUBSCRIBED: "Masz już ten plan.", USE_DOWNGRADE: "Niższy plan zaczyna się po zakończeniu bieżącego okresu.",
    CREDITS_NOT_AVAILABLE_ON_PLAN: "Kredyty można kupić w planach Pro i Business.", AUTO_RELOAD_NOT_AVAILABLE_ON_PLAN: "Automatyczne doładowanie jest dostępne w Pro i Business.",
    NO_SAVED_CARD: "Zapłać raz kartą, aby ją zapisać.", CAP_BELOW_PACK_PRICE: "Limit miesięczny musi wynosić co najmniej cenę jednego pakietu.",
    BILLING_UNAVAILABLE: "Płatności są chwilowo niedostępne. Spróbuj później.", PAYMENT_PROVIDER_UNAVAILABLE: "Usługa płatności jest niedostępna. Spróbuj później.",
    default: "Coś poszło nie tak. Spróbuj ponownie.",
  },
};
