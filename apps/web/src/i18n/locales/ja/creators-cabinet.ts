import type { CreatorCabinetSchema } from "../../schema/creators";

export const settingsCardJa = { title: "Creator Program", desc: "応募、チャンネル、動画、紹介リンク、報酬。" };

export const cabinetJa: CreatorCabinetSchema = {
  title: "Creator Program",
  intro: "応募、チャンネル、動画、紹介リンク、報酬をひとつの場所で確認できます。",
  tabsLabel: "Creator Program のセクション",
  tabs: { overview: "概要", content: "コンテンツ", referrals: "紹介", rewards: "報酬" },
  empty: "まだ何もありません。",
  states: {
    pending: "応募は審査中です。特典は担当者が承認した後にのみ始まります。",
    rejected: "応募は承認されませんでした。", withdrawn: "応募を取り下げました。", approved: "応募は承認されました。",
    active: "Creator Program のアクティブなパートナーです。",
    expired: "パートナーシップは終了しました。特典と紹介リンクは無効です。",
    suspended: "パートナーシップは一時停止中です。特典と紹介リンクは停止しています。",
  },
  withdraw: "応募を取り下げる", withdrawConfirm: "応募を取り下げますか？後で再度応募できます。", withdrawn: "応募を取り下げました。",
  applyAgain: "再度応募する", reapplyAfter: "{{date}} 以降に再度応募できます。",
  overview: {
    status: "ステータス", channel: "チャンネル", noChannel: "まだチャンネルが接続されていません。", connectChannel: "YouTube チャンネルを接続",
    access: "クリエイターアクセス", accessUntil: "{{date}} まで、残り {{days}} 日", accessLongTerm: "長期クリエイターアクセス",
    noAccess: "Pro はまだありません。承認とチャンネル確認の後に始まります。",
    plan: "プランと上限", credits: "利用可能 {{available}} クレジット、月 {{monthly}}",
    daily: "本日の AI リクエスト {{used}} / {{limit}}", codeRuns: "今月の Npati Code サンドボックス実行 {{used}} / {{limit}}",
    limitsUnavailable: "現在プランの上限を取得できません。", nextSteps: "次のステップ",
    steps: {
      connect: "確認のため YouTube チャンネルを接続してください。",
      wait: "審査をお待ちください。担当者が確認したらメールでお知らせします。",
      publish: "Npati Agent について正直な動画を公開し、特典を開示したうえで「コンテンツ」にリンクを追加してください。",
      share: "「紹介」にある紹介リンクを動画の説明欄に載せてください。",
      reapply: "許可されたら新しい応募を送信できます。",
      renew: "パートナーシップを続けたい場合は Npati にご連絡ください。",
    },
    channelStates: { meets_criteria: "基準を満たしています", below_criteria: "基準未満", manual_review: "手動確認", pending: "確認中", unavailable: "利用不可" },
  },
  content: {
    title: "動画・ショート・投稿を追加", intro: "Npati Agent について何か作りましたか？リンクを追加してください：YouTube 動画、ショート（TikTok、リール、YouTube ショート）、または投稿（LinkedIn、X、Facebook、Instagram）。チームが確認し、承認されると ai.npati.com の「Videos」セクションに表示され、Pro が延長されます（動画は {{video}} 日、ショートや投稿は {{short}} 日）。リンクを追加すると、そこに表示することに同意したことになります。",
    url: "動画・ショート・投稿のリンク", urlHint: "例: https://www.youtube.com/watch?v=…、https://www.tiktok.com/@name/video/…、https://www.linkedin.com/posts/…", submit: "追加", submitting: "追加中",
    submitted: "追加しました。担当者が確認します。", remove: "削除", removeConfirm: "このリンクを削除しますか？Npati のホームページから消えます。このプラットフォームの 30 日制限は追加した日から数えられます。", removedNotice: "削除しました。", limitNote: "プラットフォーム（YouTube、TikTok、Instagram、Facebook、LinkedIn、X）ごとに 30 日に 1 件。", disabledNoChannel: "先に YouTube チャンネルを接続して確認してください。",
    disabledNoYoutube: "動画の確認はまだ利用できません。", disabledNotActive: "申請が承認されると動画を追加できます。",
    list: "あなたの動画・ショート・投稿", empty: "まだ動画が追加されていません。",
    statuses: { submitted: "送信済み", removed: "削除済み", pending_review: "審査中", approved: "承認済み", rejected: "不承認", unavailable: "利用不可" },
    published: "{{date}} に公開", views: "{{count}} 回視聴", checked: "最終確認 {{date}}", notChecked: "未確認", reason: "理由: {{reason}}",
    errors: {
      INVALID_VIDEO_URL: "YouTube、TikTok、Instagram、Facebook、LinkedIn、X の動画・ショート・投稿のリンクを入力してください。", PUBLICATION_LIMIT: "プラットフォームごとに 30 日に 1 件追加できます。次は {{date}} から。", ALREADY_SUBMITTED: "この動画はすでに追加されています。",
      VIDEO_NOT_FROM_YOUR_CHANNEL: "この動画は確認済みチャンネルのものではありません。", VIDEO_NOT_PUBLIC: "動画は公開されている必要があります。",
      VIDEO_NOT_FOUND: "動画が見つからないか、公開されていません。", NO_VERIFIED_CHANNEL: "先に YouTube チャンネルを接続して確認してください。",
      YOUTUBE_NOT_CONFIGURED: "動画の確認はまだ利用できません。", RATE_LIMITED: "今日は動画が多すぎます。明日もう一度お試しください。",
      generic: "動画を追加できませんでした。もう一度お試しください。",
    },
  },
  referrals: {
    title: "あなたの紹介リンク", link: "紹介リンク", copy: "リンクをコピー", copied: "リンクをコピーしました",
    copyFailed: "コピーできませんでした。リンクを選択して手動でコピーしてください。", noLink: "パートナーシップが有効になると紹介リンクが表示されます。",
    clicks: "クリック", registrations: "登録", paying: "有料顧客", scope: "Npati AI Agent、全期間",
  },
  rewards: {
    trialTitle: "Pro", noTrial: "Pro はまだありません。", extensionsTitle: "動画・投稿で得た Pro の日数", extensionsNote: "承認された動画ごとに Pro が {{video}} 日、ショートや投稿ごとに {{short}} 日追加されます（Pro が終了した後でも）。Pro は {{max}} 日先までしか延びないため、追加される日数が少なくなることがあります。新しいリンクがないと、Pro は上の日付で終了し、アカウントは Free に戻ります。", noExtensions: "まだ延長はありません。",
    extension: "Pro +{{days}} 日 → {{date}} まで", kinds: { video: "動画が承認されました", short_post: "ショート・投稿が承認されました", manual: "Npati が追加" },
    commissionsTitle: "コミッション", totals: { pending: "保留中", available: "支払い待ち", paid: "支払済み", reversed: "取り消し" },
    none: "まだコミッションはありません。",
    payoutNote: "コミッションは返金期間中は保留され、その後請求レートで Npati Agent の残高に AI クレジットとして支払われます。返金やチャージバックがあると取り消されます。",
    holdUntil: "{{date}} まで保留", credits: "{{count}} クレジット",
    statuses: { pending: "保留中", available: "支払い待ち", paid: "支払済み", reversed: "取り消し", rejected: "却下" },
  },
};
