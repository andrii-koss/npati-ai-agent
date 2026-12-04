import type { CreatorCabinetSchema } from "../../schema/creators";

export const settingsCardPt = { title: "Creator Program", desc: "A sua candidatura, canal, vídeos, link de indicação e recompensas." };

export const cabinetPt: CreatorCabinetSchema = {
  title: "Creator Program",
  intro: "A sua candidatura, canal, vídeos, link de indicação e recompensas num só lugar.",
  tabsLabel: "Secções do Creator Program",
  tabs: { overview: "Visão geral", content: "Conteúdo", referrals: "Indicações", rewards: "Recompensas" },
  empty: "Ainda não há nada aqui.",
  states: {
    pending: "A sua candidatura está em análise. Os benefícios só começam depois de uma pessoa a aprovar.",
    rejected: "A sua candidatura não foi aprovada.", withdrawn: "Retirou a sua candidatura.", approved: "A sua candidatura foi aprovada.",
    active: "É um parceiro ativo do Creator Program.",
    expired: "A sua parceria terminou. Os benefícios e o link de indicação estão desligados.",
    suspended: "A sua parceria está suspensa. Os benefícios e o link de indicação estão em pausa.",
  },
  withdraw: "Retirar candidatura", withdrawConfirm: "Retirar a candidatura? Pode candidatar-se novamente mais tarde.", withdrawn: "A candidatura foi retirada.",
  applyAgain: "Candidatar-se novamente", reapplyAfter: "Pode candidatar-se novamente depois de {{date}}.",
  overview: {
    status: "Estado", channel: "Canal", noChannel: "Ainda não há nenhum canal ligado.", connectChannel: "Ligar o canal do YouTube",
    access: "Acesso de criador", accessUntil: "Até {{date}}, faltam {{days}} dias", accessLongTerm: "Acesso de criador de longo prazo",
    noAccess: "Ainda não há Pro. Começa depois da aprovação e de um canal verificado.",
    plan: "Plano e limites", credits: "{{available}} créditos disponíveis, {{monthly}} por mês",
    daily: "{{used}} de {{limit}} pedidos de IA hoje", codeRuns: "{{used}} de {{limit}} execuções na sandbox do Npati Code este mês",
    limitsUnavailable: "Os limites do plano não estão disponíveis agora.", nextSteps: "Próximos passos",
    steps: {
      connect: "Ligue o seu canal do YouTube para o podermos verificar.",
      wait: "Aguarde a análise. Enviamos um email quando uma pessoa tiver visto a candidatura.",
      publish: "Publique um vídeo honesto sobre o Npati Agent, divulgue os benefícios e adicione o link em Conteúdo.",
      share: "Partilhe o link de indicação de Indicações na descrição do vídeo.",
      reapply: "Pode enviar uma nova candidatura quando for permitido.",
      renew: "Contacte a Npati se quiser continuar a parceria.",
    },
    channelStates: { meets_criteria: "Cumpre os critérios", below_criteria: "Abaixo dos critérios", manual_review: "Revisão manual", pending: "Em verificação", unavailable: "Indisponível" },
  },
  content: {
    title: "Adicionar vídeo, short ou publicação", intro: "Fez algo sobre o Npati Agent? Adicione o link: um vídeo do YouTube, um short (TikTok, Reels, YouTube Shorts) ou uma publicação (LinkedIn, X, Facebook, Instagram). A nossa equipa verifica. Depois de aprovado, aparece em ai.npati.com na secção «Vídeos» e o seu Pro é prolongado: um vídeo em {{video}} dias, um short ou publicação em {{short}} dias. Ao adicionar o link, permite-nos mostrá-lo lá.",
    url: "Link do vídeo, short ou publicação", urlHint: "Por exemplo https://www.youtube.com/watch?v=…, https://www.tiktok.com/@name/video/… ou https://www.linkedin.com/posts/…", submit: "Adicionar", submitting: "Adicionando",
    submitted: "Adicionado. Uma pessoa vai verificar.", remove: "Remover", removeConfirm: "Remover este link? Ele sai da página inicial do Npati. O limite de 30 dias desta plataforma continua a contar desde que o adicionou.", removedNotice: "Removido.", limitNote: "Um link por plataforma (YouTube, TikTok, Instagram, Facebook, LinkedIn, X) a cada 30 dias.", disabledNoChannel: "Primeiro ligue e verifique o seu canal do YouTube.",
    disabledNoYoutube: "A verificação de vídeos ainda não está disponível.", disabledNotActive: "Pode adicionar vídeos depois de a sua candidatura ser aprovada.",
    list: "Os seus vídeos, shorts e publicações", empty: "Ainda não adicionou vídeos.",
    statuses: { submitted: "Enviado", removed: "Removido", pending_review: "Em análise", approved: "Aprovado", rejected: "Não aprovado", unavailable: "Indisponível" },
    published: "Publicado em {{date}}", views: "{{count}} visualizações", checked: "Verificado em {{date}}", notChecked: "Ainda não verificado", reason: "Motivo: {{reason}}",
    errors: {
      INVALID_VIDEO_URL: "Indique o link de um vídeo, short ou publicação no YouTube, TikTok, Instagram, Facebook, LinkedIn ou X.", PUBLICATION_LIMIT: "Pode adicionar um link por plataforma a cada 30 dias. O próximo a partir de {{date}}.", ALREADY_SUBMITTED: "Este vídeo já foi adicionado.",
      VIDEO_NOT_FROM_YOUR_CHANNEL: "Este vídeo não é do seu canal verificado.", VIDEO_NOT_PUBLIC: "O vídeo tem de ser público.",
      VIDEO_NOT_FOUND: "O vídeo não foi encontrado ou não é público.", NO_VERIFIED_CHANNEL: "Primeiro ligue e verifique o seu canal do YouTube.",
      YOUTUBE_NOT_CONFIGURED: "A verificação de vídeos ainda não está disponível.", RATE_LIMITED: "Demasiados vídeos hoje. Tente amanhã.",
      generic: "Não foi possível adicionar o vídeo. Tente novamente.",
    },
  },
  referrals: {
    title: "O seu link de indicação", link: "Link de indicação", copy: "Copiar link", copied: "Link copiado",
    copyFailed: "Não foi possível copiar. Selecione o link e copie-o manualmente.", noLink: "O seu link de indicação aparece quando a parceria estiver ativa.",
    clicks: "Cliques", registrations: "Registos", paying: "Clientes pagantes", scope: "Npati AI Agent, desde o início",
  },
  rewards: {
    trialTitle: "Pro", noTrial: "Ainda não há Pro.", extensionsTitle: "Dias de Pro pelos seus vídeos e publicações", extensionsNote: "Cada vídeo aprovado acrescenta {{video}} dias de Pro, cada short ou publicação {{short}} dias, mesmo depois de o Pro terminar. O Pro nunca vai além de {{max}} dias à frente, por isso um link pode acrescentar menos dias. Sem novos links, o Pro termina na data acima e a conta volta a Free.", noExtensions: "Ainda não há extensões.",
    extension: "Pro +{{days}} dias → até {{date}}", kinds: { video: "Vídeo aprovado", short_post: "Short ou publicação aprovados", manual: "Adicionado pela Npati" },
    commissionsTitle: "Comissões", totals: { pending: "Retido", available: "A aguardar pagamento", paid: "Pago", reversed: "Revertido" },
    none: "Ainda não há comissões.",
    payoutNote: "As comissões ficam retidas durante o período de reembolso e depois são pagas em créditos de IA no saldo do Npati Agent à taxa de faturação. Reembolsos e chargebacks cancelam-nas.",
    holdUntil: "Retido até {{date}}", credits: "{{count}} créditos",
    statuses: { pending: "Retido", available: "A aguardar pagamento", paid: "Pago", reversed: "Revertido", rejected: "Rejeitado" },
  },
};
