/** The creator cabinet (/settings/creators/, stage 09): one page, four tabs. */
export interface CreatorCabinetSchema {
  title: string;
  intro: string;
  tabsLabel: string;
  tabs: { overview: string; content: string; referrals: string; rewards: string };
  empty: string;
  states: { pending: string; rejected: string; withdrawn: string; active: string; expired: string; suspended: string; approved: string };
  withdraw: string;
  withdrawConfirm: string;
  withdrawn: string;
  applyAgain: string;
  reapplyAfter: string;
  overview: {
    status: string;
    channel: string;
    noChannel: string;
    connectChannel: string;
    access: string;
    accessUntil: string;
    accessLongTerm: string;
    noAccess: string;
    plan: string;
    credits: string;
    daily: string;
    codeRuns: string;
    limitsUnavailable: string;
    nextSteps: string;
    steps: { connect: string; wait: string; publish: string; share: string; reapply: string; renew: string };
    channelStates: { meets_criteria: string; below_criteria: string; manual_review: string; pending: string; unavailable: string };
  };
  content: {
    title: string;
    intro: string;
    url: string;
    urlHint: string;
    submit: string;
    submitting: string;
    submitted: string;
    remove: string;
    removeConfirm: string;
    removedNotice: string;
    limitNote: string;
    disabledNoChannel: string;
    disabledNoYoutube: string;
    disabledNotActive: string;
    list: string;
    empty: string;
    statuses: { submitted: string; removed: string; pending_review: string; approved: string; rejected: string; unavailable: string };
    published: string;
    views: string;
    checked: string;
    notChecked: string;
    reason: string;
    errors: Record<string, string>;
  };
  referrals: {
    title: string;
    link: string;
    copy: string;
    copied: string;
    copyFailed: string;
    noLink: string;
    clicks: string;
    registrations: string;
    paying: string;
    scope: string;
  };
  rewards: {
    trialTitle: string;
    noTrial: string;
    extensionsTitle: string;
    extensionsNote: string;
    noExtensions: string;
    extension: string;
    kinds: { video: string; short_post: string; manual: string };
    commissionsTitle: string;
    totals: { pending: string; available: string; paid: string; reversed: string };
    none: string;
    payoutNote: string;
    holdUntil: string;
    credits: string;
    statuses: { pending: string; available: string; paid: string; reversed: string; rejected: string };
  };
}

/** Creator Program pages of the app: the application form (/creators/apply) and the status page (/settings/creators). */
export interface CreatorsSchema {
  settingsCard: { title: string; desc: string };
  cabinet: CreatorCabinetSchema;
  common: {
    kicker: string;
    back: string;
    loading: string;
    retry: string;
    unavailable: string;
    loadFailed: string;
  };
  apply: {
    title: string;
    intro: string;
    signInTitle: string;
    signInText: string;
    signIn: string;
    formTitle: string;
    required: string;
    fields: {
      displayName: string;
      displayNameHint: string;
      email: string;
      emailHint: string;
      platform: string;
      platformYoutube: string;
      channelUrl: string;
      channelUrlHint: string;
      language: string;
      topic: string;
      topicHint: string;
      about: string;
      aboutHint: string;
    };
    youtube: {
      title: string;
      text: string;
      connectAfter: string;
      notConfigured: string;
      googleNotice: string;
    };
    consent: {
      terms: string;
      termsLink: string;
      privacy: string;
      privacyLink: string;
    };
    submit: string;
    submitting: string;
    openingGoogle: string;
    invalid: {
      displayName: string;
      contentLanguage: string;
      contentTopic: string;
      channelUrl: string;
      about: string;
      acceptTerms: string;
      acceptPrivacy: string;
    };
    errors: {
      generic: string;
      network: string;
      EMAIL_NOT_VERIFIED: string;
      TERMS_OUTDATED: string;
      APPLICATION_EXISTS: string;
      ALREADY_APPROVED: string;
      REAPPLY_COOLDOWN: string;
      CREATOR_ACCESS_REVOKED: string;
      CREATOR_PROGRAM_DISABLED: string;
      ACCOUNT_NOT_ACTIVE: string;
      INVALID_CHANNEL: string;
      RATE_LIMITED: string;
    };
    existing: {
      title: string;
      pending: string;
      approved: string;
      cooldown: string;
      revoked: string;
      disabled: string;
      open: string;
    };
  };
  status: {
    title: string;
    intro: string;
    application: string;
    submittedOn: string;
    states: { pending: string; approved: string; rejected: string; withdrawn: string };
    pendingText: string;
    rejectedReason: string;
    none: string;
    apply: string;
    applied: string;
    youtubeTitle: string;
    youtubeConnected: string;
    youtubeNone: string;
    youtubeConnect: string;
    youtubeNotConfigured: string;
    youtubeReturned: string;
    youtubeFailed: string;
    youtubeReasons: Record<string, string>;
  };
}
