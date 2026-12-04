import type { CreatorCabinetSchema } from "../../schema/creators";

export const settingsCardKo = { title: "Creator Program", desc: "신청서, 채널, 영상, 추천 링크와 보상." };

export const cabinetKo: CreatorCabinetSchema = {
  title: "Creator Program",
  intro: "신청서, 채널, 영상, 추천 링크와 보상을 한곳에서 확인하세요.",
  tabsLabel: "Creator Program 섹션",
  tabs: { overview: "개요", content: "콘텐츠", referrals: "추천", rewards: "보상" },
  empty: "아직 아무것도 없습니다.",
  states: {
    pending: "신청서를 검토 중입니다. 혜택은 담당자가 승인한 후에만 시작됩니다.",
    rejected: "신청서가 승인되지 않았습니다.", withdrawn: "신청서를 철회했습니다.", approved: "신청서가 승인되었습니다.",
    active: "Creator Program의 활성 파트너입니다.",
    expired: "파트너십이 종료되었습니다. 혜택과 추천 링크가 꺼져 있습니다.",
    suspended: "파트너십이 일시 중지되었습니다. 혜택과 추천 링크가 일시 중지되었습니다.",
  },
  withdraw: "신청 철회", withdrawConfirm: "신청서를 철회할까요? 나중에 다시 신청할 수 있습니다.", withdrawn: "신청서가 철회되었습니다.",
  applyAgain: "다시 신청", reapplyAfter: "{{date}} 이후에 다시 신청할 수 있습니다.",
  overview: {
    status: "상태", channel: "채널", noChannel: "아직 연결된 채널이 없습니다.", connectChannel: "YouTube 채널 연결",
    access: "크리에이터 권한", accessUntil: "{{date}}까지, {{days}}일 남음", accessLongTerm: "장기 크리에이터 권한",
    noAccess: "아직 Pro이 없습니다. 승인과 채널 확인 후 시작됩니다.",
    plan: "요금제와 한도", credits: "사용 가능 {{available}} 크레딧, 월 {{monthly}}",
    daily: "오늘 AI 요청 {{used}} / {{limit}}", codeRuns: "이번 달 Npati Code 샌드박스 실행 {{used}} / {{limit}}",
    limitsUnavailable: "지금은 요금제 한도를 불러올 수 없습니다.", nextSteps: "다음 단계",
    steps: {
      connect: "확인할 수 있도록 YouTube 채널을 연결하세요.",
      wait: "검토를 기다려 주세요. 담당자가 신청서를 확인하면 이메일로 알려 드립니다.",
      publish: "Npati Agent에 대한 솔직한 영상을 게시하고 받은 혜택을 공개한 뒤 「콘텐츠」에 링크를 추가하세요.",
      share: "「추천」의 추천 링크를 영상 설명에 넣으세요.",
      reapply: "허용되면 새 신청서를 보낼 수 있습니다.",
      renew: "파트너십을 계속하려면 Npati에 문의하세요.",
    },
    channelStates: { meets_criteria: "기준 충족", below_criteria: "기준 미달", manual_review: "수동 검토", pending: "확인 중", unavailable: "사용 불가" },
  },
  content: {
    title: "동영상, 쇼츠 또는 게시물 추가", intro: "Npati Agent에 관한 콘텐츠를 만드셨나요? 링크를 추가하세요: YouTube 동영상, 쇼츠(TikTok, 릴스, YouTube Shorts) 또는 게시물(LinkedIn, X, Facebook, Instagram). 저희 팀이 확인하고, 승인되면 ai.npati.com의 «Videos» 섹션에 표시되며 Pro가 연장됩니다: 동영상은 {{video}}일, 쇼츠나 게시물은 {{short}}일. 링크를 추가하면 그곳에 표시하는 것에 동의하게 됩니다.",
    url: "동영상, 쇼츠 또는 게시물 링크", urlHint: "예: https://www.youtube.com/watch?v=…, https://www.tiktok.com/@name/video/… 또는 https://www.linkedin.com/posts/…", submit: "추가", submitting: "추가 중",
    submitted: "추가되었습니다. 담당자가 확인합니다.", remove: "삭제", removeConfirm: "이 링크를 삭제할까요? Npati 홈페이지에서 사라집니다. 이 플랫폼의 30일 제한은 추가한 날부터 계속 계산됩니다.", removedNotice: "삭제되었습니다.", limitNote: "플랫폼(YouTube, TikTok, Instagram, Facebook, LinkedIn, X)마다 30일에 링크 1개.", disabledNoChannel: "먼저 YouTube 채널을 연결하고 확인하세요.",
    disabledNoYoutube: "영상 확인은 아직 사용할 수 없습니다.", disabledNotActive: "신청이 승인되면 동영상을 추가할 수 있습니다.",
    list: "내 동영상, 쇼츠, 게시물", empty: "아직 추가된 영상이 없습니다.",
    statuses: { submitted: "제출됨", removed: "삭제됨", pending_review: "검토 중", approved: "승인됨", rejected: "승인되지 않음", unavailable: "사용 불가" },
    published: "{{date}} 게시", views: "조회수 {{count}}", checked: "마지막 확인 {{date}}", notChecked: "아직 확인되지 않음", reason: "사유: {{reason}}",
    errors: {
      INVALID_VIDEO_URL: "YouTube, TikTok, Instagram, Facebook, LinkedIn 또는 X의 동영상, 쇼츠 또는 게시물 링크를 입력하세요.", PUBLICATION_LIMIT: "플랫폼마다 30일에 링크 1개를 추가할 수 있습니다. 다음은 {{date}}부터.", ALREADY_SUBMITTED: "이미 추가된 영상입니다.",
      VIDEO_NOT_FROM_YOUR_CHANNEL: "확인된 채널의 영상이 아닙니다.", VIDEO_NOT_PUBLIC: "영상은 공개 상태여야 합니다.",
      VIDEO_NOT_FOUND: "영상을 찾을 수 없거나 공개되지 않았습니다.", NO_VERIFIED_CHANNEL: "먼저 YouTube 채널을 연결하고 확인하세요.",
      YOUTUBE_NOT_CONFIGURED: "영상 확인은 아직 사용할 수 없습니다.", RATE_LIMITED: "오늘 추가한 영상이 너무 많습니다. 내일 다시 시도하세요.",
      generic: "영상을 추가하지 못했습니다. 다시 시도하세요.",
    },
  },
  referrals: {
    title: "내 추천 링크", link: "추천 링크", copy: "링크 복사", copied: "링크를 복사했습니다",
    copyFailed: "복사하지 못했습니다. 링크를 선택해 직접 복사하세요.", noLink: "파트너십이 활성화되면 추천 링크가 표시됩니다.",
    clicks: "클릭", registrations: "가입", paying: "유료 고객", scope: "Npati AI Agent, 전체 기간",
  },
  rewards: {
    trialTitle: "Pro", noTrial: "아직 Pro이 없습니다.", extensionsTitle: "동영상과 게시물로 받은 Pro 일수", extensionsNote: "승인된 동영상마다 Pro {{video}}일, 쇼츠나 게시물마다 {{short}}일이 추가됩니다(Pro가 끝난 뒤에도). Pro는 {{max}}일 넘게 앞서 연장되지 않으므로 링크가 더 적은 일수를 더할 수 있습니다. 새 링크가 없으면 Pro는 위 날짜에 끝나고 계정은 Free로 돌아갑니다.", noExtensions: "아직 연장 내역이 없습니다.",
    extension: "Pro +{{days}}일 → {{date}}까지", kinds: { video: "동영상 승인됨", short_post: "쇼츠 또는 게시물 승인됨", manual: "Npati가 추가" },
    commissionsTitle: "커미션", totals: { pending: "보류 중", available: "지급 대기", paid: "지급됨", reversed: "취소됨" },
    none: "아직 커미션이 없습니다.",
    payoutNote: "커미션은 환불 기간 동안 보류된 후 청구 환율에 따라 Npati Agent 잔액에 AI 크레딧으로 지급됩니다. 환불과 지불 거절이 발생하면 취소됩니다.",
    holdUntil: "{{date}}까지 보류", credits: "{{count}} 크레딧",
    statuses: { pending: "보류 중", available: "지급 대기", paid: "지급됨", reversed: "취소됨", rejected: "거절됨" },
  },
};
