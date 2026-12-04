import type { CreatorCabinetSchema } from "../schema/creators";

export const settingsCardEs = { title: "Creator Program", desc: "Tu solicitud, canal, vídeos, enlace de referido y recompensas." };

export const cabinetEs: CreatorCabinetSchema = {
  title: "Creator Program",
  intro: "Tu solicitud, canal, vídeos, enlace de referido y recompensas en un solo lugar.",
  tabsLabel: "Secciones del Creator Program",
  tabs: { overview: "Resumen", content: "Contenido", referrals: "Referidos", rewards: "Recompensas" },
  empty: "Aún no hay nada aquí.",
  states: {
    pending: "Tu solicitud está en revisión. Los beneficios solo empiezan cuando una persona la aprueba.",
    rejected: "Tu solicitud no fue aprobada.", withdrawn: "Retiraste tu solicitud.", approved: "Tu solicitud está aprobada.",
    active: "Eres un socio activo del Creator Program.",
    expired: "Tu colaboración terminó. Los beneficios y el enlace de referido están desactivados.",
    suspended: "Tu colaboración está suspendida. Los beneficios y el enlace de referido están en pausa.",
  },
  withdraw: "Retirar solicitud", withdrawConfirm: "¿Retirar tu solicitud? Podrás volver a solicitar más adelante.", withdrawn: "Tu solicitud fue retirada.",
  applyAgain: "Volver a solicitar", reapplyAfter: "Podrás volver a solicitar después del {{date}}.",
  overview: {
    status: "Estado", channel: "Canal", noChannel: "Todavía no hay ningún canal conectado.", connectChannel: "Conectar el canal de YouTube",
    access: "Acceso de creador", accessUntil: "Hasta el {{date}}, quedan {{days}} días", accessLongTerm: "Acceso de creador a largo plazo",
    noAccess: "Aún no hay Pro. Empieza cuando una persona aprueba tu solicitud.",
    plan: "Plan y límites", credits: "{{available}} créditos disponibles, {{monthly}} al mes",
    daily: "{{used}} de {{limit}} solicitudes de IA hoy", codeRuns: "{{used}} de {{limit}} ejecuciones en el sandbox de Npati Code este mes",
    limitsUnavailable: "Los límites del plan no están disponibles ahora.", nextSteps: "Próximos pasos",
    steps: {
      connect: "Conecta tu canal de YouTube para que podamos verificarlo.",
      wait: "Espera la revisión. Te escribiremos cuando una persona haya visto tu solicitud.",
      publish: "Publica un vídeo honesto sobre Npati Agent, indica los beneficios y añade su enlace en Contenido.",
      share: "Pon tu enlace de referido de Referidos en la descripción del vídeo.",
      reapply: "Podrás enviar una nueva solicitud cuando esté permitido.",
      renew: "Contacta con Npati si quieres continuar la colaboración.",
    },
    channelStates: { meets_criteria: "Cumple los criterios", below_criteria: "Por debajo de los criterios", manual_review: "Revisión manual", pending: "En comprobación", unavailable: "No disponible" },
  },
  content: {
    title: "Añadir un vídeo, short o publicación", intro: "¿Has hecho algo sobre Npati Agent? Añade el enlace: un vídeo de YouTube, un short (TikTok, Reels, YouTube Shorts) o una publicación (LinkedIn, X, Facebook, Instagram). Nuestro equipo lo revisa. Al aprobarlo, aparece en ai.npati.com en la sección «Videos» y tu Pro se amplía: un vídeo {{video}} días, un short o publicación {{short}} días. Al añadir el enlace nos permites mostrarlo allí.",
    url: "Enlace al vídeo, short o publicación", urlHint: "Por ejemplo https://www.youtube.com/watch?v=…, https://www.tiktok.com/@name/video/… o https://www.linkedin.com/posts/…", submit: "Añadir", submitting: "Añadiendo",
    submitted: "Añadido. Una persona lo revisará.", remove: "Quitar", removeConfirm: "¿Quitar este enlace? Desaparece de la página principal de Npati. El límite de 30 días para esta plataforma sigue contando desde que lo añadiste.", removedNotice: "Quitado.", limitNote: "Un enlace por plataforma (YouTube, TikTok, Instagram, Facebook, LinkedIn, X) cada 30 días.", disabledNoChannel: "Primero conecta y verifica tu canal de YouTube.",
    disabledNoYoutube: "La comprobación de vídeos aún no está disponible.", disabledNotActive: "Podrás añadir vídeos cuando se apruebe tu solicitud.",
    list: "Tus vídeos", empty: "Aún no has añadido vídeos.",
    statuses: { submitted: "Enviado", removed: "Quitado", pending_review: "En revisión", approved: "Aprobado", rejected: "No aprobado", unavailable: "No disponible" },
    published: "Publicado el {{date}}", views: "{{count}} visualizaciones", checked: "Última comprobación el {{date}}", notChecked: "Aún no comprobado", reason: "Motivo: {{reason}}",
    errors: {
      INVALID_VIDEO_URL: "Escribe el enlace a un vídeo, short o publicación de YouTube, TikTok, Instagram, Facebook, LinkedIn o X.", PUBLICATION_LIMIT: "Puedes añadir un enlace por plataforma cada 30 días. El siguiente a partir del {{date}}.", ALREADY_SUBMITTED: "Este vídeo ya se añadió.",
      VIDEO_NOT_FROM_YOUR_CHANNEL: "Este vídeo no es de tu canal verificado.", VIDEO_NOT_PUBLIC: "El vídeo debe ser público.",
      VIDEO_NOT_FOUND: "No se encontró el vídeo o no es público.", NO_VERIFIED_CHANNEL: "Primero conecta y verifica tu canal de YouTube.",
      YOUTUBE_NOT_CONFIGURED: "La comprobación de vídeos aún no está disponible.", RATE_LIMITED: "Demasiados vídeos hoy. Inténtalo mañana.",
      generic: "No se pudo añadir el vídeo. Inténtalo de nuevo.",
    },
  },
  referrals: {
    title: "Tu enlace de referido", link: "Enlace de referido", copy: "Copiar enlace", copied: "Enlace copiado",
    copyFailed: "No se pudo copiar. Selecciona el enlace y cópialo a mano.", noLink: "Tu enlace de referido aparece cuando tu colaboración está activa.",
    clicks: "Clics", registrations: "Registros", paying: "Clientes de pago", scope: "Npati AI Agent, desde el inicio",
  },
  rewards: {
    trialTitle: "Pro", noTrial: "Aún no hay Pro.", extensionsTitle: "Días de Pro por tus vídeos y publicaciones", extensionsNote: "Cada vídeo aprobado suma {{video}} días de Pro y cada short o publicación {{short}} días, también cuando Pro ya terminó. Pro nunca va más de {{max}} días por delante, así que un enlace puede sumar menos días. Sin enlaces nuevos, Pro termina en la fecha indicada arriba y tu cuenta vuelve a Free.", noExtensions: "Aún no hay prórrogas.",
    extension: "Pro +{{days}} días → hasta el {{date}}", kinds: { video: "Vídeo aprobado", short_post: "Short o publicación aprobados", manual: "Añadido por Npati" },
    commissionsTitle: "Comisiones", totals: { pending: "Retenidas", available: "Pendientes de pago", paid: "Pagadas", reversed: "Anuladas" },
    none: "Aún no hay comisiones.",
    payoutNote: "Las comisiones se retienen durante el periodo de reembolso y luego se pagan como créditos de IA en tu saldo de Npati Agent al tipo de facturación. Los reembolsos y contracargos las anulan.",
    holdUntil: "Retenida hasta el {{date}}", credits: "{{count}} créditos",
    statuses: { pending: "Retenida", available: "Pendiente de pago", paid: "Pagada", reversed: "Anulada", rejected: "Rechazada" },
  },
};
