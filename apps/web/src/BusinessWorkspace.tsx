import { ChatContextSwitcherContext, BusinessSwitcher, expandDeleteConfirmationReply } from "./business-chat-context";
export { ChatContextSwitcherContext, BusinessSwitcher } from "./business-chat-context";
import { useChatSpeech } from "./use-chat-speech";
import { chatTimelinePresentation } from "./chat-timeline-presentation";
import { ChatLimitWarning } from "./billing/ChatLimitWarning";
import { textIn } from "./i18n";
import { useTranslation } from "./i18n";
import { developmentIsActive, type AgentReply, type ProjectCardData } from "@npati/shared";
import { defaultHybridRouter } from "@npati/shared/hybrid-router";
import { FormEvent, Fragment, KeyboardEvent as ReactKeyboardEvent, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router";
import { stripInternalChatActions } from "./ChatMessageContent";
import { readActiveCompanyId, writeActiveCompanyId } from "./active-company";
import { type ChatAttachmentInput } from "./ChatAttachments";
import { readSpeechAttachment } from "./chat-speech-attachment";
import { ChatThinking, isWebResearchProgress, useChatThinking, ResearchProgressPanel } from "./ResearchProgress";
import { cancelChatStream, streamChat } from "./chat-stream";
import { InboxSubmission, inboxActive } from "./code-inbox-client";
import { useCodeInbox } from "./use-code-inbox";
import { projectConversationUrl } from "./chat-development-view";
import { chatCardLabels } from "./chat-card-i18n";
import { useChatResearchProgress } from "./use-chat-research-progress";
import { useChatOpeningPosition } from "./use-chat-opening-position";
import { mergeConversationMessages } from "./chat-timeline";
import { useChatFollowBottom } from "./use-chat-follow-bottom";
import { ChatDevelopmentProgress } from "./ChatDevelopmentProgress";
import { useChatDevelopment } from "./use-chat-development";
import { BusinessChatComposer, type ChatComposerDraft } from "./business-workspace-composer";
import { chatOpenData, type ChatProjectThumbnails } from "./chat-open";
import { registerChatTurn } from "./chat-activity";
import { ChatMessageRow, useChatRowActions } from "./chat-message-row";
import { detectChatMutationOperation, mutationProgressTargets } from "./chat-mutation-progress";
import { api, useWorkspace } from "./business-workspace-shared";
import { FloatingNotice, Message } from "./business-workspace-cards";
import { ChatPreviewOpenContext, ChatProjectThumbnailsContext } from "./ChatProjectPreviewCard";
import { ChatFileViewerProvider } from "./ChatFileViewer";
import { ChatPreviewPanelProvider } from "./ChatPreviewPanel";
import { ChatRunApprovals } from "./ChatRunApprovals";
import { messageLanguage } from "./approval-i18n";
export * from "./business-workspace-page-views";
export * from "./business-workspace-cards";
export * from "./business-workspace-shared";

// Earlier messages load before the top is reached, so the view never stops at the very top while they arrive.
const EARLIER_MESSAGES_THRESHOLD_PX = 600;
type ConversationPage = { messages: Message[]; earlier?: number; cursor?: string | null; company?: { id: string; name: string } | null; projectThumbnails?: ChatProjectThumbnails };

export function BusinessChatPage({ initialPrompt = "", initialConversationId, neutralChat = false, companyId }: { initialPrompt?: string; initialConversationId?: string; neutralChat?: boolean; companyId?: string }) {
  const { t, language } = useTranslation();
  const [chatSearch] = useSearchParams();
  const isNeutral = neutralChat || Boolean(chatSearch.get("project")) || Boolean(chatSearch.get("company"));
  const { overview } = useWorkspace();
  const business = (isNeutral || companyId) ? null : overview?.currentBusiness;
  const contextSwitcher = useContext(ChatContextSwitcherContext);
  const navigate = useNavigate();
  const [selectedProject, setSelectedProject] = useState<{ companyId: string; projectId: string; conversationId: string | null } | null>(() => {
    const projectId = chatSearch.get("project"); const selectedCompany = chatSearch.get("company");
    return projectId && selectedCompany ? { projectId, companyId: selectedCompany, conversationId: initialConversationId ?? null } : null;
  });
  const [entryProjectCard, setEntryProjectCard] = useState<ProjectCardData | null>(null);
  const [selected, setSelected] = useState<string | null>(null); const [earlierMessages, setEarlierMessages] = useState(0);
  const loadingEarlierRef = useRef(false);
  // Earlier messages load on the user's own scroll, not on the scroll that opens the chat at its end.
  const userScrolledRef = useRef(false);
  const earlierAnchorRef = useRef<{ id: string; offset: number } | null>(null);
  // The oldest loaded message id: the history cursor for the next earlier page.
  const earlierCursorRef = useRef<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const draftRef = useRef<ChatComposerDraft>(null);
  const setInput = (value: string) => draftRef.current?.setInput(value);
  const [messageThumbnails, setMessageThumbnails] = useState<ChatProjectThumbnails>({});
  const [attachments, setAttachments] = useState<ChatAttachmentInput[]>([]);
  const [chatMode, setChatMode] = useState<"none" | "private" | "tts">("none");
  const noMemory = chatMode === "private";
  const ttsEnabled = chatMode === "tts";
  // Work mode is a per-tab convenience; Chat is the default when storage is unavailable.
  // The switch is hidden, so a tab must not start in a mode it can no longer leave.
  const [workMode, setWorkMode] = useState<"chat" | "code">("chat");
  const changeWorkMode = (mode: "chat" | "code") => { setWorkMode(mode); try { sessionStorage.setItem("npati_work_mode", mode); } catch {} };

  useEffect(() => {
    try {
      localStorage.removeItem("npati_chat_tts_enabled");
    } catch {}
  }, []);

  const [sending, setSending] = useState(false);
  const codeInbox = useCodeInbox(selected, sending);
  useEffect(() => {
    if (codeInbox.session && codeInbox.snapshot?.phase === "settled") {
      window.dispatchEvent(new CustomEvent("npati-code-project-updated", { detail: { projectId: codeInbox.session.projectId } }));
    }
  }, [codeInbox.session?.projectId, codeInbox.snapshot?.phase, codeInbox.snapshot?.runId]);
  const [inboxSubmitting, setInboxSubmitting] = useState(false);
  // Moving into the conversation a failed message created must keep the failure notice the person still needs to read.
  const keepNoticeOnSelectRef = useRef(false);
  // A failure from the message that created this conversation, carried here by the navigation; it stays while the person
  // is in that conversation, however often the selection settles after the route mounts.
  const routeLocation = useLocation();
  const carriedNotice = routeLocation.state as { chatNotice?: unknown; chatNoticeFor?: unknown } | null;
  useEffect(() => {
    if (keepNoticeOnSelectRef.current) { keepNoticeOnSelectRef.current = false; return; }
    if (typeof carriedNotice?.chatNotice === "string" && (!selected || carriedNotice.chatNoticeFor === selected)) return;
    setNotice("");
  }, [selected, codeInbox.session?.sessionId]);
  useEffect(() => {
    if (typeof carriedNotice?.chatNotice === "string" && carriedNotice.chatNotice) setNotice(carriedNotice.chatNotice);
  }, [routeLocation.key]);
  const inboxSubmission = useRef(new InboxSubmission());
  const inboxMutationBusy = useRef(false);
  const draftVersion = useRef(0);
  const selectedChatRef = useRef(selected); selectedChatRef.current = selected;
  const chatSubmissionBusy = useRef(false);
  const [streamingResponse, setStreamingResponse] = useState(false);
  const [notice, setNotice] = useState(""); const [replyMeta, setReplyMeta] = useState<AgentReply | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(() => Boolean(initialConversationId));
  // Where this chat last worked: the project of its newest card (a request, a reply or the project it was opened with).
  const latestCard = useMemo(() => [...messages].reverse().find(item => item.projectCard)?.projectCard, [messages]);
  const development = useChatDevelopment({
    latestProjectId: latestCard ? latestCard.projectId ?? latestCard.id : undefined,
    companyId: companyId ?? readActiveCompanyId(),
    conversationId: selected,
    businessId: business?.id,
    onConversation: (id, preserve) => { void loadConversations(id, preserve ?? true); },
    onError: setNotice,
    onAccepted: (message) => {
      cancelOpeningPosition();
      resetProgress();
      thinking.start(message);
      setInput("");
      const userMsg: Message = { id: `opt-u-${crypto.randomUUID()}`, role: "user", content: message, createdAt: new Date().toISOString() };
      setMessages(curr => mergeConversationMessages(curr, [userMsg]));
      setActiveTurn(message);
      followBottomRef.current = true;
      window.requestAnimationFrame(() => scrollToBottom("auto"));
    },
    // The message goes through the ordinary chat next; its own send shows it again, so the development bubble goes.
    onDeclined: (message) => {
      setMessages(curr => {
        const index = curr.map(item => item.id.startsWith("opt-u-") && item.role === "user" && item.content === message).lastIndexOf(true);
        return index < 0 ? curr : curr.filter((_, position) => position !== index);
      });
    },
    busy: sending || inboxSubmitting || inboxActive(codeInbox.snapshot),
    onSession: codeInbox.accept,
    boundSessionId: codeInbox.session?.sessionId
  });
  const projectThumbnails = useMemo(() => ({ ...development.projectThumbnails, ...messageThumbnails }), [development.projectThumbnails, messageThumbnails]);
  const entryProjectId = selectedProject?.projectId ?? chatSearch.get("project");
  const entryCompanyId = selectedProject?.companyId ?? chatSearch.get("company");
  const latestProjectId = latestCard && (latestCard.projectId ?? latestCard.id);
  const needsEntryProject = Boolean(entryProjectId && entryCompanyId && entryProjectId !== latestProjectId && entryProjectId !== development.project?.projectId);
  const openingTimeline = Boolean(initialConversationId && (loadingHistory || !development.processesReady));
  const waitingForProjectTimeline = openingTimeline && !sending && Boolean(loadingHistory || latestCard || entryProjectId || development.project);
  const openingProjectChat = development.openingProjectChat || Boolean(initialConversationId && loadingHistory);
  useEffect(() => {
    if (openingTimeline || openingProjectChat || !needsEntryProject || !entryProjectId || !entryCompanyId) return;
    const controller = new AbortController();
    void api<{ id: string; name: string; status: string; framework?: string; previewUrl?: string; type: string }>(
      `/companies/${encodeURIComponent(entryCompanyId)}/projects/${encodeURIComponent(entryProjectId)}`, { signal: controller.signal }
    ).then(project => {
      if (!controller.signal.aborted) setEntryProjectCard({ id: project.id, projectId: project.id, companyId: entryCompanyId, name: project.name, status: project.status, framework: project.framework, previewUrl: project.previewUrl, kind: project.type === "code_project" ? "code_project" : "website_project" });
    }).catch(error => { if (!controller.signal.aborted) setNotice(error instanceof Error ? error.message : "Project unavailable"); });
    return () => controller.abort();
  }, [entryProjectId, entryCompanyId, needsEntryProject, openingTimeline, openingProjectChat]);
  // A project created in this chat becomes its selection: Preview and follow-ups no longer use the empty entry project.
  // A chat opened for one project ("Edit in chat" on its card) keeps that project: the chat's newest card, already there
  // when the page opened, is not a new project and must not replace it (V6 step 04: a game's edits went to the site).
  const entryProject = useRef<{ projectId: string | null; preexisting?: string }>({ projectId: chatSearch.get("project") });
  useEffect(() => {
    const p = development.project;
    if (!(p?.projectId && p.companyId && selected && p.conversationId === selected)) return;
    const entry = entryProject.current;
    if (entry.projectId && entry.projectId !== p.projectId && entry.preexisting === undefined) { entry.preexisting = p.projectId; return; }
    if (entry.projectId && p.projectId === entry.preexisting && !developmentIsActive(p)) return;
    setSelectedProject(current => current && current.projectId === p.projectId && current.conversationId === selected ? current : { companyId: p.companyId, projectId: p.projectId!, conversationId: selected });
  }, [development.project?.projectId, development.project?.status, selected]);
  // Open Previews of this chat survive a card moving to the newest reply; another chat starts with none.
  const openPreviews = useMemo(() => new Set<string>(), [selected]);
  const handleModeChange = (mode: "none" | "private" | "tts") => setChatMode(mode);
  const { ttsVoice, isGeneratingSpeech, handleTtsVoiceChange, generateSpeechForInput } = useChatSpeech(setAttachments, setNotice);
  const streamEndRef = useRef<HTMLDivElement>(null);
  const messageStreamRef = useRef<HTMLDivElement>(null);
  const activeTurnRef = useRef<HTMLElement>(null);
  const latestMessageRef = useRef<HTMLElement>(null);
  const [activeTurn, setActiveTurn] = useState("");
  const [openingPosition, setOpeningPosition] = useState<string | null>(null);
  const cancelOpeningPosition = useChatOpeningPosition(messageStreamRef, openingPosition, sending);

  const followBottomRef = useRef(true);
  const scrollToBottom = useCallback((behavior: ScrollBehavior = "smooth") => {
    if (!followBottomRef.current) return;
    if (messageStreamRef.current) {
      messageStreamRef.current.scrollTo({
        top: messageStreamRef.current.scrollHeight,
        behavior,
      });
    }

  }, []);

  const flushDeltasRef = useRef<(() => void) | null>(null);
  const {
    progressEvents,
    visibleProgressCount,
    presentingProgressEvent,
    progressComplete,
    progressFailed,
    setProgressFailed,
    markComplete,
    enqueueProgress,
    resetProgress,
  } = useChatResearchProgress(flushDeltasRef);
  const progressLanguage = messageLanguage([...messages].reverse().find(message => message.role === "user")?.content, development.project?.responseLanguage ?? language);
  const streamControllerRef=useRef<{controller:AbortController;streamId:string;stopRequested?:boolean}|null>(null);
  const thinking = useChatThinking({
    busy: sending || development.submitting || development.isActive || inboxActive(codeInbox.snapshot),
    streaming: streamingResponse, text: textIn(progressLanguage, "chat.thinking"), items: development.project?.progress, events: progressEvents,
    runIds: [...Object.keys(development.project?.runStatuses ?? {}), development.project?.runId, development.project?.initialRunId].filter((id): id is string => Boolean(id)),
  });
  const suggestions = useMemo(
    () => business
      ? ["What should I focus on this week?", "Review my current goals", "Help me improve my offer"]
      : ["Help me brainstorm business ideas", "How do I research market demand?", "Explain how Npati Agent works"],
    [business?.id]
  );
  const prevBusinessIdRef = useRef(business?.id);
  const selectedRef = useRef(selected);
  const historyLoadVersionRef = useRef(0);
  selectedRef.current = selected;
  useEffect(() => {
    if (!sending || !selected) return;
    return registerChatTurn(selected, async () => {
      const active = streamControllerRef.current;
      if (!active || selectedRef.current !== selected) return;
      active.stopRequested = true;
      if (!await cancelChatStream(active.streamId)) throw new Error("Stream cancellation was not confirmed");
      active.controller.abort(new DOMException("Stopped", "AbortError"));
    });
  }, [sending, selected]);
  const { rowActions, rowStateRef } = useChatRowActions({ setInput, setSelectedProject, selectedRef, latestMessageRef, activeTurnRef });

  /** Prepends the previous page of the open chat and keeps the visible message in place. */
  async function loadEarlierMessages() {
    const id = selectedRef.current, stream = messageStreamRef.current;
    if (!id || business || earlierMessages <= 0 || loadingEarlierRef.current || !stream) return;
    loadingEarlierRef.current = true;
    try {
      const page = await api<ConversationPage>(`/conversations/${id}/messages?before=${encodeURIComponent(earlierCursorRef.current ?? String(earlierMessages))}`);
      if (selectedRef.current !== id) return;
      // The first visible message keeps its place on screen. Only the shift left after the browser's own scroll
      // anchoring is corrected (none at the very top, where browsers do not anchor), so the view never moves twice.
      const top = stream.getBoundingClientRect().top;
      const first = [...stream.querySelectorAll<HTMLElement>("[data-message-id]")].find((element) => element.getBoundingClientRect().bottom > top);
      earlierAnchorRef.current = first ? { id: first.dataset.messageId!, offset: first.getBoundingClientRect().top - top } : null;
      followBottomRef.current = false;
      setMessages((current) => [...page.messages.filter((message) => !current.some((item) => item.id === message.id)), ...current]);
      if (page.projectThumbnails) setMessageThumbnails(current => ({ ...page.projectThumbnails, ...current }));
      setEarlierMessages(page.earlier ?? 0);
      earlierCursorRef.current = page.cursor ?? earlierCursorRef.current;
    } catch {
      // The loaded page stays as it is; scrolling up again retries.
    } finally {
      loadingEarlierRef.current = false;
    }
  }

  async function loadConversations(preferred?: string, preserveActiveTurn = false) {
    const loadVersion = ++historyLoadVersionRef.current;
    const base = business ? `/businesses/${business.id}/conversations` : "/conversations";
    if (loadVersion !== historyLoadVersionRef.current) return [] as Message[];
    const next = preferred ?? null; setSelected(next);
    if (next) {
      let loaded: Message[] = [];
      let thumbnails: ChatProjectThumbnails | undefined;
      try {
        if (business) loaded = (await api<{ messages: Message[] }>(`${base}/${next}`)).messages;
        else {
          // A chat opens with its latest messages from the page's single open request; a refresh after a turn
          // reads only the latest page. Earlier messages load when the user scrolls up.
          const opened = preserveActiveTurn ? null : chatOpenData(next);
          const snapshot = opened ? await opened : null;
          const page = snapshot ? snapshot.conversation : await api<ConversationPage>(`/conversations/${next}/messages`);
          thumbnails = snapshot?.projectThumbnails ?? (page && "projectThumbnails" in page ? page.projectThumbnails : undefined);
          loaded = (page?.messages ?? []) as Message[];
          setEarlierMessages(page?.earlier ?? 0);
          // The chat selects the company it worked in, as the user expects on opening it (owner decision, V6 step 14).
          const chatCompany = page?.company;
          if (loadVersion === historyLoadVersionRef.current && chatCompany?.id && chatCompany.id !== companyId) {
            writeActiveCompanyId(chatCompany.id);
            window.dispatchEvent(new CustomEvent("npati:company-changed", { detail: { action: "select", companyId: chatCompany.id, companyName: chatCompany.name } }));
          }
          // A refresh after a turn keeps the earlier pages already shown and their cursor.
          if (!preserveActiveTurn || earlierCursorRef.current === null) earlierCursorRef.current = page?.cursor ?? (loaded[0]?.id ?? null);
        }
      } catch {
        try {
          // Without the combined open request the chat still shows its latest page.
          const page = await api<ConversationPage>(`/conversations/${next}${business ? "" : "/messages"}`);
          loaded = page.messages;
          thumbnails = page.projectThumbnails;
          setEarlierMessages(page.earlier ?? 0);
        } catch {}
      }
      if (loadVersion !== historyLoadVersionRef.current) return [] as Message[];
      if (thumbnails || !preserveActiveTurn) setMessageThumbnails(current => preserveActiveTurn ? { ...current, ...thumbnails } : thumbnails ?? {});
      if (loaded.length > 0) {
        // The active turn already has stable React keys and the final streamed text.
        // Replacing it with persisted message IDs remounts both bubbles and flashes.
        if (preserveActiveTurn) {
          setMessages(current => mergeConversationMessages(current, loaded));
          return loaded;
        }
        setMessages(loaded);
        followBottomRef.current = false;
        setOpeningPosition(`${next}:${loadVersion}`);
        return loaded;
      }
    }
    if (!preserveActiveTurn) {
      setMessages([]);
      setMessageThumbnails({});
    }
    return [] as Message[];
  }
  useEffect(() => {
    const businessChanged = prevBusinessIdRef.current !== business?.id;
    prevBusinessIdRef.current = business?.id;

    if (businessChanged && (selectedRef.current || messages.length > 0)) {
      void loadConversations(selectedRef.current ?? undefined, true);
      return;
    }

    if (initialConversationId && selectedRef.current === initialConversationId) {
      return;
    }

    followBottomRef.current = false;
    userScrolledRef.current = false;
    earlierAnchorRef.current = null;
    setOpeningPosition(null);
    setSelected(initialConversationId ?? null);
    setReplyMeta(null);
    // Opening the conversation a failed message created keeps that failure on screen.
    if (!(typeof carriedNotice?.chatNotice === "string" && carriedNotice.chatNoticeFor === initialConversationId)) setNotice("");
    if (!initialConversationId || !selectedRef.current) {
      setActiveTurn("");
      resetProgress();
    }
    if (initialConversationId) {
      setMessages([]);
      setActiveTurn("");
      setLoadingHistory(true);
      void loadConversations(initialConversationId).finally(() => setLoadingHistory(false));
    } else {
      setMessages([]);
      setLoadingHistory(false);
      void loadConversations();
    }
  }, [business?.id, initialConversationId]);
  useEffect(() => {
    const handleImageLoaded = () => {
      if (!activeTurn) {
        scrollToBottom("auto");
      }
    };
    window.addEventListener("npati:chat-image-loaded", handleImageLoaded);
    return () => window.removeEventListener("npati:chat-image-loaded", handleImageLoaded);
  }, [activeTurn, scrollToBottom]);
  useLayoutEffect(() => {
    const anchor = earlierAnchorRef.current, stream = messageStreamRef.current;
    if (!anchor || !stream) return;
    earlierAnchorRef.current = null;
    const element = stream.querySelector<HTMLElement>(`[data-message-id="${CSS.escape(anchor.id)}"]`);
    const shift = element ? element.getBoundingClientRect().top - stream.getBoundingClientRect().top - anchor.offset : 0;
    // Instant: the chat area scrolls smoothly by default, and an animated correction would leave the view at the top.
    if (Math.abs(shift) > 1) stream.scrollTo({ top: stream.scrollTop + shift, behavior: "instant" as ScrollBehavior });
  }, [messages]);
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => scrollToBottom("auto"));
    return () => window.cancelAnimationFrame(frame);
  }, [messages, sending, scrollToBottom]);
  useEffect(() => () => {
    streamControllerRef.current?.controller.abort();
  }, []);
  async function submitInbox(mode: "queue" | "steer", text: string, version: number) {
    const session = codeInbox.session;
    if (!session || !text || inboxMutationBusy.current) return;
    if (attachments.length || noMemory || ttsEnabled) { setNotice(t("codeInbox.textOnly")); return; }
    cancelOpeningPosition();
    followBottomRef.current = true;
    const generation = codeInbox.generation.current;
    inboxMutationBusy.current = true; setInboxSubmitting(true);
    try {
      await inboxSubmission.current.send(session, text, mode, { version, generation,
        currentVersion: () => draftVersion.current, currentGeneration: () => codeInbox.generation.current,
        apply: (next) => { codeInbox.applySnapshot(next, session.sessionId); if (next.receipt && !next.receipt.completion) setMessages(current => mergeConversationMessages(current,[{id:"inbox:"+next.receipt!.id,role:"user",content:next.receipt!.text,createdAt:next.receipt!.createdAt ?? new Date().toISOString()}])); },
        clear: () => { draftVersion.current++; setInput(""); },
      });
      if (generation !== codeInbox.generation.current) return;
      // The server may turn a late steer into next-turn. The pending panel uses the receipt target.
      setNotice("");
    } catch (reason) {
      if (generation === codeInbox.generation.current) setNotice(reason instanceof Error ? reason.message : t("common.error"));
      // Leave the draft and retry identity intact, including an ambiguous transport failure.
    } finally {
      inboxMutationBusy.current = false; setInboxSubmitting(false);
    }
  }
  /**
   * While a run waits for an answer, the next message is that answer. The waiting run does not continue by itself, so
   * the answer is recorded on the question and then sent as the next turn, whose history already holds the question.
   */
  async function answerWaitingQuestion(text: string): Promise<"answered" | "stopped" | false> {
    const session = codeInbox.session, runId = codeInbox.snapshot?.runId ?? development.project?.runId, company = session?.companyId;
    if (!session || !runId || !text || !company) return false;
    const path = `/companies/${encodeURIComponent(company)}/code`;
    const pending = await api<{ waiting: boolean; question: { id: string; revision: number } | null; runStatus?: string | null }>(`${path}/runs/${encodeURIComponent(runId)}/question`).catch(() => null);
    // A run that stopped (an answered question, a server restart) still marks its session busy, but nothing reads that queue.
    if (!pending?.waiting || !pending.question) return ["interrupted", "failed", "cancelled", "completed"].includes(pending?.runStatus ?? "") ? "stopped" : false;
    await api(`${path}/sessions/${encodeURIComponent(session.sessionId)}/questions/${encodeURIComponent(pending.question.id)}/answer`, { method: "POST", body: JSON.stringify({ revision: pending.question.revision, freeAnswer: text }) });
    return "answered";
  }
  async function submit(event: FormEvent, input: string) {
    event.preventDefault();
    if (openingProjectChat) return; // the draft stays; the chat it belongs to is still opening
    const message = input.trim();
    const submittedDraftVersion = draftVersion.current;
    if (!noMemory && !attachments.length && !sending && !chatSubmissionBusy.current && await development.submit(message)) return;
    const boundProjectId = development.activeProject?.projectId ?? (selectedProject?.conversationId === selected ? selectedProject.projectId : undefined) ?? development.project?.projectId ?? codeInbox.session?.projectId;
    const nextIntent = defaultHybridRouter.classifyProject({ message, activeProjectId: boundProjectId, activeCompanyId: companyId ?? readActiveCompanyId() });
    const createsProject = nextIntent.intent === "CREATE_WEBSITE" || nextIntent.intent === "CREATE_PROJECT";
    // The inbox queues work for its own session; a request for another project of this chat goes through routing.
    // An answer, or a message after a stopped run, starts the next turn instead of waiting in that run's queue.
    const heldRunDone = codeInbox.active && await answerWaitingQuestion(message);
    if (codeInbox.active && !heldRunDone && !createsProject && (!boundProjectId || codeInbox.session?.projectId === boundProjectId) && (codeInbox.snapshot ? true : await codeInbox.confirmActive())) { await submitInbox("queue", message, submittedDraftVersion); return; }
    if ((!message && attachments.length === 0) || sending || chatSubmissionBusy.current) return;
    chatSubmissionBusy.current = true;
    const restoreDraft = (savedAttachments: ChatAttachmentInput[]) => {
      if (draftVersion.current === submittedDraftVersion && selectedChatRef.current === conversationAtSubmit) { setInput(message); setAttachments(savedAttachments); }
    };
    const requestMessage = expandDeleteConfirmationReply(message, messages);
    const conversationAtSubmit = selected;
    // An earlier history request must not replace the optimistic turn after it starts.
    historyLoadVersionRef.current += 1;
    const privateRequest = noMemory;
    const optimisticId = `pending-${crypto.randomUUID()}`;
    let sentAttachments = [...attachments];

    if (ttsEnabled && message && !sentAttachments.some((item) => item.kind === "audio")) {
      const speech = await readSpeechAttachment(message, ttsVoice);
      if (speech.attachment) sentAttachments.push(speech.attachment);
      if (speech.notice) setNotice(speech.notice);
    }

    const optimisticContent = message;
    cancelOpeningPosition();
    thinking.start(message);
    const mutationContext = companyId ? "company" : business ? "business" : "none";
    const pendingMutation = detectChatMutationOperation(requestMessage, mutationContext);
    const mutationTargets = pendingMutation
      ? mutationProgressTargets(requestMessage, mutationContext)
      : [];
    setActiveTurn(optimisticContent);
    const optimisticMessage: Message = { id: optimisticId, role: "user", content: optimisticContent, createdAt: new Date().toISOString(), attachments: sentAttachments };
    setMessages((current) => [...current, optimisticMessage]);
    resetProgress();
    for (const mutationTarget of mutationTargets) enqueueProgress({ type: "action_started", ...mutationTarget, timestamp: new Date().toISOString() });
    setSending(true); setStreamingResponse(false); setNotice("");
    if (draftVersion.current === submittedDraftVersion) { setInput(""); setAttachments([]); }
    setReplyMeta(null);
    followBottomRef.current = true;
    window.requestAnimationFrame(() => scrollToBottom("auto"));
    const assistantId = crypto.randomUUID();
    let receivedDelta = false;
    let rawAssistantContent = "";
    const controller = new AbortController(), streamId = crypto.randomUUID();
    streamControllerRef.current = { controller, streamId };

    // Streamed text is applied at most once per frame: many small deltas would otherwise re-render the list each.
    let deltaFrame = 0;
    const appendDelta = (chunk: string) => {
      rawAssistantContent += chunk;
      if (!deltaFrame) deltaFrame = window.requestAnimationFrame(commitDelta);
    };
    const settleDelta = () => {
      if (!deltaFrame) return;
      window.cancelAnimationFrame(deltaFrame);
      commitDelta();
    };
    const commitDelta = () => {
      deltaFrame = 0;
      const visibleContent = stripInternalChatActions(rawAssistantContent, true);
      if (!visibleContent.trim()) return;
      if (!receivedDelta) {
        receivedDelta = true;
        scrollToBottom("auto");
      }
      setStreamingResponse(true);
      setMessages((current) => {
        const found = current.some((item) => item.id === assistantId);
        return found
          ? current.map((item) => (item.id === assistantId ? { ...item, content: visibleContent } : item))
          : [...current, { id: assistantId, role: "assistant", content: visibleContent, createdAt: new Date().toISOString() }];
      });
      // Do NOT scroll to bottom! Keep user reading from the top!
    };

    const activeCompanyForRequest = (!createsProject ? (development.activeProject ?? development.project)?.companyId : null) ?? (!createsProject && selectedProject?.conversationId === selected ? selectedProject.companyId : null) ?? companyId ?? readActiveCompanyId();
    let activeProjectId: string | undefined;
    const projectIntent = defaultHybridRouter.classifyProject({ message: requestMessage, activeProjectId: boundProjectId, activeCompanyId: activeCompanyForRequest });
    const isNewProjectRequest = projectIntent.intent === "CREATE_WEBSITE" || projectIntent.intent === "CREATE_PROJECT";
    if (!isNewProjectRequest) {
      // The chat's selection follows its newest development project and the server's routed replies.
      if (development.activeProject?.companyId === activeCompanyForRequest) activeProjectId = development.activeProject.projectId;
      else if (selectedProject?.conversationId === selected && selectedProject.companyId === activeCompanyForRequest) activeProjectId = selectedProject.projectId;
      else if (development.project?.companyId === activeCompanyForRequest) activeProjectId = development.project.projectId;
      else if (latestCard?.companyId === activeCompanyForRequest) activeProjectId = latestCard.projectId ?? latestCard.id;
      try {
        const stored = sessionStorage.getItem("npati_active_project");
        if (stored) {
          const active = JSON.parse(stored) as { companyId?: string; projectId?: string; conversationId?: string };
          if (!activeProjectId && selected && active.conversationId === selected && active.companyId === activeCompanyForRequest) activeProjectId = active.projectId;
        }
      } catch {}
    }
    let startedConversationId: string | undefined;
    let streamedCompanyId: string | undefined;
    try {
      const result = await streamChat<AgentReply>({
        message: requestMessage,
        conversationId: selected ?? undefined,
        attachments: sentAttachments,
        contextType: activeProjectId ? "project" : companyId ? "company" : (business ? "business" : "none"),
        ...(activeCompanyForRequest && (companyId || activeProjectId) ? { companyId: activeCompanyForRequest } : {}),
        ...(activeProjectId ? { projectId: activeProjectId } : {}),
        ...(workMode === "code" ? { mode: "code" as const } : {}),
        noMemory: privateRequest,
        streamId,
      }, enqueueProgress, {
        signal: controller.signal,
        onCodeSession: (session) => { if (streamControllerRef.current?.controller === controller && selectedChatRef.current === conversationAtSubmit) codeInbox.accept(session, conversationAtSubmit); },
        onCodeInbox: (sessionId) => { if (streamControllerRef.current?.controller === controller) codeInbox.refresh(sessionId); },
        onConversation: (id) => { startedConversationId = id; },
        onCompanyCreated: ({ id, name }) => {
          if (controller.signal.aborted || streamControllerRef.current?.controller !== controller || selectedChatRef.current !== conversationAtSubmit) return;
          streamedCompanyId = id;
          writeActiveCompanyId(id);
          window.dispatchEvent(new CustomEvent("npati:company-changed", { detail: { action: "create", companyId: id, companyName: name } }));
        },
        onDelta: appendDelta,
      });
      const finalMutationTarget = mutationTargets.at(-1);
      if (finalMutationTarget) enqueueProgress({ type: "action_completed", ...finalMutationTarget, timestamp: new Date().toISOString() });
      settleDelta();
      setReplyMeta(result);
      const cleanedMessage = stripInternalChatActions(result.message ?? "").trim();
      if ((result as any)?.businessAction) {
        window.dispatchEvent(new CustomEvent("npati:business-changed", { detail: (result as any).businessAction }));
      }
      if (result.companyAction && !(result.companyAction.action === "create" && result.companyAction.companyId === streamedCompanyId)) {
        if (result.companyAction.action === "create" && !companyId && !readActiveCompanyId()) writeActiveCompanyId(result.companyAction.companyId);
        if (result.companyAction.action === "delete" && readActiveCompanyId() === result.companyAction.companyId) writeActiveCompanyId("");
        window.dispatchEvent(new CustomEvent("npati:company-changed", { detail: result.companyAction }));
      } else if (!streamedCompanyId) {
        window.dispatchEvent(new CustomEvent("npati:company-changed", { detail: { action: "refresh" } }));
      }
      if ((result as any)?.goalAction) {
        window.dispatchEvent(new CustomEvent("npati:goals-changed", { detail: (result as any).goalAction }));
      }
      if (result.activeContext?.projectId) {
        // The server may route a follow-up to another project of this chat ("У грі …"); later turns continue there.
        if (result.activeContext.companyId && selectedProject?.conversationId === conversationAtSubmit && selectedChatRef.current === conversationAtSubmit) setSelectedProject({ companyId: result.activeContext.companyId, projectId: result.activeContext.projectId, conversationId: selectedProject.conversationId });
        window.dispatchEvent(new CustomEvent("npati-code-project-updated", { detail: { projectId: result.activeContext.projectId } }));
        try {
          sessionStorage.setItem("npati_active_project", JSON.stringify({ companyId: result.activeContext.companyId, projectId: result.activeContext.projectId, conversationId: result.conversationId ?? selected }));
          if (result.activeContext.companyId && result.activeContext.companyId !== streamedCompanyId && !readActiveCompanyId()) writeActiveCompanyId(result.activeContext.companyId);
        } catch {}
      }
      setMessages((currentMessages) => {
        const current = currentMessages.map(item => item.id === optimisticId && result.userMessage ? { ...item, ...result.userMessage } : item);
        const found = current.some((item) => item.id === assistantId);
        if (!cleanedMessage) return current.filter((item) => item.id !== assistantId);
        return found
          ? current.map((item) => item.id === assistantId ? { ...item, ...result.assistantMessage, content: cleanedMessage, projectCard: result.projectCard } : item)
          : [...current, { id: assistantId, role: "assistant", content: cleanedMessage, projectCard: result.projectCard, createdAt: new Date().toISOString(), ...result.assistantMessage }];
      });
      if (!privateRequest && result.conversationId) {
        if (selectedChatRef.current === conversationAtSubmit) codeInbox.bindConversation(result.conversationId);
        setSelected(result.conversationId);
        window.history.replaceState(
          { ...window.history.state, usr: business ? { businessId: business.id } : { neutralChat: true } },
          "",
          projectConversationUrl(result.conversationId, result.activeContext?.projectId ? result.activeContext : activeProjectId && activeCompanyForRequest ? { companyId: activeCompanyForRequest, projectId: activeProjectId } : undefined, chatSearch)
        );
        if (companyId && result.activeContext?.contextType === "none") {
          navigate(`/c/${result.conversationId}`, { replace: true, state: { neutralChat: true } });
        } else if (window.location.pathname.startsWith("/b/")) {
          navigate(`/c/${result.conversationId}`, { replace: true });
        }
        const firstAttachmentName = sentAttachments[0]?.name;
        const titleSource = message || firstAttachmentName || "New conversation";
        const title = Array.from(titleSource.replace(/[\n\r\t]+/g, " ").replace(/\s+/g, " ").trim()).slice(0, 72).join("") || "New conversation";
        window.dispatchEvent(new CustomEvent("npati:conversations-changed", {
          detail: conversationAtSubmit ? undefined : {
            conversation: {
              id: result.conversationId,
              title,
              updatedAt: new Date().toISOString(),
              businessId: business?.id ?? null,
              businessName: business?.name ?? "",
            },
          },
        }));
      }
      markComplete();
    } catch (reason) {
      settleDelta();
      const typed = reason as Error & { code?: string };
      if (typed.message?.includes("Project not found") || (typed as any).code === "WORKSPACE_NOT_FOUND" || (typed as any).status === 404) {
        try { sessionStorage.removeItem("npati_active_project"); } catch {}
      }
      // Stopped (or cut off) in a new chat: the server already saved this message in a conversation, so the chat moves there
      // and the next message continues it instead of starting another one. Stop ends the server stream first, so this is
      // not always an AbortError.
      const stoppedByPerson = typed.name === "AbortError" || (streamControllerRef.current?.controller === controller && streamControllerRef.current.stopRequested === true);
      if (startedConversationId && !privateRequest && !selected && selectedChatRef.current === conversationAtSubmit) {
        keepNoticeOnSelectRef.current = true;
        setSelected(startedConversationId);
        // /c/:id is another route, so the chat mounts again: a failure travels with the navigation and is shown there.
        navigate(`/c/${startedConversationId}`, { replace: true, state: { ...(business ? {} : { neutralChat: true }), ...(stoppedByPerson ? {} : { chatNotice: typed.message, chatNoticeFor: startedConversationId }) } });
      }
      // A stop ends the server stream first, so the read may end with "no result" before the abort lands; it is still a stop.
      if (typed.name === "AbortError" || (streamControllerRef.current?.controller === controller && streamControllerRef.current.stopRequested)) {
        window.dispatchEvent(new CustomEvent("npati:company-changed", { detail: { action: "refresh" } }));
      markComplete();
        setNotice("");
        return;
      }
      setProgressFailed(true);
      setNotice(typed.message);
      window.dispatchEvent(new CustomEvent("npati:company-changed", { detail: { action: "refresh" } }));
      if (privateRequest) {
        setMessages((current) => current.filter((item) => item.id !== optimisticId));
        restoreDraft(sentAttachments);
      } else try {
        const loaded = await loadConversations(selected ?? undefined);
        const latestUser = [...loaded].reverse().find((item) => item.role === "user");
        const persisted = Boolean(latestUser)
          && (!message || latestUser!.content.includes(message))
          && sentAttachments.every((item) => latestUser!.content.includes(encodeURIComponent(item.name)));
        if (!persisted) {
          restoreDraft(sentAttachments);
        }
        window.dispatchEvent(new Event("npati:conversations-changed"));
      } catch {
        setMessages((current) => current.filter((item) => item.id !== optimisticId));
        restoreDraft(sentAttachments);
      }
    } finally {
      settleDelta();
      if (streamControllerRef.current?.controller === controller) streamControllerRef.current = null;
      setSending(false);
      chatSubmissionBusy.current = false;
      setStreamingResponse(false);
    }
  }
  async function remember() {
    if (!business || !replyMeta?.memoryCandidate) return;
    await api(`/businesses/${business.id}/memory`, { method: "POST", body: JSON.stringify({ ...replyMeta.memoryCandidate, source: "chat_confirmed" }) });
    setReplyMeta({ ...replyMeta, memoryCandidate: undefined }); setNotice("Saved to Business Memory.");
  }
  function sendOnEnter(event: ReactKeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  }
  const { displayMessages, timeline, agentWorking, previewBusyFor, deletedProcessOf, lastCardEntry, runTotal, previewAnchor, projectPreview, bottomCard, cardAt } = chatTimelinePresentation({ messages, development, selected, sending, codeInbox, earlierMessages, entryProjectCard: needsEntryProject && entryProjectCard?.id === entryProjectId && entryProjectCard.companyId === entryCompanyId ? entryProjectCard : null, setSelectedProject });
  const lastMessageIndex = displayMessages.length - 1;
  const researchAboveReply = displayMessages[lastMessageIndex]?.role === "assistant" && !development.hideMessage(displayMessages, lastMessageIndex);
  const hasResearch = progressEvents.some(event => event.type === "spreadsheet_progress" || (development.project ? isWebResearchProgress(event) : !event.type.startsWith("final_generation")));
  const researchProgress = hasResearch && (
    <ResearchProgressPanel
      events={progressEvents}
      visibleCount={visibleProgressCount}
      presentingEvent={presentingProgressEvent}
      completed={!sending && progressComplete}
      failed={!sending && progressFailed}
      showProjectSteps={!development.project}
      language={progressLanguage}
    />
  );
  const { noteUserInput, updateFollow } = useChatFollowBottom(messageStreamRef, followBottomRef, agentWorking || sending);
  rowStateRef.current = { displayMessages, activeTurn };
  return (
    <ChatPreviewOpenContext.Provider value={openPreviews}>
    <ChatProjectThumbnailsContext.Provider value={business ? null : projectThumbnails}>
    <ChatPreviewPanelProvider busy={agentWorking} conversationId={selected} restoringHistory={openingTimeline}>
    <ChatFileViewerProvider busy={agentWorking}>
      {notice && (
        <FloatingNotice
          message={notice}
          tone={notice.startsWith("Saved") ? "success" : "error"}
          onClose={() => setNotice("")}
          action={/provider/i.test(notice) ? <Link to="/settings/ai">Open AI Marketplace →</Link> : undefined}
        />
      )}
      <div className="onboarding-live-chat standard-live-chat">
        <div className="message-stream" ref={messageStreamRef} aria-busy={waitingForProjectTimeline || undefined} onScroll={() => { if (!messageStreamRef.current) return; if (!openingPosition || userScrolledRef.current || sending) updateFollow(messageStreamRef.current); if (userScrolledRef.current && messageStreamRef.current.scrollTop < EARLIER_MESSAGES_THRESHOLD_PX) void loadEarlierMessages(); }}
          onPointerDown={event => { cancelOpeningPosition(); userScrolledRef.current = true; noteUserInput(event); }}
          onWheel={event => { cancelOpeningPosition(); userScrolledRef.current = true; noteUserInput(event); }} onTouchMove={event => { cancelOpeningPosition(); userScrolledRef.current = true; noteUserInput(event); }} onKeyDown={event => { cancelOpeningPosition(); userScrolledRef.current = true; noteUserInput(event); }}>
          {messages.length === 0 && !selected && !initialConversationId && !loadingHistory && (
            <div className="chat-welcome">
              <h2>{t("chat.emptyTitle")}</h2>
              <p>{business ? t("chat.businessEmptySubtitle", { name: business.name }) : t("chat.emptySubtitle")}</p>
            </div>
          )}
          {timeline.map((entry, timelineIndex) => {
            if (entry.kind === "activity") {
              // A project deleted later keeps its steps; under its last run the chat says it was deleted, with nothing to open.
              return <ChatDevelopmentProgress key={"activity:" + entry.item.id} process={entry.process ?? development.project} items={entry.run?.items ?? [entry.item]} run={entry.run} animatePending={!thinking.visible} preview={timelineIndex === previewAnchor && !entry.process?.projectDeleted ? projectPreview : undefined} />;
            }
            const { message, index } = entry;
            if (development.hideMessage(displayMessages, index)) return timelineIndex === previewAnchor && projectPreview ? <article className="assistant" key={message.id}>{projectPreview}</article> : null;
            const resolvedCard = cardAt(index);
            const deletedProcess = deletedProcessOf(resolvedCard);
            const turnRequest = displayMessages.slice(0, index + 1).reverse().find(item => item.role === "user")?.content;
            const deletedLanguage = deletedProcess && messageLanguage(turnRequest, deletedProcess.responseLanguage ?? language);
            // Every finished request keeps its Preview under its own reply; only the reply whose card already shows at the
            // run's closing anchor is skipped, so the card never appears twice.
            const messageCard = deletedProcess ? null : timelineIndex === previewAnchor && !agentWorking ? bottomCard : resolvedCard && !(projectPreview && previewAnchor >= 0 && timelineIndex === lastCardEntry) ? resolvedCard : null;
            const isLatestAssistant = message.role === "assistant" && index === lastMessageIndex;
            return (
              <Fragment key={message.id}>
                {isLatestAssistant && researchProgress}
                <ChatMessageRow message={message} card={messageCard} showToolbar={message.role === "assistant" && !sending} previewBusy={previewBusyFor(messageCard)}
                  responseLanguage={messageLanguage(turnRequest, development.project?.responseLanguage ?? language)} totalTime={isLatestAssistant ? runTotal : undefined} actions={rowActions} />
                {deletedProcess && deletedLanguage && <div className="chat-project-deleted-note" role="note">
                  {deletedProcess.name} · {chatCardLabels(deletedLanguage).deleted}
                  {deletedProcess.projectDeletedAt && <> · <time dateTime={deletedProcess.projectDeletedAt}>{new Date(deletedProcess.projectDeletedAt).toLocaleDateString(deletedLanguage, { dateStyle: "long" })}</time></>}
                </div>}
              </Fragment>
            );
          })}
          {!researchAboveReply && researchProgress}
          {/* A run started from the chat waits for its confirmation too, not only a development process run. */}
          {agentWorking && (development.project?.companyId ?? companyId) && <ChatRunApprovals language={messageLanguage([...messages].reverse().find(message => message.role === "user")?.content, development.project?.responseLanguage ?? language)} companyId={(development.project?.companyId ?? companyId)!} runId={development.project && developmentIsActive(development.project) ? development.project.runId ?? null : null} projectIds={[development.project?.projectId, development.activeProject?.projectId, selectedProject?.projectId, codeInbox.session?.projectId].filter((id): id is string => Boolean(id))} />}
          {thinking.visible && <ChatThinking key="turn-thinking" text={thinking.text} />}
          {/* Only a chat opened from a project with nothing asked yet shows its block on its own. It was appended under
              the last message of a long chat whatever that message asked (owner, V6 step 14). */}
          {previewAnchor < 0 && projectPreview && earlierMessages === 0 && !displayMessages.some(message => message.role === "user") && <article className="assistant">{projectPreview}</article>}
          {!bottomCard && development.preview}
          {messages.length > 0 && <div className="chat-scroll-spacer" aria-hidden="true" />}
          <div ref={streamEndRef} aria-hidden="true" />
        </div>
        {replyMeta?.memoryCandidate && <div className="memory-candidate"><div><strong>Remember this?</strong><p>{replyMeta.memoryCandidate.title}: {replyMeta.memoryCandidate.content}</p></div><button onClick={() => void remember()}>Remember</button><button onClick={() => setReplyMeta({ ...replyMeta, memoryCandidate: undefined })}>Not now</button></div>}
        <ChatLimitWarning busy={agentWorking} />
        <BusinessChatComposer
          initialInput={initialPrompt}
          draftRef={draftRef}
          attachments={attachments}
          setAttachments={setAttachments}
          draftVersion={draftVersion}
          sending={sending}
          developmentActive={development.isActive}
          onStopDevelopment={development.stop}
          codeInbox={codeInbox}
          inboxSubmitting={inboxSubmitting || openingProjectChat}
          inputDisabled={openingProjectChat}
          contextSwitcher={contextSwitcher}
          noMemory={noMemory}
          ttsEnabled={ttsEnabled}
          chatMode={chatMode}
          handleModeChange={handleModeChange}
          ttsVoice={ttsVoice}
          handleTtsVoiceChange={handleTtsVoiceChange}
          generateSpeechForInput={generateSpeechForInput}
          isGeneratingSpeech={isGeneratingSpeech}
          sendOnEnter={sendOnEnter}
          submit={submit}
          business={business}
          t={t}
          setNotice={setNotice}
          streamControllerRef={streamControllerRef}
          workMode={workMode}
          onWorkModeChange={changeWorkMode}
          projectSelected={Boolean(development.project?.projectId ?? codeInbox.session?.projectId ?? (selectedProject?.conversationId === selected ? selectedProject?.projectId : undefined))}
        />
      </div>
    </ChatFileViewerProvider>
    </ChatPreviewPanelProvider>
    </ChatProjectThumbnailsContext.Provider>
    </ChatPreviewOpenContext.Provider>
  );
}
