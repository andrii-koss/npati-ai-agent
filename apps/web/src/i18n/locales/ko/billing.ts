import type { BillingSchema } from "../../schema/billing";

export const billingKo: BillingSchema = {
  settingsCard: { title: "요금제 및 크레딧", desc: "Npati 요금제, Auto 모드 크레딧, 구매 및 자동 충전." },
  source: { platformDesc: "Npati가 모델을 고르고 제공업체에 비용을 지불합니다. 사용량은 요금제 크레딧에서 차감됩니다.", unavailable: "Npati Auto를 일시적으로 사용할 수 없습니다." },
  limits: { renews: "{{date}}에 갱신", codeTooltip: "이 월간 한도는 웹용 Npati Code에 적용됩니다. 데스크톱 앱을 다운로드하면 이 한도 없이 Npati Code를 로컬에서 실행할 수 있습니다.", usedPercent: "{{percent}}% 사용" },
  page: { kicker: "요금제 및 크레딧", title: "Npati 요금제 선택", intro: "크레딧은 AI 모드 Auto의 Npati 모델 사용료로 쓰입니다. 직접 키로 연결한 모델은 크레딧을 사용하지 않습니다.", back: "설정으로 돌아가기", loadFailed: "요금제를 불러오지 못했습니다.", retry: "다시 시도", notConfigured: "이 설치에서는 아직 요금제를 사용할 수 없습니다." },
  intervals: { month: "월간", year: "연간", yearSave: "20% 절약", perMonth: "/월", perYear: "/년", billedYearly: "연 {{amount}} 청구" },
  plan: {
    current: "현재 요금제", recommended: "가장 인기", free: "무료",
    creditsPerMonth: "매월 {{credits}} 크레딧", approxChat: "≈ 채팅 메시지 {{count}}개", approxCode: "≈ Npati Code 작업 {{count}}개",
    modelsFast: "Auto · Fast 모델", modelsFastSmart: "Auto · Fast 및 Smart 모델", requestsPerDay: "하루 {{count}}회 요청",
    parallelRuns: "동시 실행 {{count}}개", context: "요청당 최대 {{count}} 토큰",
    canBuyCredits: "추가 크레딧 구매 또는 자동 충전 가능", noBuyCredits: "추가 크레딧 없음 - 더 필요하면 업그레이드",
    ownModels: "내 모델은 크레딧 제한 없음", choose: "{{plan}} 선택", upgrade: "{{plan}}(으)로 업그레이드",
    switchToYearly: "연간 결제로 전환", downgrade: "{{plan}}(으)로 전환",
    downgradeConfirm: "현재 기간이 {{date}}에 끝나면 {{plan}}(으)로 전환할까요?", downgradeScheduled: "{{date}}에 {{plan}}(으)로 전환됩니다.",
    unavailable: "사용 불가", monthlyCreditsNote: "연간 요금제도 크레딧은 매월 지급됩니다.",
  },
  subscription: {
    title: "내 구독", renews: "{{date}}에 {{amount}}(으)로 갱신", ends: "{{date}}에 종료되며 이후 Free로 전환됩니다",
    pastDue: "카드 결제에 실패했습니다. 요금제를 유지하려면 3일 안에 카드를 업데이트하세요.", scheduled: "{{date}}에 {{plan}}(으)로 변경",
    cancel: "갱신 취소", cancelConfirm: "갱신을 취소할까요? 요금제는 {{date}}까지 유지됩니다.", resume: "갱신 재개",
    cancelled: "갱신이 취소되었습니다.", resumed: "갱신이 재개되었습니다.",
  },
  credits: {
    title: "크레딧 구매", desc: "사용 한도에 도달해도 Work와 Npati Code를 계속 쓰려면 크레딧을 구매하거나 자동 충전을 켜세요.",
    freeCannotBuy: "크레딧은 Pro와 Business에서 구매할 수 있습니다. 더 필요하면 업그레이드하세요.", buy: "구매",
    buyWithCard: "{{card}}(으)로 구매", buyWithCardConfirm: "{{card}}에서 {{amount}}을(를) 결제하고 {{credits}} 크레딧을 구매할까요?",
    bought: "{{credits}} 크레딧이 추가되었습니다.", perThousand: "1,000당 {{price}}", validDays: "{{days}}일간 유효", approxCode: "≈ 코드 작업 {{count}}개",
  },
  autoReload: {
    title: "자동 충전", desc: "잔액이 기준 아래로 떨어지면 저장된 카드로 선택한 팩을 구매합니다. 월 한도를 넘지 않습니다.",
    enabled: "자동 충전 켜기", threshold: "잔액이 이보다 적을 때 (크레딧)", pack: "구매할 팩", cap: "월 한도",
    save: "저장", saved: "자동 충전 설정을 저장했습니다.", needsCard: "카드로 한 번 결제하면 카드가 저장되고 자동 충전을 켤 수 있습니다.",
    disabledReason: "자동 충전이 꺼졌습니다: {{reason}}",
  },
  usage: {
    title: "크레딧", planCredits: "요금제", bonus: "보너스", purchased: "구매", held: "사용 중", debt: "결제 예정", available: "사용 가능",
    used: "요금제 크레딧 {{percent}}% 사용", resets: "요금제 크레딧은 {{date}}에 갱신됩니다", callsLeft: "≈ 평소 같은 요청 {{count}}회 더",
    warning80: "이번 달 크레딧을 대부분 사용했습니다.", exhausted: "크레딧을 모두 사용했습니다.", managePlan: "요금제 및 크레딧", buyCredits: "크레딧 구매",
  },
  history: { title: "결제 내역", empty: "아직 결제가 없습니다.", date: "날짜", item: "항목", amount: "금액", status: "상태", refund: "환불" },
  refundPolicy: "월간 요금제는 언제든 취소할 수 있으며 기간이 끝날 때까지 유지됩니다. 환불을 원하시면 지원팀에 문의하세요.",
  payment: { redirecting: "보안 결제 페이지를 여는 중…", success: "결제가 완료되었습니다. 요금제와 크레딧이 몇 초 안에 업데이트됩니다.", failed: "결제가 완료되지 않았습니다. 청구된 금액은 없습니다." },
  exhausted: {
    title: "크레딧", desc: "사용 한도에 도달해도 Work와 Npati Code를 계속 쓰려면 크레딧을 구매하거나 자동 충전을 켜세요.",
    descFree: "이번 달 무료 크레딧을 모두 사용했습니다. Npati 모델을 계속 쓰려면 업그레이드하거나 내 모델을 사용하세요.",
    buy: "크레딧 구매", autoReload: "자동 충전 켜기", upgrade: "요금제 업그레이드", useOwn: "내 모델 사용",
    resets: "무료 크레딧은 {{date}}에 갱신됩니다.", close: "닫기",
  },
  errors: {
    ALREADY_SUBSCRIBED: "이미 이 요금제를 사용 중입니다.", USE_DOWNGRADE: "하위 요금제는 현재 기간이 끝날 때 시작됩니다.",
    CREDITS_NOT_AVAILABLE_ON_PLAN: "크레딧은 Pro와 Business에서 구매할 수 있습니다.", AUTO_RELOAD_NOT_AVAILABLE_ON_PLAN: "자동 충전은 Pro와 Business에서 사용할 수 있습니다.",
    NO_SAVED_CARD: "카드로 한 번 결제해 카드를 저장하세요.", CAP_BELOW_PACK_PRICE: "월 한도는 팩 하나의 가격 이상이어야 합니다.",
    BILLING_UNAVAILABLE: "결제를 일시적으로 사용할 수 없습니다. 나중에 다시 시도하세요.", PAYMENT_PROVIDER_UNAVAILABLE: "결제 서비스를 사용할 수 없습니다. 나중에 다시 시도하세요.",
    default: "문제가 발생했습니다. 다시 시도하세요.",
  },
};
