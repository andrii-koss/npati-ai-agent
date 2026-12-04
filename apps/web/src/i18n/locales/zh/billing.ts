import type { BillingSchema } from "../../schema/billing";

export const billingZh: BillingSchema = {
  settingsCard: { title: "套餐与额度", desc: "你的 Npati 套餐、Auto 模式额度、购买记录和自动充值。" },
  source: { platformDesc: "Npati 选择模型并向服务商付费；用量从你的套餐额度中扣除。", unavailable: "Npati Auto 暂时不可用。" },
  limits: { renews: "{{date}} 刷新", codeTooltip: "此月度限额适用于网页版 Npati Code。下载桌面应用即可在本地运行 Npati Code，无需受此网页限额约束。", usedPercent: "已用 {{percent}}%" },
  page: { kicker: "套餐与额度", title: "选择你的 Npati 套餐", intro: "额度用于支付 AI 模式“Auto”中的 Npati 模型。用你自己的密钥连接的模型从不消耗额度。", back: "返回设置", loadFailed: "无法加载套餐。", retry: "重试", notConfigured: "此安装暂不提供套餐。" },
  intervals: { month: "按月", year: "按年", yearSave: "省 20%", perMonth: "/月", perYear: "/年", billedYearly: "每年收取 {{amount}}" },
  plan: {
    current: "当前套餐", recommended: "最受欢迎", free: "免费",
    creditsPerMonth: "每月 {{credits}} 额度", approxChat: "≈ {{count}} 条聊天消息", approxCode: "≈ {{count}} 个 Npati Code 任务",
    modelsFast: "Auto · Fast 模型", modelsFastSmart: "Auto · Fast 和 Smart 模型", requestsPerDay: "每天 {{count}} 次请求",
    parallelRuns: "{{count}} 个并行运行", context: "每次请求最多 {{count}} 个 token",
    canBuyCredits: "可购买额外额度或开启自动充值", noBuyCredits: "不可购买额外额度，需要更多时请升级",
    ownModels: "自有模型不受额度限制", choose: "选择 {{plan}}", upgrade: "升级到 {{plan}}",
    switchToYearly: "改为按年付费", downgrade: "切换到 {{plan}}",
    downgradeConfirm: "在当前周期于 {{date}} 结束后切换到 {{plan}}？", downgradeScheduled: "你将于 {{date}} 切换到 {{plan}}。",
    unavailable: "不可用", monthlyCreditsNote: "按年套餐的额度同样每月发放。",
  },
  subscription: {
    title: "你的订阅", renews: "将于 {{date}} 以 {{amount}} 续订", ends: "将于 {{date}} 结束，之后转为 Free",
    pastDue: "无法从你的银行卡扣款。请在 3 天内更新银行卡以保留套餐。", scheduled: "将于 {{date}} 变更为 {{plan}}",
    cancel: "取消续订", cancelConfirm: "取消续订？套餐将保留至 {{date}}。", resume: "恢复续订",
    cancelled: "已取消续订。", resumed: "已恢复续订。",
  },
  credits: {
    title: "购买额度", desc: "达到使用上限时，购买额度或开启自动充值，即可继续使用 Work 和 Npati Code。",
    freeCannotBuy: "Pro 和 Business 套餐可以购买额度。升级即可获得更多。", buy: "购买",
    buyWithCard: "用 {{card}} 购买", buyWithCardConfirm: "从 {{card}} 扣款 {{amount}} 购买 {{credits}} 额度？",
    bought: "已添加 {{credits}} 额度。", perThousand: "每 1,000 额度 {{price}}", validDays: "有效期 {{days}} 天", approxCode: "≈ {{count}} 个代码任务",
  },
  autoReload: {
    title: "自动充值", desc: "余额低于阈值时，我们会用你保存的银行卡购买所选额度包，绝不超过你的每月上限。",
    enabled: "开启自动充值", threshold: "余额低于（额度）时", pack: "购买的额度包", cap: "每月上限",
    save: "保存", saved: "自动充值设置已保存。", needsCard: "先用银行卡付款一次以保存该卡，然后即可开启自动充值。",
    disabledReason: "自动充值已关闭：{{reason}}",
  },
  usage: {
    title: "额度", planCredits: "套餐", bonus: "赠送", purchased: "已购买", held: "正在使用", debt: "待支付", available: "可用",
    used: "已使用套餐额度的 {{percent}}%", resets: "套餐额度将于 {{date}} 刷新", callsLeft: "≈ 还可进行 {{count}} 次常规请求",
    warning80: "你已用掉本月大部分额度。", exhausted: "你的额度已用完。", managePlan: "套餐与额度", buyCredits: "购买额度",
  },
  history: { title: "付款记录", empty: "暂无付款。", date: "日期", item: "项目", amount: "金额", status: "状态", refund: "退款" },
  refundPolicy: "按月套餐可随时取消，并在周期结束前保持有效。如需退款，请联系客服。",
  payment: { redirecting: "正在打开安全支付页面…", success: "已收到付款。套餐和额度将在几秒钟内更新。", failed: "付款未成功，未产生任何扣款。" },
  exhausted: {
    title: "额度", desc: "达到使用上限时，购买额度或开启自动充值，即可继续使用 Work 和 Npati Code。",
    descFree: "本月免费额度已用完。升级即可继续使用 Npati 模型，或使用你自己的模型。",
    buy: "购买额度", autoReload: "开启自动充值", upgrade: "升级套餐", useOwn: "使用我自己的模型",
    resets: "免费额度将于 {{date}} 刷新。", close: "关闭",
  },
  errors: {
    ALREADY_SUBSCRIBED: "你已拥有此套餐。", USE_DOWNGRADE: "较低套餐将在当前周期结束时生效。",
    CREDITS_NOT_AVAILABLE_ON_PLAN: "Pro 和 Business 套餐可以购买额度。", AUTO_RELOAD_NOT_AVAILABLE_ON_PLAN: "Pro 和 Business 套餐可使用自动充值。",
    NO_SAVED_CARD: "请先用银行卡付款一次以保存该卡。", CAP_BELOW_PACK_PRICE: "每月上限至少应等于一个额度包的价格。",
    BILLING_UNAVAILABLE: "付款暂时不可用，请稍后再试。", PAYMENT_PROVIDER_UNAVAILABLE: "支付服务不可用，请稍后再试。",
    default: "出现问题，请重试。",
  },
};
