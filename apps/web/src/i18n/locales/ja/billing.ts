import type { BillingSchema } from "../../schema/billing";

export const billingJa: BillingSchema = {
  settingsCard: { title: "プランとクレジット", desc: "Npati プラン、Auto モード用クレジット、購入、自動チャージ。" },
  source: { platformDesc: "Npati がモデルを選び、プロバイダーに支払います。利用分はプランのクレジットから差し引かれます。", unavailable: "Npati Auto は一時的に利用できません。" },
  limits: { renews: "{{date}} に更新", codeTooltip: "この月間上限はブラウザー版の Npati Code に適用されます。デスクトップアプリをダウンロードすると、この上限なしで Npati Code をローカルで実行できます。", usedPercent: "{{percent}}% 使用" },
  page: { kicker: "プランとクレジット", title: "Npati プランを選択", intro: "クレジットは AI モード「Auto」の Npati モデルの利用料に充てられます。ご自身のキーで接続したモデルはクレジットを消費しません。", back: "設定に戻る", loadFailed: "プランを読み込めませんでした。", retry: "再試行", notConfigured: "このインストールではまだプランを利用できません。" },
  intervals: { month: "月払い", year: "年払い", yearSave: "20% お得", perMonth: "/月", perYear: "/年", billedYearly: "年額 {{amount}} を請求" },
  plan: {
    current: "現在のプラン", recommended: "一番人気", free: "無料",
    creditsPerMonth: "毎月 {{credits}} クレジット", approxChat: "≈ {{count}} 件のチャットメッセージ", approxCode: "≈ {{count}} 件の Npati Code タスク",
    modelsFast: "Auto · Fast モデル", modelsFastSmart: "Auto · Fast と Smart モデル", requestsPerDay: "1 日 {{count}} リクエスト",
    parallelRuns: "同時実行 {{count}} 件", context: "1 リクエストあたり最大 {{count}} トークン",
    canBuyCredits: "追加クレジットの購入や自動チャージが可能", noBuyCredits: "追加クレジットなし - 必要になったらアップグレード",
    ownModels: "自分のモデルはクレジット無制限", choose: "{{plan}} を選択", upgrade: "{{plan}} にアップグレード",
    switchToYearly: "年払いに切り替え", downgrade: "{{plan}} に切り替え",
    downgradeConfirm: "現在の期間が {{date}} に終わったら {{plan}} に切り替えますか？", downgradeScheduled: "{{date}} に {{plan}} へ切り替わります。",
    unavailable: "利用不可", monthlyCreditsNote: "年払いプランでもクレジットは毎月付与されます。",
  },
  subscription: {
    title: "ご契約中のサブスクリプション", renews: "{{date}} に {{amount}} で更新", ends: "{{date}} に終了し、その後 Free になります",
    pastDue: "カードへの請求ができませんでした。プランを維持するには 3 日以内にカードを更新してください。", scheduled: "{{date}} に {{plan}} へ変更",
    cancel: "更新をキャンセル", cancelConfirm: "更新をキャンセルしますか？プランは {{date}} まで使えます。", resume: "更新を再開",
    cancelled: "更新をキャンセルしました。", resumed: "更新を再開しました。",
  },
  credits: {
    title: "クレジットを購入", desc: "利用上限に達したときも Work と Npati Code を使い続けるには、クレジットを購入するか自動チャージをオンにしてください。",
    freeCannotBuy: "クレジットは Pro と Business で購入できます。もっと使うにはアップグレードしてください。", buy: "購入",
    buyWithCard: "{{card}} で購入", buyWithCardConfirm: "{{card}} に {{amount}} を請求して {{credits}} クレジットを購入しますか？",
    bought: "{{credits}} クレジットを追加しました。", perThousand: "1,000 あたり {{price}}", validDays: "有効期間 {{days}} 日", approxCode: "≈ {{count}} 件のコードタスク",
  },
  autoReload: {
    title: "自動チャージ", desc: "残高がしきい値を下回ると、保存済みのカードで選択したパックを購入します。毎月の上限を超えることはありません。",
    enabled: "自動チャージをオン", threshold: "残高がこれを下回ったら（クレジット）", pack: "購入するパック", cap: "月間上限",
    save: "保存", saved: "自動チャージの設定を保存しました。", needsCard: "一度カードで支払うとカードが保存され、自動チャージをオンにできます。",
    disabledReason: "自動チャージはオフになりました: {{reason}}",
  },
  usage: {
    title: "クレジット", planCredits: "プラン", bonus: "ボーナス", purchased: "購入分", held: "使用中", debt: "支払い予定", available: "利用可能",
    used: "プランのクレジットを {{percent}}% 使用", resets: "プランのクレジットは {{date}} に更新されます", callsLeft: "≈ いつもと同程度のリクエストをあと {{count}} 件",
    warning80: "今月のクレジットの大半を使用しました。", exhausted: "クレジットを使い切りました。", managePlan: "プランとクレジット", buyCredits: "クレジットを購入",
  },
  history: { title: "支払い履歴", empty: "まだ支払いはありません。", date: "日付", item: "内容", amount: "金額", status: "状態", refund: "返金" },
  refundPolicy: "月払いプランはいつでもキャンセルでき、期間終了まで有効です。返金をご希望の場合はサポートにご連絡ください。",
  payment: { redirecting: "安全な支払いページを開いています…", success: "お支払いを受け付けました。数秒でプランとクレジットが更新されます。", failed: "お支払いは完了しませんでした。請求は発生していません。" },
  exhausted: {
    title: "クレジット", desc: "利用上限に達したときも Work と Npati Code を使い続けるには、クレジットを購入するか自動チャージをオンにしてください。",
    descFree: "今月の無料クレジットを使い切りました。Npati モデルを使い続けるにはアップグレードするか、ご自身のモデルをお使いください。",
    buy: "クレジットを購入", autoReload: "自動チャージをオン", upgrade: "プランをアップグレード", useOwn: "自分のモデルを使う",
    resets: "無料クレジットは {{date}} に更新されます。", close: "閉じる",
  },
  errors: {
    ALREADY_SUBSCRIBED: "このプランはすでにご契約中です。", USE_DOWNGRADE: "下位プランは現在の期間の終了時に開始します。",
    CREDITS_NOT_AVAILABLE_ON_PLAN: "クレジットは Pro と Business で購入できます。", AUTO_RELOAD_NOT_AVAILABLE_ON_PLAN: "自動チャージは Pro と Business で利用できます。",
    NO_SAVED_CARD: "一度カードで支払ってカードを保存してください。", CAP_BELOW_PACK_PRICE: "月間上限は少なくともパック 1 つ分の価格にしてください。",
    BILLING_UNAVAILABLE: "支払いは一時的に利用できません。後でもう一度お試しください。", PAYMENT_PROVIDER_UNAVAILABLE: "決済サービスを利用できません。後でもう一度お試しください。",
    default: "問題が発生しました。もう一度お試しください。",
  },
};
