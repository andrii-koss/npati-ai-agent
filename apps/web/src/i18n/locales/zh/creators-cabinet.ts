import type { CreatorCabinetSchema } from "../../schema/creators";

export const settingsCardZh = { title: "Creator Program", desc: "你的申请、频道、视频、推荐链接和奖励。" };

export const cabinetZh: CreatorCabinetSchema = {
  title: "Creator Program",
  intro: "你的申请、频道、视频、推荐链接和奖励都在这里。",
  tabsLabel: "Creator Program 各部分",
  tabs: { overview: "概览", content: "内容", referrals: "推荐", rewards: "奖励" },
  empty: "这里暂时没有内容。",
  states: {
    pending: "你的申请正在审核中。只有在人工批准后才会开始享有权益。",
    rejected: "你的申请未获批准。", withdrawn: "你已撤回申请。", approved: "你的申请已获批准。",
    active: "你是 Creator Program 的活跃合作伙伴。",
    expired: "你的合作已结束。权益和推荐链接已关闭。",
    suspended: "你的合作已暂停。权益和推荐链接已暂停。",
  },
  withdraw: "撤回申请", withdrawConfirm: "要撤回申请吗？你可以稍后重新申请。", withdrawn: "你的申请已撤回。",
  applyAgain: "重新申请", reapplyAfter: "你可以在 {{date}} 之后重新申请。",
  overview: {
    status: "状态", channel: "频道", noChannel: "尚未连接频道。", connectChannel: "连接 YouTube 频道",
    access: "创作者权限", accessUntil: "至 {{date}}，剩余 {{days}} 天", accessLongTerm: "长期创作者权限",
    noAccess: "还没有 Pro。它会在批准且频道验证后开始。",
    plan: "套餐和限额", credits: "可用 {{available}} 积分，每月 {{monthly}}",
    daily: "今天已用 {{used}} / {{limit}} 次 AI 请求", codeRuns: "本月已用 {{used}} / {{limit}} 次 Npati Code 沙盒运行",
    limitsUnavailable: "暂时无法获取套餐限额。", nextSteps: "下一步",
    steps: {
      connect: "连接你的 YouTube 频道，以便我们验证。",
      wait: "等待审核。人工查看你的申请后，我们会发邮件通知你。",
      publish: "发布一个关于 Npati Agent 的真实评测视频，披露所获权益，然后在「内容」中添加链接。",
      share: "把「推荐」中的推荐链接放进视频简介。",
      reapply: "在允许时你可以提交新的申请。",
      renew: "如果想继续合作，请联系 Npati。",
    },
    channelStates: { meets_criteria: "符合条件", below_criteria: "未达条件", manual_review: "人工审核", pending: "检查中", unavailable: "不可用" },
  },
  content: {
    title: "添加视频、短视频或帖子", intro: "做了关于 Npati Agent 的内容？添加链接：YouTube 视频、短视频（TikTok、Reels、YouTube Shorts）或帖子（LinkedIn、X、Facebook、Instagram）。我们的团队会审核。通过后，它会显示在 ai.npati.com 的「视频」栏目中，您的 Pro 也会延长：视频 {{video}} 天，短视频或帖子 {{short}} 天。添加链接即表示您允许我们在那里展示它。",
    url: "视频、短视频或帖子链接", urlHint: "例如 https://www.youtube.com/watch?v=…、https://www.tiktok.com/@name/video/… 或 https://www.linkedin.com/posts/…", submit: "添加", submitting: "正在添加",
    submitted: "已添加，将由人工审核。", remove: "删除", removeConfirm: "删除此链接？它将从 Npati 首页消失。该平台的 30 天限制仍从添加之日起计算。", removedNotice: "已删除。", limitNote: "每个平台（YouTube、TikTok、Instagram、Facebook、LinkedIn、X）每 30 天一个链接。", disabledNoChannel: "请先连接并验证你的 YouTube 频道。",
    disabledNoYoutube: "视频检查暂不可用。", disabledNotActive: "申请通过后即可添加视频。",
    list: "您的视频、短视频和帖子", empty: "尚未添加视频。",
    statuses: { submitted: "已提交", removed: "已删除", pending_review: "审核中", approved: "已批准", rejected: "未批准", unavailable: "不可用" },
    published: "发布于 {{date}}", views: "{{count}} 次观看", checked: "最近检查于 {{date}}", notChecked: "尚未检查", reason: "原因：{{reason}}",
    errors: {
      INVALID_VIDEO_URL: "请输入 YouTube、TikTok、Instagram、Facebook、LinkedIn 或 X 上视频、短视频或帖子的链接。", PUBLICATION_LIMIT: "每个平台每 30 天可添加一个链接。下一个从 {{date}} 起。", ALREADY_SUBMITTED: "此视频已添加。",
      VIDEO_NOT_FROM_YOUR_CHANNEL: "此视频不属于你已验证的频道。", VIDEO_NOT_PUBLIC: "视频必须是公开的。",
      VIDEO_NOT_FOUND: "未找到此视频或视频不公开。", NO_VERIFIED_CHANNEL: "请先连接并验证你的 YouTube 频道。",
      YOUTUBE_NOT_CONFIGURED: "视频检查暂不可用。", RATE_LIMITED: "今天添加的视频过多，请明天再试。",
      generic: "无法添加视频，请重试。",
    },
  },
  referrals: {
    title: "你的推荐链接", link: "推荐链接", copy: "复制链接", copied: "链接已复制",
    copyFailed: "复制失败。请选中链接并手动复制。", noLink: "合作生效后会显示你的推荐链接。",
    clicks: "点击", registrations: "注册", paying: "付费客户", scope: "Npati AI Agent，全部时间",
  },
  rewards: {
    trialTitle: "Pro", noTrial: "还没有 Pro。", extensionsTitle: "视频和帖子带来的 Pro 天数", extensionsNote: "每个通过审核的视频增加 {{video}} 天 Pro，每个短视频或帖子增加 {{short}} 天，即使 Pro 已结束也一样。Pro 最多只能提前延至 {{max}} 天，因此一个链接增加的天数可能更少。没有新链接时，Pro 会在上方日期结束，账户恢复为 Free。", noExtensions: "还没有延期。",
    extension: "Pro +{{days}} 天 → 至 {{date}}", kinds: { video: "视频已通过", short_post: "短视频或帖子已通过", manual: "由 Npati 添加" },
    commissionsTitle: "佣金", totals: { pending: "暂扣中", available: "等待发放", paid: "已发放", reversed: "已撤销" },
    none: "还没有佣金。",
    payoutNote: "佣金在退款期内暂扣，之后按计费汇率以 AI 积分形式发放到你的 Npati Agent 余额。退款和拒付会取消佣金。",
    holdUntil: "暂扣至 {{date}}", credits: "{{count}} 积分",
    statuses: { pending: "暂扣中", available: "等待发放", paid: "已发放", reversed: "已撤销", rejected: "已拒绝" },
  },
};
