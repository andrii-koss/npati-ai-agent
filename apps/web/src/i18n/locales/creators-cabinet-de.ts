import type { CreatorCabinetSchema } from "../schema/creators";

export const settingsCardDe = { title: "Creator Program", desc: "Deine Bewerbung, dein Kanal, Videos, Empfehlungslink und Belohnungen." };

export const cabinetDe: CreatorCabinetSchema = {
  title: "Creator Program",
  intro: "Deine Bewerbung, dein Kanal, deine Videos, dein Empfehlungslink und deine Belohnungen an einem Ort.",
  tabsLabel: "Bereiche des Creator Program",
  tabs: { overview: "Übersicht", content: "Inhalte", referrals: "Empfehlungen", rewards: "Belohnungen" },
  empty: "Hier ist noch nichts.",
  states: {
    pending: "Deine Bewerbung wird geprüft. Vorteile beginnen erst, nachdem ein Mensch sie bestätigt hat.",
    rejected: "Deine Bewerbung wurde nicht bestätigt.", withdrawn: "Du hast deine Bewerbung zurückgezogen.", approved: "Deine Bewerbung ist bestätigt.",
    active: "Du bist aktiver Partner im Creator Program.",
    expired: "Deine Partnerschaft ist beendet. Vorteile und Empfehlungslink sind aus.",
    suspended: "Deine Partnerschaft ist ausgesetzt. Vorteile und Empfehlungslink sind pausiert.",
  },
  withdraw: "Bewerbung zurückziehen", withdrawConfirm: "Bewerbung zurückziehen? Du kannst dich später erneut bewerben.", withdrawn: "Deine Bewerbung wurde zurückgezogen.",
  applyAgain: "Erneut bewerben", reapplyAfter: "Du kannst dich nach dem {{date}} erneut bewerben.",
  overview: {
    status: "Status", channel: "Kanal", noChannel: "Noch kein Kanal verbunden.", connectChannel: "YouTube-Kanal verbinden",
    access: "Creator-Zugang", accessUntil: "Bis {{date}}, noch {{days}} Tage", accessLongTerm: "Langfristiger Creator-Zugang",
    noAccess: "Noch kein Pro. Er beginnt, sobald ein Mensch deine Bewerbung bestätigt.",
    plan: "Tarif und Limits", credits: "{{available}} Credits verfügbar, {{monthly}} pro Monat",
    daily: "{{used}} von {{limit}} KI-Anfragen heute", codeRuns: "{{used}} von {{limit}} Sandbox-Läufen von Npati Code in diesem Monat",
    limitsUnavailable: "Die Tariflimits sind gerade nicht verfügbar.", nextSteps: "Nächste Schritte",
    steps: {
      connect: "Verbinde deinen YouTube-Kanal, damit wir ihn prüfen können.",
      wait: "Warte auf die Prüfung. Wir schreiben dir, sobald ein Mensch deine Bewerbung angesehen hat.",
      publish: "Veröffentliche ein ehrliches Video über Npati Agent, lege die Vorteile offen und füge den Link unter Inhalte hinzu.",
      share: "Setze deinen Empfehlungslink aus Empfehlungen in die Videobeschreibung.",
      reapply: "Du kannst eine neue Bewerbung senden, sobald es erlaubt ist.",
      renew: "Kontaktiere Npati, wenn du die Partnerschaft fortsetzen möchtest.",
    },
    channelStates: { meets_criteria: "Erfüllt die Kriterien", below_criteria: "Unter den Kriterien", manual_review: "Manuelle Prüfung", pending: "Wird geprüft", unavailable: "Nicht verfügbar" },
  },
  content: {
    title: "Video, Short oder Beitrag hinzufügen", intro: "Etwas über Npati Agent gemacht? Füge den Link hinzu: ein YouTube-Video, ein Short (TikTok, Reels, YouTube Shorts) oder einen Post (LinkedIn, X, Facebook, Instagram). Unser Team prüft ihn. Nach der Freigabe erscheint er auf ai.npati.com im Bereich „Videos“ und dein Pro wird verlängert: ein Video um {{video}} Tage, ein Short oder Post um {{short}} Tage. Mit dem Link erlaubst du uns, ihn dort zu zeigen.",
    url: "Link zu Video, Short oder Post", urlHint: "Zum Beispiel https://www.youtube.com/watch?v=…, https://www.tiktok.com/@name/video/… oder https://www.linkedin.com/posts/…", submit: "Hinzufügen", submitting: "Wird hinzugefügt",
    submitted: "Hinzugefügt. Ein Mensch prüft es.", remove: "Entfernen", removeConfirm: "Diesen Link entfernen? Er verschwindet von der Npati-Startseite. Die 30-Tage-Grenze für diese Plattform zählt weiter ab dem Tag, an dem du ihn hinzugefügt hast.", removedNotice: "Entfernt.", limitNote: "Ein Link pro Plattform (YouTube, TikTok, Instagram, Facebook, LinkedIn, X) alle 30 Tage.", disabledNoChannel: "Verbinde und prüfe zuerst deinen YouTube-Kanal.",
    disabledNoYoutube: "Videoprüfungen sind noch nicht verfügbar.", disabledNotActive: "Videos kannst du hinzufügen, sobald deine Bewerbung bestätigt ist.",
    list: "Deine Videos", empty: "Noch keine Videos hinzugefügt.",
    statuses: { submitted: "Eingereicht", removed: "Entfernt", pending_review: "In Prüfung", approved: "Bestätigt", rejected: "Nicht bestätigt", unavailable: "Nicht verfügbar" },
    published: "Veröffentlicht am {{date}}", views: "{{count}} Aufrufe", checked: "Zuletzt geprüft am {{date}}", notChecked: "Noch nicht geprüft", reason: "Grund: {{reason}}",
    errors: {
      INVALID_VIDEO_URL: "Gib den Link zu einem Video, Short oder Post auf YouTube, TikTok, Instagram, Facebook, LinkedIn oder X ein.", PUBLICATION_LIMIT: "Du kannst alle 30 Tage einen Link pro Plattform hinzufügen. Der nächste ab {{date}}.", ALREADY_SUBMITTED: "Dieses Video wurde bereits hinzugefügt.",
      VIDEO_NOT_FROM_YOUR_CHANNEL: "Dieses Video stammt nicht von deinem geprüften Kanal.", VIDEO_NOT_PUBLIC: "Das Video muss öffentlich sein.",
      VIDEO_NOT_FOUND: "Das Video wurde nicht gefunden oder ist nicht öffentlich.", NO_VERIFIED_CHANNEL: "Verbinde und prüfe zuerst deinen YouTube-Kanal.",
      YOUTUBE_NOT_CONFIGURED: "Videoprüfungen sind noch nicht verfügbar.", RATE_LIMITED: "Heute zu viele Videos. Versuche es morgen erneut.",
      generic: "Das Video konnte nicht hinzugefügt werden. Versuche es erneut.",
    },
  },
  referrals: {
    title: "Dein Empfehlungslink", link: "Empfehlungslink", copy: "Link kopieren", copied: "Link kopiert",
    copyFailed: "Kopieren fehlgeschlagen. Markiere den Link und kopiere ihn von Hand.", noLink: "Dein Empfehlungslink erscheint, wenn deine Partnerschaft aktiv ist.",
    clicks: "Klicks", registrations: "Registrierungen", paying: "Zahlende Kunden", scope: "Npati AI Agent, gesamter Zeitraum",
  },
  rewards: {
    trialTitle: "Pro", noTrial: "Noch kein Pro.", extensionsTitle: "Pro-Tage für deine Videos und Posts", extensionsNote: "Jedes freigegebene Video bringt {{video}} Tage Pro, jeder Short oder Post {{short}} Tage, auch wenn Pro schon abgelaufen ist. Pro reicht nie mehr als {{max}} Tage voraus, daher kann ein Link weniger Tage bringen. Ohne neue Links endet Pro am oben genannten Datum und dein Konto ist wieder Free.", noExtensions: "Noch keine Verlängerungen.",
    extension: "Pro +{{days}} Tage → bis {{date}}", kinds: { video: "Video freigegeben", short_post: "Short oder Post freigegeben", manual: "Von Npati hinzugefügt" },
    commissionsTitle: "Provisionen", totals: { pending: "Zurückgehalten", available: "Wartet auf Auszahlung", paid: "Ausgezahlt", reversed: "Storniert" },
    none: "Noch keine Provisionen.",
    payoutNote: "Provisionen werden während der Erstattungsfrist zurückgehalten und dann als KI-Credits zum Abrechnungskurs auf dein Npati-Agent-Guthaben ausgezahlt. Erstattungen und Rückbuchungen stornieren sie.",
    holdUntil: "Zurückgehalten bis {{date}}", credits: "{{count}} Credits",
    statuses: { pending: "Zurückgehalten", available: "Wartet auf Auszahlung", paid: "Ausgezahlt", reversed: "Storniert", rejected: "Abgelehnt" },
  },
};
