import type { BillingSchema } from "../../schema/billing";

export const billingPt: BillingSchema = {
  settingsCard: { title: "Planos e créditos", desc: "Seu plano Npati, créditos para o modo Auto, compras e recarga automática." },
  source: { platformDesc: "A Npati escolhe o modelo e paga o provedor; o uso sai dos créditos do seu plano.", unavailable: "O Npati Auto está temporariamente indisponível." },
  limits: { renews: "Renova em {{date}}", codeTooltip: "Este limite mensal se aplica ao Npati Code na web. Baixe o aplicativo para usar o Npati Code localmente sem esse limite.", usedPercent: "{{percent}}% usado" },
  page: { kicker: "Planos e créditos", title: "Escolha seu plano Npati", intro: "Os créditos pagam os modelos Npati no modo de IA Auto. Modelos conectados com sua própria chave nunca usam créditos.", back: "Voltar às configurações", loadFailed: "Não foi possível carregar os planos.", retry: "Tentar novamente", notConfigured: "Os planos ainda não estão disponíveis nesta instalação." },
  intervals: { month: "Mensal", year: "Anual", yearSave: "economize 20%", perMonth: "/mês", perYear: "/ano", billedYearly: "{{amount}} cobrados por ano" },
  plan: {
    current: "Plano atual", recommended: "Mais popular", free: "Grátis",
    creditsPerMonth: "{{credits}} créditos todo mês", approxChat: "≈ {{count}} mensagens de chat", approxCode: "≈ {{count}} tarefas do Npati Code",
    modelsFast: "Auto · modelo Fast", modelsFastSmart: "Auto · modelos Fast e Smart", requestsPerDay: "{{count}} solicitações por dia",
    parallelRuns: "{{count}} execuções paralelas", context: "Até {{count}} tokens por solicitação",
    canBuyCredits: "Compre créditos extras ou ative a recarga automática", noBuyCredits: "Sem créditos extras - faça upgrade quando precisar de mais",
    ownModels: "Seus próprios modelos sem limite de créditos", choose: "Escolher {{plan}}", upgrade: "Fazer upgrade para {{plan}}",
    switchToYearly: "Mudar para anual", downgrade: "Mudar para {{plan}}",
    downgradeConfirm: "Mudar para {{plan}} quando o período atual terminar em {{date}}?", downgradeScheduled: "Você passará para {{plan}} em {{date}}.",
    unavailable: "Indisponível", monthlyCreditsNote: "Nos planos anuais os créditos também são adicionados todo mês.",
  },
  subscription: {
    title: "Sua assinatura", renews: "Renova em {{date}} por {{amount}}", ends: "Termina em {{date}}, depois você passa para o Free",
    pastDue: "Não conseguimos cobrar seu cartão. Atualize-o em até 3 dias para manter seu plano.", scheduled: "Muda para {{plan}} em {{date}}",
    cancel: "Cancelar renovação", cancelConfirm: "Cancelar a renovação? Você mantém o plano até {{date}}.", resume: "Retomar renovação",
    cancelled: "Renovação cancelada.", resumed: "Renovação retomada.",
  },
  credits: {
    title: "Comprar créditos", desc: "Compre créditos ou ative a recarga automática para continuar usando o Work e o Npati Code ao atingir os limites.",
    freeCannotBuy: "Créditos podem ser comprados nos planos Pro e Business. Faça upgrade para ter mais.", buy: "Comprar",
    buyWithCard: "Comprar com {{card}}", buyWithCardConfirm: "Cobrar {{amount}} em {{card}} por {{credits}} créditos?",
    bought: "{{credits}} créditos adicionados.", perThousand: "{{price}} por 1.000", validDays: "Válidos por {{days}} dias", approxCode: "≈ {{count}} tarefas de código",
  },
  autoReload: {
    title: "Recarga automática", desc: "Quando o saldo ficar abaixo do limite, compramos o pacote escolhido com seu cartão salvo - nunca acima do seu limite mensal.",
    enabled: "Ativar recarga automática", threshold: "Quando o saldo estiver abaixo de (créditos)", pack: "Comprar pacote", cap: "Limite mensal",
    save: "Salvar", saved: "Configurações de recarga salvas.", needsCard: "Pague uma vez com um cartão para salvá-lo e depois ative a recarga automática.",
    disabledReason: "A recarga automática foi desativada: {{reason}}",
  },
  usage: {
    title: "Créditos", planCredits: "Plano", bonus: "Bônus", purchased: "Comprados", held: "Em uso agora", debt: "A pagar", available: "Disponível",
    used: "{{percent}}% dos créditos do plano usados", resets: "Os créditos do plano renovam em {{date}}", callsLeft: "≈ mais {{count}} solicitações como as habituais",
    warning80: "Você já usou a maior parte dos créditos deste mês.", exhausted: "Seus créditos acabaram.", managePlan: "Planos e créditos", buyCredits: "Comprar créditos",
  },
  history: { title: "Pagamentos", empty: "Nenhum pagamento ainda.", date: "Data", item: "Item", amount: "Valor", status: "Status", refund: "Reembolso" },
  refundPolicy: "Planos mensais podem ser cancelados a qualquer momento e ficam ativos até o fim do período. Para pedir reembolso, fale com o suporte.",
  payment: { redirecting: "Abrindo a página de pagamento segura…", success: "Pagamento recebido. Seu plano e créditos serão atualizados em alguns segundos.", failed: "O pagamento não foi concluído. Nada foi cobrado." },
  exhausted: {
    title: "Créditos", desc: "Compre créditos ou ative a recarga automática para continuar usando o Work e o Npati Code ao atingir os limites.",
    descFree: "Você usou os créditos grátis deste mês. Faça upgrade para continuar com os modelos Npati ou use seu próprio modelo.",
    buy: "Comprar créditos", autoReload: "Ativar recarga automática", upgrade: "Fazer upgrade", useOwn: "Usar meu próprio modelo",
    resets: "Os créditos grátis renovam em {{date}}.", close: "Fechar",
  },
  errors: {
    ALREADY_SUBSCRIBED: "Você já tem este plano.", USE_DOWNGRADE: "Um plano inferior começa no fim do período atual.",
    CREDITS_NOT_AVAILABLE_ON_PLAN: "Créditos podem ser comprados nos planos Pro e Business.", AUTO_RELOAD_NOT_AVAILABLE_ON_PLAN: "A recarga automática está disponível no Pro e no Business.",
    NO_SAVED_CARD: "Pague uma vez com um cartão para salvá-lo.", CAP_BELOW_PACK_PRICE: "O limite mensal deve ser pelo menos o preço de um pacote.",
    BILLING_UNAVAILABLE: "Pagamentos temporariamente indisponíveis. Tente mais tarde.", PAYMENT_PROVIDER_UNAVAILABLE: "O serviço de pagamento está indisponível. Tente mais tarde.",
    default: "Algo deu errado. Tente novamente.",
  },
};
