import type { BillingSchema } from "../schema/billing";

export const billingEs: BillingSchema = {
  settingsCard: { title: "Planes y créditos", desc: "Tu plan de Npati, créditos para el modo Auto, compras y recarga automática." },
  source: { platformDesc: "Npati elige el modelo y paga al proveedor; el uso se descuenta de los créditos de tu plan.", unavailable: "Npati Auto no está disponible temporalmente." },
  limits: { renews: "Se renueva el {{date}}", codeTooltip: "Este límite mensual se aplica a Npati Code en la web. Descarga la aplicación de escritorio para usar Npati Code en tu equipo sin este límite.", usedPercent: "{{percent}} % usado" },
  page: { kicker: "Planes y créditos", title: "Elige tu plan de Npati", intro: "Los créditos pagan los modelos de Npati en el modo de IA Auto. Los modelos que conectas con tu propia clave nunca usan créditos.", back: "Volver a ajustes", loadFailed: "No se pudieron cargar los planes.", retry: "Reintentar", notConfigured: "Los planes aún no están disponibles en esta instalación." },
  intervals: { month: "Mensual", year: "Anual", yearSave: "ahorra un 20 %", perMonth: "/mes", perYear: "/año", billedYearly: "{{amount}} facturados al año" },
  plan: {
    current: "Plan actual", recommended: "El más elegido", free: "Gratis",
    creditsPerMonth: "{{credits}} créditos cada mes", approxChat: "≈ {{count}} mensajes de chat", approxCode: "≈ {{count}} tareas de Npati Code",
    modelsFast: "Auto · modelo Fast", modelsFastSmart: "Auto · modelos Fast y Smart", requestsPerDay: "{{count}} solicitudes al día",
    parallelRuns: "{{count}} ejecuciones en paralelo", context: "Hasta {{count}} tokens por solicitud",
    canBuyCredits: "Compra créditos extra o activa la recarga automática", noBuyCredits: "Sin créditos extra - mejora el plan cuando necesites más",
    ownModels: "Tus propios modelos sin límite de créditos", choose: "Elegir {{plan}}", upgrade: "Mejorar a {{plan}}",
    switchToYearly: "Cambiar a anual", downgrade: "Cambiar a {{plan}}",
    downgradeConfirm: "¿Cambiar a {{plan}} cuando termine tu periodo actual el {{date}}?", downgradeScheduled: "Pasarás a {{plan}} el {{date}}.",
    unavailable: "No disponible", monthlyCreditsNote: "En los planes anuales los créditos también se añaden cada mes.",
  },
  subscription: {
    title: "Tu suscripción", renews: "Se renueva el {{date}} por {{amount}}", ends: "Termina el {{date}}; después pasas a Free",
    pastDue: "No pudimos cobrar tu tarjeta. Actualízala en un plazo de 3 días para conservar tu plan.", scheduled: "Cambia a {{plan}} el {{date}}",
    cancel: "Cancelar renovación", cancelConfirm: "¿Cancelar la renovación? Conservas tu plan hasta el {{date}}.", resume: "Reanudar renovación",
    cancelled: "Renovación cancelada.", resumed: "Renovación reanudada.",
  },
  credits: {
    title: "Comprar créditos", desc: "Compra créditos o activa la recarga automática para seguir usando Work y Npati Code cuando alcances los límites de uso.",
    freeCannotBuy: "Los créditos se pueden comprar en Pro y Business. Mejora tu plan para obtener más.", buy: "Comprar",
    buyWithCard: "Comprar con {{card}}", buyWithCardConfirm: "¿Cobrar {{amount}} a {{card}} por {{credits}} créditos?",
    bought: "Se añadieron {{credits}} créditos.", perThousand: "{{price}} por 1.000", validDays: "Válidos {{days}} días", approxCode: "≈ {{count}} tareas de código",
  },
  autoReload: {
    title: "Recarga automática", desc: "Cuando tu saldo baja del umbral, compramos el paquete elegido con tu tarjeta guardada, sin superar nunca tu límite mensual.",
    enabled: "Activar recarga automática", threshold: "Cuando el saldo sea inferior a (créditos)", pack: "Paquete a comprar", cap: "Límite mensual",
    save: "Guardar", saved: "Ajustes de recarga guardados.", needsCard: "Paga una vez con tarjeta para guardarla y después podrás activar la recarga automática.",
    disabledReason: "La recarga automática se desactivó: {{reason}}",
  },
  usage: {
    title: "Créditos", planCredits: "Plan", bonus: "Bonificación", purchased: "Comprados", held: "En uso ahora", debt: "Pendiente", available: "Disponibles",
    used: "{{percent}} % de los créditos del plan usados", resets: "Los créditos del plan se renuevan el {{date}}", callsLeft: "≈ {{count}} solicitudes más como las habituales",
    warning80: "Has usado la mayor parte de los créditos de este mes.", exhausted: "Se te acabaron los créditos.", managePlan: "Planes y créditos", buyCredits: "Comprar créditos",
  },
  history: { title: "Pagos", empty: "Todavía no hay pagos.", date: "Fecha", item: "Concepto", amount: "Importe", status: "Estado", refund: "Reembolso" },
  refundPolicy: "Los planes mensuales se pueden cancelar en cualquier momento y siguen activos hasta el final del periodo. Para pedir un reembolso, contacta con soporte.",
  payment: { redirecting: "Abriendo la página de pago segura…", success: "Pago recibido. Tu plan y tus créditos se actualizarán en unos segundos.", failed: "El pago no se completó. No se ha cobrado nada." },
  exhausted: {
    title: "Créditos", desc: "Compra créditos o activa la recarga automática para seguir usando Work y Npati Code cuando alcances los límites de uso.",
    descFree: "Has usado los créditos gratuitos de este mes. Mejora tu plan para seguir con los modelos de Npati o usa tu propio modelo.",
    buy: "Comprar créditos", autoReload: "Activar recarga automática", upgrade: "Mejorar plan", useOwn: "Usar mi propio modelo",
    resets: "Los créditos gratuitos se renuevan el {{date}}.", close: "Cerrar",
  },
  errors: {
    ALREADY_SUBSCRIBED: "Ya tienes este plan.", USE_DOWNGRADE: "Un plan inferior empieza al final de tu periodo actual.",
    CREDITS_NOT_AVAILABLE_ON_PLAN: "Los créditos se pueden comprar en Pro y Business.", AUTO_RELOAD_NOT_AVAILABLE_ON_PLAN: "La recarga automática está disponible en Pro y Business.",
    NO_SAVED_CARD: "Paga una vez con tarjeta para guardarla.", CAP_BELOW_PACK_PRICE: "El límite mensual debe ser al menos el precio de un paquete.",
    BILLING_UNAVAILABLE: "Los pagos no están disponibles temporalmente. Inténtalo más tarde.", PAYMENT_PROVIDER_UNAVAILABLE: "El servicio de pago no está disponible. Inténtalo más tarde.",
    default: "Algo salió mal. Inténtalo de nuevo.",
  },
};
