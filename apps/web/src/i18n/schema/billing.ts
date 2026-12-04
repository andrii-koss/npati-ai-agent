/** NPATI Agent plans, credits and payments (Settings → Plans & credits, the Credits dialog, the AI page panel). */
export interface BillingSchema {
  settingsCard: { title: string; desc: string };
  /** Shown in the AI mode panel (Settings → AI) when Auto (NPATI Auto) is selected or unavailable. */
  source: { platformDesc: string; unavailable: string };
  /** The two plan-limit cards in the AI mode panel (credits; Npati Code runs on NPATI's servers). */
  limits: { renews: string; codeTooltip: string; usedPercent: string; chatCreditsUsed?: string };
  page: {
    kicker: string;
    title: string;
    intro: string;
    back: string;
    loadFailed: string;
    retry: string;
    notConfigured: string;
  };
  intervals: { month: string; year: string; yearSave: string; perMonth: string; perYear: string; billedYearly: string };
  plan: {
    audience?: { free: string; pro: string; business: string };
    current: string;
    recommended: string;
    free: string;
    creditsPerMonth: string;
    approxChat: string;
    approxCode: string;
    modelsFast: string;
    modelsFastSmart: string;
    requestsPerDay: string;
    parallelRuns: string;
    context: string;
    canBuyCredits: string;
    noBuyCredits: string;
    ownModels: string;
    choose: string;
    upgrade: string;
    switchToYearly: string;
    downgrade: string;
    downgradeConfirm: string;
    downgradeScheduled: string;
    unavailable: string;
    monthlyCreditsNote: string;
  };
  subscription: {
    title: string;
    renews: string;
    ends: string;
    pastDue: string;
    scheduled: string;
    cancel: string;
    cancelConfirm: string;
    resume: string;
    cancelled: string;
    resumed: string;
  };
  credits: {
    title: string;
    desc: string;
    freeCannotBuy: string;
    buy: string;
    buyWithCard: string;
    buyWithCardConfirm: string;
    bought: string;
    perThousand: string;
    validDays: string;
    approxCode: string;
  };
  autoReload: {
    title: string;
    desc: string;
    enabled: string;
    threshold: string;
    pack: string;
    cap: string;
    save: string;
    saved: string;
    needsCard: string;
    disabledReason: string;
  };
  usage: {
    title: string;
    planCredits: string;
    bonus: string;
    purchased: string;
    held: string;
    debt: string;
    available: string;
    used: string;
    resets: string;
    callsLeft: string;
    warning80: string;
    exhausted: string;
    managePlan: string;
    buyCredits: string;
  };
  history: { title: string; empty: string; date: string; item: string; amount: string; status: string; refund: string };
  refundPolicy: string;
  payment: { redirecting: string; success: string; failed: string };
  exhausted: {
    title: string;
    desc: string;
    descFree: string;
    buy: string;
    autoReload: string;
    upgrade: string;
    useOwn: string;
    resets: string;
    close: string;
  };
  errors: Record<string, string>;
}
