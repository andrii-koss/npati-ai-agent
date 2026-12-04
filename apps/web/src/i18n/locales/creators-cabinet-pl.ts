import type { CreatorCabinetSchema } from "../schema/creators";

export const settingsCardPl = { title: "Creator Program", desc: "Twoje zgłoszenie, kanał, filmy, link polecający i nagrody." };

export const cabinetPl: CreatorCabinetSchema = {
  title: "Creator Program",
  intro: "Twoje zgłoszenie, kanał, filmy, link polecający i nagrody w jednym miejscu.",
  tabsLabel: "Sekcje Creator Program",
  tabs: { overview: "Przegląd", content: "Treści", referrals: "Polecenia", rewards: "Nagrody" },
  empty: "Na razie nic tu nie ma.",
  states: {
    pending: "Twoje zgłoszenie jest rozpatrywane. Korzyści zaczynają się dopiero po zatwierdzeniu przez człowieka.",
    rejected: "Twoje zgłoszenie nie zostało zatwierdzone.", withdrawn: "Zgłoszenie zostało wycofane.", approved: "Twoje zgłoszenie jest zatwierdzone.",
    active: "Masz status aktywnego partnera Creator Program.",
    expired: "Partnerstwo się zakończyło. Korzyści i link polecający są wyłączone.",
    suspended: "Partnerstwo jest zawieszone. Korzyści i link polecający są wstrzymane.",
  },
  withdraw: "Wycofaj zgłoszenie", withdrawConfirm: "Wycofać zgłoszenie? Później można zgłosić się ponownie.", withdrawn: "Zgłoszenie zostało wycofane.",
  applyAgain: "Zgłoś się ponownie", reapplyAfter: "Ponowne zgłoszenie będzie możliwe po {{date}}.",
  overview: {
    status: "Status", channel: "Kanał", noChannel: "Nie połączono jeszcze kanału.", connectChannel: "Połącz kanał YouTube",
    access: "Dostęp twórcy", accessUntil: "Do {{date}}, zostało dni: {{days}}", accessLongTerm: "Długoterminowy dostęp twórcy",
    noAccess: "Brak Pro. Zaczyna się, gdy człowiek zatwierdzi Twoje zgłoszenie.",
    plan: "Plan i limity", credits: "Dostępne kredyty: {{available}}, miesięcznie: {{monthly}}",
    daily: "Zapytania do AI dzisiaj: {{used}} z {{limit}}", codeRuns: "Uruchomienia piaskownicy Npati Code w tym miesiącu: {{used}} z {{limit}}",
    limitsUnavailable: "Limity planu są teraz niedostępne.", nextSteps: "Następne kroki",
    steps: {
      connect: "Połącz kanał YouTube, abyśmy mogli go zweryfikować.",
      wait: "Poczekaj na rozpatrzenie. Napiszemy, gdy zgłoszenie obejrzy człowiek.",
      publish: "Opublikuj uczciwy film o Npati Agent, ujawnij otrzymane korzyści i dodaj link w sekcji Treści.",
      share: "Umieść link polecający z sekcji Polecenia w opisie filmu.",
      reapply: "Nowe zgłoszenie będzie można wysłać, gdy będzie to dozwolone.",
      renew: "Skontaktuj się z Npati, jeśli chcesz kontynuować partnerstwo.",
    },
    channelStates: { meets_criteria: "Spełnia kryteria", below_criteria: "Poniżej kryteriów", manual_review: "Ręczna weryfikacja", pending: "W trakcie sprawdzania", unavailable: "Niedostępny" },
  },
  content: {
    title: "Dodaj film, short lub post", intro: "Nagrałeś coś o Npati Agent? Dodaj link: film na YouTube, shorta (TikTok, Reels, YouTube Shorts) lub post (LinkedIn, X, Facebook, Instagram). Nasz zespół go sprawdzi. Po zatwierdzeniu pojawi się na ai.npati.com w sekcji „Filmy”, a Twój Pro się wydłuży: film o {{video}} dni, short lub post o {{short}} dni. Dodając link, pozwalasz nam go tam pokazać.",
    url: "Link do filmu, shorta lub posta", urlHint: "Na przykład https://www.youtube.com/watch?v=…, https://www.tiktok.com/@name/video/… lub https://www.linkedin.com/posts/…", submit: "Dodaj", submitting: "Dodawanie",
    submitted: "Dodano. Sprawdzi to człowiek.", remove: "Usuń", removeConfirm: "Usunąć ten link? Zniknie ze strony głównej Npati. Limit 30 dni dla tej platformy nadal liczy się od dnia dodania.", removedNotice: "Usunięto.", limitNote: "Jeden link na platformę (YouTube, TikTok, Instagram, Facebook, LinkedIn, X) co 30 dni.", disabledNoChannel: "Najpierw połącz i zweryfikuj kanał YouTube.",
    disabledNoYoutube: "Sprawdzanie filmów nie jest jeszcze dostępne.", disabledNotActive: "Filmy możesz dodawać po zatwierdzeniu zgłoszenia.",
    list: "Twoje filmy", empty: "Nie dodano jeszcze filmów.",
    statuses: { submitted: "Wysłano", removed: "Usunięto", pending_review: "W ocenie", approved: "Zatwierdzony", rejected: "Niezatwierdzony", unavailable: "Niedostępny" },
    published: "Opublikowano {{date}}", views: "Wyświetlenia: {{count}}", checked: "Ostatnio sprawdzono {{date}}", notChecked: "Jeszcze nie sprawdzono", reason: "Powód: {{reason}}",
    errors: {
      INVALID_VIDEO_URL: "Podaj link do filmu, shorta lub posta w YouTube, TikTok, Instagram, Facebook, LinkedIn lub X.", PUBLICATION_LIMIT: "Możesz dodać jeden link na platformę co 30 dni. Następny od {{date}}.", ALREADY_SUBMITTED: "Ten film został już dodany.",
      VIDEO_NOT_FROM_YOUR_CHANNEL: "Ten film nie pochodzi z Twojego zweryfikowanego kanału.", VIDEO_NOT_PUBLIC: "Film musi być publiczny.",
      VIDEO_NOT_FOUND: "Nie znaleziono filmu lub nie jest publiczny.", NO_VERIFIED_CHANNEL: "Najpierw połącz i zweryfikuj kanał YouTube.",
      YOUTUBE_NOT_CONFIGURED: "Sprawdzanie filmów nie jest jeszcze dostępne.", RATE_LIMITED: "Za dużo filmów dzisiaj. Spróbuj jutro.",
      generic: "Nie udało się dodać filmu. Spróbuj ponownie.",
    },
  },
  referrals: {
    title: "Twój link polecający", link: "Link polecający", copy: "Kopiuj link", copied: "Link skopiowany",
    copyFailed: "Nie udało się skopiować. Zaznacz link i skopiuj go ręcznie.", noLink: "Link polecający pojawi się, gdy partnerstwo będzie aktywne.",
    clicks: "Kliknięcia", registrations: "Rejestracje", paying: "Płacący klienci", scope: "Npati AI Agent, od początku",
  },
  rewards: {
    trialTitle: "Pro", noTrial: "Brak Pro.", extensionsTitle: "Dni Pro za Twoje filmy i posty", extensionsNote: "Każdy zatwierdzony film dodaje {{video}} dni Pro, każdy short lub post {{short}} dni, także gdy Pro już wygasł. Pro nigdy nie sięga dalej niż {{max}} dni do przodu, więc link może dodać mniej dni. Bez nowych linków Pro kończy się w dniu podanym wyżej, a konto wraca do Free.", noExtensions: "Brak przedłużeń.",
    extension: "Pro +{{days}} dni → do {{date}}", kinds: { video: "Film zatwierdzony", short_post: "Short lub post zatwierdzony", manual: "Dodane przez Npati" },
    commissionsTitle: "Prowizje", totals: { pending: "Wstrzymane", available: "Czeka na wypłatę", paid: "Wypłacone", reversed: "Anulowane" },
    none: "Brak prowizji.",
    payoutNote: "Prowizje są wstrzymywane na okres zwrotów, a potem wypłacane jako kredyty AI na saldo Npati Agent według kursu rozliczeń. Zwroty i obciążenia zwrotne je anulują.",
    holdUntil: "Wstrzymane do {{date}}", credits: "Kredyty: {{count}}",
    statuses: { pending: "Wstrzymana", available: "Czeka na wypłatę", paid: "Wypłacona", reversed: "Anulowana", rejected: "Odrzucona" },
  },
};
