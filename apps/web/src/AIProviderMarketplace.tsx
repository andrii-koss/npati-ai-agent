import { PageGuideLink } from "./PageGuideLink";
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { getStoredAuthToken } from "./AuthContext";
import type { MarketplaceData, MarketplaceOpeningData, Model, Provider, ProviderModelHealth, Routing } from "./ai-marketplace-types";
import { useQueryClient } from "@tanstack/react-query";
import { readStoredLibrary, seedOpeningInsights, storeAISource, storeLibrary, useAccountUsage, useAISource, useModelHealth } from "./query/ai-queries";
import { useQueryUser } from "./query/user-context";
import { queryKeys } from "./query/keys";
import { AccountUsageTiles, ModelHealthBadge, modelHealthState } from "./AIAccountInsights";
import { PlanLimitCards } from "./billing/BillingPanel";
import { billingApi, canonicalModelId, platformApi } from "./billing/billing-api";
import { alertModal } from "./ConfirmDialog";
import { useTranslation } from "./i18n";
import { getLocalizedProviderDescription } from "./i18n/providerDescriptions";
import { CatalogScrollToTop } from "./CatalogScrollToTop";

const tabs = ["all", "recommended", "free", "connected"] as const;
const RECOMMENDED_ORDER = [
  "openai", "gemini", "groq", "mistral", "ollama-local", "anthropic", "openrouter",
] as const;

function providerDisplayName(name: string) {
  return name.replaceAll(/[–—]/g, "-");
}

function sortRecommended(list: Provider[]): Provider[] {
  return [...list].sort((a, b) => {
    const aIdx = RECOMMENDED_ORDER.indexOf(a.id as (typeof RECOMMENDED_ORDER)[number]);
    const bIdx = RECOMMENDED_ORDER.indexOf(b.id as (typeof RECOMMENDED_ORDER)[number]);
    return (aIdx === -1 ? 999 : aIdx) - (bIdx === -1 ? 999 : bIdx);
  });
}

function searchRelevance(provider: Provider, needle: string): number {
  const n = needle.toLowerCase().trim();
  if (!n) return 0;
  const id = provider.id.toLowerCase();
  const name = provider.name.toLowerCase();
  if (id === n || name === n) return 1000;
  if (id.startsWith(n) || name.startsWith(n)) return 600;
  if (name.includes(n) || id.includes(n)) return 300;
  if (provider.description?.toLowerCase().includes(n) || provider.authHint?.toLowerCase().includes(n)) return 100;
  if (provider.capabilities.some((c) => c.toLowerCase().includes(n))) return 50;
  return 10;
}

function sortSearchResults(list: Provider[], needle: string): Provider[] {
  if (!needle.trim()) return list;
  return [...list].sort((a, b) => {
    const aScore = searchRelevance(a, needle);
    const bScore = searchRelevance(b, needle);
    if (bScore !== aScore) return bScore - aScore;
    if (a.connected !== b.connected) return (b.connected ? 1 : 0) - (a.connected ? 1 : 0);
    if (a.recommended !== b.recommended) return (b.recommended ? 1 : 0) - (a.recommended ? 1 : 0);
    return a.name.localeCompare(b.name);
  });
}

export function getLabel(key: string, t: (k: any) => string): string {
  switch (key) {
    case "api_key": return t("aiMarketplace.labels.apiKey");
    case "oauth": return t("aiMarketplace.labels.oauth");
    case "none":
    case "no_auth": return t("aiMarketplace.labels.none");
    case "local":
    case "local_server": return t("aiMarketplace.labels.local");
    case "web_session": return t("aiMarketplace.labels.webSession");
    case "other": return t("aiMarketplace.labels.other");
    case "free": return t("aiMarketplace.labels.free");
    case "free_tier": return t("aiMarketplace.labels.freeTier");
    case "paid": return t("aiMarketplace.labels.paid");
    case "unknown": return t("aiMarketplace.labels.unknown");
    default: return key;
  }
}

export function getCapabilityLabel(cap: string, t: (k: any) => string): string {
  const capMap: Record<string, string> = {
    text: "aiMarketplace.capabilities.text",
    imageToText: "aiMarketplace.capabilities.imageToText",
    "image-to-text": "aiMarketplace.capabilities.imageToText",
    reasoning: "aiMarketplace.capabilities.reasoning",
    tools: "aiMarketplace.capabilities.tools",
    vision: "aiMarketplace.capabilities.vision",
    webFetch: "aiMarketplace.capabilities.webFetch",
    "web-fetch": "aiMarketplace.capabilities.webFetch",
    webSearch: "aiMarketplace.capabilities.webSearch",
    "web-search": "aiMarketplace.capabilities.webSearch",
    embeddings: "aiMarketplace.capabilities.embeddings",
    audio: "aiMarketplace.capabilities.audio",
    video: "aiMarketplace.capabilities.video",
    rerank: "aiMarketplace.capabilities.rerank",
    code: "aiMarketplace.capabilities.code",
  };
  const key = capMap[cap];
  if (key) {
    const val = t(key as any);
    if (val && val !== key) return val;
  }
  return cap;
}

export function getCategoryLabel(category: string, t: (k: any) => string): string {
  const catMap: Record<string, string> = {
    "api-key": "aiMarketplace.categories.apiKey",
    api_key: "aiMarketplace.categories.apiKey",
    apiKey: "aiMarketplace.categories.apiKey",
    oauth: "aiMarketplace.categories.oauth",
    "no-auth": "aiMarketplace.categories.noAuth",
    no_auth: "aiMarketplace.categories.noAuth",
    noAuth: "aiMarketplace.categories.noAuth",
    "web-session": "aiMarketplace.categories.webSession",
    web_session: "aiMarketplace.categories.webSession",
    webSession: "aiMarketplace.categories.webSession",
    local: "aiMarketplace.categories.local",
    cloud: "aiMarketplace.categories.cloud",
    "upstream-proxy": "aiMarketplace.categories.upstreamProxy",
    system: "aiMarketplace.categories.system",
  };
  const key = catMap[category.toLowerCase()];
  if (key) {
    const val = t(key as any);
    if (val && val !== key) return val;
  }
  return category.replaceAll("-", " ");
}



export function getConnectionModeLabel(mode: Provider["connectionMode"] | string, t: (k: any) => string): string {
  switch (mode) {
    case "api_key": return t("aiMarketplace.labels.apiKey");
    case "oauth": return t("aiMarketplace.labels.oauth");
    case "no_auth": return t("aiMarketplace.labels.none");
    case "web_session": return t("aiMarketplace.labels.webSession");
    case "local": return t("aiMarketplace.labels.local");
    case "local_cli": return t("aiMarketplace.labels.localCli");
    case "embedded_service": return t("aiMarketplace.labels.embeddedService");
    case "cloud_agent": return t("aiMarketplace.labels.cloudAgent");
    case "internal": return t("aiMarketplace.labels.internal");
    default: return getLabel(mode, t);
  }
}

export function getAvailabilityLabel(availability: Provider["availability"] | string, t: (k: any) => string): string {
  switch (availability) {
    case "connected": return t("aiMarketplace.tabs.connected");
    case "ready": return t("aiMarketplace.drawer.readyToConnect");
    case "requires_credentials": return t("aiMarketplace.drawer.credentialsRequired");
    case "requires_login": return t("aiMarketplace.drawer.loginRequired");
    case "requires_local_runtime": return t("aiMarketplace.drawer.localRuntimeRequired");
    case "requires_service": return t("aiMarketplace.drawer.serviceRequired");
    case "unavailable": return t("aiMarketplace.drawer.unavailableRuntime");
    case "internal": return t("aiMarketplace.drawer.internalOnly");
    default: return availability;
  }
}

export function providerActionLabel(provider: Provider, t: (k: any) => string) {
  if (provider.connected) return t("aiMarketplace.actions.manage");
  if (!provider.connectable) return t("aiMarketplace.actions.viewSetup");
  if (provider.connectionMode === "oauth") return t("aiMarketplace.actions.signIn");
  if (provider.connectionMode === "web_session") return t("aiMarketplace.actions.addSession");
  if (provider.connectionMode === "local") return t("aiMarketplace.actions.configure");
  return t("aiMarketplace.actions.connect");
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getStoredAuthToken();
  const headers: Record<string, string> = {
    ...(init?.body ? { "content-type": "application/json" } : {}),
    ...(token ? { authorization: `Bearer ${token}` } : {}),
    ...(init?.headers as Record<string, string> | undefined),
  };
  const response = await fetch(path, { ...init, headers });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload?.error?.message || payload?.error || `Request failed (${response.status})`);
  return payload as T;
}

export function initials(name: string) {
  return name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
}

export function ProviderIcon({ providerId, name, size }: { providerId: string; name: string; size?: "small" | "large" }) {
  const [failed, setFailed] = useState(false);
  const isDarkBg = ["llmgateway", "kimi", "kimi-coding-apikey"].includes(providerId.toLowerCase());
  return <span className={`provider-avatar${size ? ` ${size}` : ""}${isDarkBg ? " dark-bg" : ""}`} data-provider-id={providerId} aria-hidden="true">
    <span className="provider-initials">{initials(name)}</span>
    {!failed && <img src={`/api/ai/providers/${encodeURIComponent(providerId)}/icon?surface=light-v7`} alt="" loading="lazy" onError={() => setFailed(true)} />}
  </span>;
}

export function formatNumber(value: number) { return new Intl.NumberFormat("en-US").format(value); }

export function Badge({ children, tone = "neutral" }: { children: React.ReactNode; tone?: string }) {
  return <span className={`ai-badge ${tone}`}>{children}</span>;
}

export function ProviderBadges({ provider }: { provider: Provider }) {
  const { t } = useTranslation();
  return <div className="provider-badges">
    {provider.freeStatus === "free" && <Badge tone="free">{t("aiMarketplace.labels.free").toUpperCase()}</Badge>}
    {provider.freeStatus === "free_tier" && <Badge tone="free">{t("aiMarketplace.labels.freeTier").toUpperCase()}</Badge>}
    {provider.local && <Badge tone="dark">{t("aiMarketplace.filters.local").toUpperCase()}</Badge>}
    <Badge>{getLabel(provider.connectionMode, t).toUpperCase()}</Badge>
    {provider.availability === "unavailable" && <Badge>{t("aiMarketplace.labels.unknown").toUpperCase()}</Badge>}
    {provider.availability === "requires_service" && <Badge>{t("aiMarketplace.labels.service").toUpperCase()}</Badge>}
    {provider.connected && <Badge tone="connected">{t("aiMarketplace.tabs.connected").toUpperCase()}</Badge>}
    {provider.recommended && <Badge tone="red">{t("aiMarketplace.tabs.recommended").toUpperCase()}</Badge>}
    {provider.experimental && <Badge>{t("aiMarketplace.labels.experimental").toUpperCase()}</Badge>}
  </div>;
}

export function ProviderCard({ provider, busy, onOpen, onConnect, actionLabel }: { provider: Provider; busy?: string; onOpen: () => void; onConnect: () => void; actionLabel?: string }) {
  const { t, language } = useTranslation();
  return <article className={`provider-card ${provider.connected ? "is-connected" : ""}`}>
    <button className="provider-card-main" onClick={onOpen}>
      <ProviderIcon providerId={provider.id} name={provider.name} />
      <span className="provider-title"><strong>{providerDisplayName(provider.name)}</strong><small>{provider.local ? t("aiMarketplace.cards.localAi") : getCategoryLabel(provider.category, t)}</small></span>
      <span className={`connection-light ${provider.connected ? "on" : ""}`} aria-label={provider.connected ? t("aiMarketplace.tabs.connected") : t("aiMarketplace.labels.none")} />
    </button>
    <ProviderBadges provider={provider} />
    <p className="provider-description">{getLocalizedProviderDescription(provider, t, language)}</p>
    <div className="capability-row">{provider.capabilities.slice(0, 4).map((item) => <span key={item}>{getCapabilityLabel(item, t)}</span>)}</div>
    <div className="provider-card-footer">
      <span><strong>{formatNumber(provider.modelCount)}</strong> {t("aiMarketplace.cards.registryModels")}</span>
      <button className={provider.connected ? "button-secondary" : "button-primary"} disabled={!!busy} onClick={onConnect}>
        {busy || actionLabel || providerActionLabel(provider, t)}
      </button>
    </div>
  </article>;
}

function chatRoutableModel(model: Model): boolean {
  const capabilities = new Set(model.capabilities.map((value) => value.toLowerCase()));
  return ["chat", "text", "coding"].some((value) => capabilities.has(value))
    && !["embedding", "image", "audio", "rerank", "moderation"].some((value) => capabilities.has(value));
}

function RoutingPanel({ routing, models, onChange }: { routing: Routing | null; models: Model[]; onChange: (routing: Routing) => void }) {
  const { t } = useTranslation();
  const [saving, setSaving] = useState(false);
  const activeRouting: Routing = routing || {
    mode: "manual",
    defaultModelId: null,
    automaticModel: "auto",
    preferFree: true,
    fallbackOnFailure: false,
    balanceQualityCost: true,
    compression: "stacked",
    monthlyBudgetUsd: 0,
    warningPercent: 80,
    stopPaidWhenLimitReached: false,
  };
  const [monthlyBudget, setMonthlyBudget] = useState(() => String(activeRouting.monthlyBudgetUsd));
  const [warningPercent, setWarningPercent] = useState(() => String(activeRouting.warningPercent));
  // Auto = NPATI Auto: the models an administrator added for everyone, paid with plan credits.
  const queryUser = useQueryUser();
  const queryClient = useQueryClient();
  const { data: source, isPending: sourceLoading } = useAISource();
  const [canManagePlatform, setCanManagePlatform] = useState(false);
  useEffect(() => {
    void billingApi.platformAccess().then((access) => setCanManagePlatform(access?.canManage === true)).catch(() => setCanManagePlatform(false));
    // An administrator marked or unmarked a My Models model for Automatic: Automatic may have become (un)available.
    const refresh = () => { void queryClient.invalidateQueries({ queryKey: queryKeys.aiSource(queryUser), exact: true }); };
    window.addEventListener("npati:automatic-changed", refresh);
    return () => window.removeEventListener("npati:automatic-changed", refresh);
  }, [queryClient, queryUser]);
  useEffect(() => { if (source) storeAISource(queryUser, source); }, [queryUser, source]);
  const autoActive = source?.source === "platform";
  const manualActive = source?.source === "own";
  const hasOwnModel = models.some(chatRoutableModel);

  async function chooseSource(next: "platform" | "own") {
    if (!source || source.source === next) return;
    setSaving(true);
    try {
      const session = getStoredAuthToken();
      const updated = await billingApi.setSource(next);
      const queryKey = queryKeys.aiSource(queryUser);
      await queryClient.cancelQueries({ queryKey, exact: true });
      if (getStoredAuthToken() !== session) return;
      storeAISource(queryUser, updated);
      queryClient.setQueryData(queryKey, updated);
    } catch (error) {
      await alertModal({ title: t("common.error"), message: error instanceof Error ? error.message : t("aiMarketplace.routing.couldNotUpdateMode"), isDanger: true });
    } finally {
      setSaving(false);
    }
  }

  useEffect(() => {
    if (!routing) return;
    setMonthlyBudget(String(routing.monthlyBudgetUsd));
    setWarningPercent(String(routing.warningPercent));
  }, [routing?.monthlyBudgetUsd, routing?.warningPercent]);

  async function save(patch: Partial<Routing>) {
    if (!routing) return;
    setSaving(true);
    try {
      const modeToSave = models.some(chatRoutableModel) ? "manual" : "automatic";
      const updated = await api<Routing>("/api/ai/routing", {
        method: "PUT",
        body: JSON.stringify({ mode: modeToSave, defaultModelId: activeRouting.defaultModelId, ...patch }),
      });
      onChange(updated);
    } catch (error) {
      await alertModal({
        title: t("common.error"),
        message: error instanceof Error ? error.message : t("aiMarketplace.routing.couldNotUpdateMode"),
        isDanger: true,
      });
    } finally {
      setSaving(false);
    }
  }

  async function saveBudget(event: FormEvent) {
    event.preventDefault();
    await save({ monthlyBudgetUsd: Number(monthlyBudget), warningPercent: Number(warningPercent) });
  }

  return <section className="routing-panel ai-policy-panel">
    <div className="routing-panel-head"><div><p className="section-kicker">{t("aiMarketplace.routing.kicker")}</p>
      <h2>{t(autoActive ? "aiMarketplace.routing.autoTitle" : "aiMarketplace.routing.manualTitle")}</h2>
      <p>{t(autoActive ? "billing.source.platformDesc" : "aiMarketplace.routing.manualDesc")}</p>
      {source && !source.platformAvailable && <p><small>{t("billing.source.unavailable")}</small></p>}
    </div>
      <div className="mode-switch ai-mode-switch" role="group" aria-label={t("aiMarketplace.routing.kicker")} aria-busy={sourceLoading}>
        {(source || sourceLoading) && <button type="button" className={autoActive ? "active" : ""} aria-pressed={autoActive} disabled={saving || !source?.platformAvailable} onClick={() => void chooseSource("platform")}>{t("aiMarketplace.routing.automatic")} <small>{t("aiMarketplace.routing.recommended")}</small></button>}
        <button type="button" className={manualActive ? "active" : ""} aria-pressed={manualActive} disabled={saving || sourceLoading} onClick={() => { if (autoActive) void chooseSource("own"); else if (hasOwnModel) void save({ mode: "manual" }); }}>{t("aiMarketplace.routing.manual")} <small>{t("aiMarketplace.routing.useDefault")}</small></button>
      </div>
    </div>
    <div className="ai-policy-grid">
      {/* The routing options (prefer free, fallback, balance, compression) are hidden; their defaults still apply. */}
      <PlanLimitCards />
      <form className="ai-budget-settings" onSubmit={saveBudget}>
        <p className="section-kicker">{t("aiMarketplace.budget.kicker")}</p>
        <label><span>{t("aiMarketplace.budget.monthlyBudget")}</span><input type="number" min="0" step="1" value={monthlyBudget} onChange={(event) => setMonthlyBudget(event.target.value)} /></label>
        <label><span>{t("aiMarketplace.budget.warningPercent")}</span><input type="number" min="1" max="100" step="1" value={warningPercent} onChange={(event) => setWarningPercent(event.target.value)} /></label>
        <label className="budget-stop"><input type="checkbox" checked={false} disabled onChange={(event) => save({ stopPaidWhenLimitReached: event.target.checked })} /><span>{t("aiMarketplace.budget.stopPaid")}</span></label>
        <button className="button-secondary" disabled={!routing || saving}>{t("aiMarketplace.budget.save")}</button>
        <small>{t("aiMarketplace.budget.note")}</small>
      </form>
    </div>
  </section>;
}

function MyModels({ models, routing, health = [], onChanged }: { models: Model[]; routing: Routing | null; health?: ProviderModelHealth[]; onChanged: () => void }) {
  const { t } = useTranslation();
  async function setDefault(modelId: string) { await api("/api/ai/models/default", { method: "PUT", body: JSON.stringify({ modelId }) }); onChanged(); }
  async function remove(modelId: string) { await api("/api/ai/models", { method: "DELETE", body: JSON.stringify({ modelId }) }); onChanged(); }
  // Administrators only: offer a model of their library to every account in AI mode "Automatic" (NPATI Auto).
  const [automatic, setAutomatic] = useState<Set<string> | null>(null);
  const [automaticBusy, setAutomaticBusy] = useState("");
  useEffect(() => {
    void billingApi.platformAccess()
      .then(async (access) => { if (access?.canManage) setAutomatic(new Set((await platformApi.automatic()).models)); })
      .catch(() => setAutomatic(null));
  }, []);
  const inAutomatic = (model: Model) => Boolean(automatic && (automatic.has(model.id) || automatic.has(canonicalModelId(model.id))));
  async function toggleAutomatic(model: Model) {
    setAutomaticBusy(model.id);
    try {
      if (inAutomatic(model)) await platformApi.removeAutomatic(model.id); else await platformApi.addAutomatic(model.id);
      setAutomatic(new Set((await platformApi.automatic()).models));
      window.dispatchEvent(new Event("npati:automatic-changed"));
    } catch (error) {
      await alertModal({ title: t("common.error"), message: error instanceof Error ? error.message : String(error), isDanger: true });
    } finally { setAutomaticBusy(""); }
  }
  return <section className="my-models marketplace-library">
    <div className="section-heading"><div><p className="section-kicker">{t("aiMarketplace.myModels.kicker")}</p><h2>{t("aiMarketplace.myModels.heading")}</h2></div><span>{t("aiMarketplace.myModels.addedCount", { count: String(models.length) })}</span></div>
    {models.length === 0 ? <div className="empty-inline"><strong>{t("aiMarketplace.myModels.emptyTitle")}</strong><span>{t("aiMarketplace.myModels.emptyDesc")}</span></div> :
      <div className="my-model-list">{models.map((model) => <div key={model.id} className="my-model-row">
        <ProviderIcon providerId={model.providerId} name={model.providerName} size="small" />
        <span className="my-model-name"><strong>{model.name}</strong><small>via {providerDisplayName(model.providerName)}{model.local ? ` · ${t("aiMarketplace.filters.local")}` : ""}</small></span>
        <span className="my-model-badges">
          <ModelHealthBadge state={modelHealthState(health, model)} />
          {routing?.defaultModelId === model.id && <Badge tone="red">{t("aiMarketplace.myModels.defaultBadge")}</Badge>}
          {automatic && chatRoutableModel(model) && <button type="button" className={`automatic-toggle ${inAutomatic(model) ? "on" : ""}`} aria-pressed={inAutomatic(model)} disabled={automaticBusy === model.id} onClick={() => void toggleAutomatic(model)}>{inAutomatic(model) ? "✓ " : "+ "}{t("aiMarketplace.routing.automatic")}</button>}
        </span>
        <div className="my-model-actions">
          <button type="button" disabled={!chatRoutableModel(model) || routing?.defaultModelId === model.id} onClick={() => setDefault(model.id)}>{t("aiMarketplace.myModels.setDefault")}</button>
          <button type="button" className="text-danger" onClick={() => remove(model.id)}>{t("aiMarketplace.myModels.remove")}</button>
        </div>
      </div>)}</div>}
  </section>;
}

export function ProviderDrawer({ provider, addedIds = new Set(), preloadModels = false, onClose, onChanged, onReady = () => {} }: { provider: Provider; addedIds?: Set<string>; preloadModels?: boolean; onClose: () => void; onChanged: () => void; onReady?: () => void }) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<"details" | "models" | "connect">(provider.connected ? "details" : "connect");
  const [models, setModels] = useState<Model[]>([]);
  const [modelSearch, setModelSearch] = useState("");
  const [loadingModels, setLoadingModels] = useState(true);
  const [modelsError, setModelsError] = useState("");
  const [modelRevision, setModelRevision] = useState(0);
  const [modelOffset, setModelOffset] = useState(0);
  const [modelTotal, setModelTotal] = useState(0);
  const [apiKey, setApiKey] = useState("");
  const [baseUrl, setBaseUrl] = useState(provider.baseUrlDefault?.replace(/^http:\/\/(localhost|127\.0\.0\.1)/, "http://host.docker.internal") || "");
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [oauth, setOauth] = useState<{ flowId: string; method: string; authorizationUrl: string; userCode?: string; interval?: number; message?: string } | null>(null);
  const [oauthCode, setOauthCode] = useState("");
  const pollRef = useRef<number | null>(null);
  const modelRequestId = useRef(0);
  type ModelPage = { models: Model[]; pagination: { total: number } };
  const pendingModelPages = useRef(new Map<string, Promise<ModelPage>>());

  const loadModels = useCallback(async (offset = 0, refresh = false) => {
    const id = ++modelRequestId.current;
    setLoadingModels(true);
    setModelsError("");
    try {
      const query = new URLSearchParams({ offset: String(offset), limit: "48", ...(modelSearch ? { search: modelSearch } : {}), ...(refresh ? { refresh: "true" } : {}) });
      const url = `/api/ai/providers/${encodeURIComponent(provider.id)}/models?${query}`;
      const key = `${modelRevision}:${url}`;
      let pending = pendingModelPages.current.get(key);
      if (!pending) {
        pending = api<ModelPage>(url).finally(() => pendingModelPages.current.delete(key));
        pendingModelPages.current.set(key, pending);
      }
      const result = await pending;
      if (id !== modelRequestId.current) return;
      setModels((current) => offset ? [...current, ...result.models] : result.models);
      setModelOffset(offset + result.models.length); setModelTotal(result.pagination.total);
    } catch (error) {
      if (id === modelRequestId.current) setModelsError(error instanceof Error ? error.message : t("aiMarketplace.drawer.couldNotLoadModels"));
    } finally {
      if (id === modelRequestId.current) setLoadingModels(false);
    }
  }, [modelRevision, modelSearch, provider.id, t]);

  const reloadModelList = () => setModelRevision(revision => revision + 1);
  const showModels = () => {
    setMode("models");
    if ((preloadModels || mode === "models") && modelsError && !loadingModels) void loadModels();
  };
  const shouldLoadModels = preloadModels || mode === "models";

  useEffect(() => () => { if (pollRef.current) window.clearInterval(pollRef.current); }, []);
  // Prepare the first page as soon as the drawer opens. Switching tabs keeps the loaded models.
  useEffect(() => {
    if (!shouldLoadModels) return;
    void loadModels();
    return () => { modelRequestId.current++; };
  }, [loadModels, shouldLoadModels]);
  useEffect(() => {
    const receive = (event: MessageEvent) => { if (event.data === "npati-oauth-success") setModelRevision(revision => revision + 1); };
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, []);
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(""), 2000);
    return () => window.clearTimeout(timer);
  }, [message]);

  async function connect(event?: FormEvent) {
    event?.preventDefault(); setBusy(t("aiMarketplace.drawer.connecting")); setMessage("");
    try {
      await api(`/api/ai/providers/${encodeURIComponent(provider.id)}/connect`, { method: "POST", body: JSON.stringify({ ...(apiKey ? { apiKey } : {}), ...(baseUrl ? { baseUrl } : {}) }) });
      setApiKey(""); setMessage(t("aiMarketplace.drawer.connectedSuccess")); reloadModelList(); setMode("models"); onChanged();
    } catch (error) { setMessage(error instanceof Error ? error.message : t("aiMarketplace.drawer.connectionFailed")); }
    finally { setBusy(""); }
  }

  async function startOauth() {
    setBusy(t("aiMarketplace.drawer.startingOAuth")); setMessage("");
    try {
      const flow = await api<typeof oauth>(`/api/ai/providers/${encodeURIComponent(provider.id)}/oauth/start`, { method: "POST" });
      if (!flow) return; setOauth(flow); window.open(flow.authorizationUrl, "_blank", "noopener,noreferrer");
      if (flow.method === "device_code") {
        const poll = async () => {
          try {
            const result = await api<{ status: string; message?: string }>(`/api/ai/oauth/${flow.flowId}/poll`, { method: "POST" });
            setMessage(result.message || t("aiMarketplace.drawer.waitingAuth"));
            if (result.status === "connected") { if (pollRef.current) window.clearInterval(pollRef.current); setOauth(null); setMessage(t("aiMarketplace.drawer.connectedSuccess")); reloadModelList(); setMode("models"); onChanged(); }
          } catch (error) { setMessage(error instanceof Error ? error.message : t("aiMarketplace.drawer.oauthFailed")); if (pollRef.current) window.clearInterval(pollRef.current); }
        };
        pollRef.current = window.setInterval(poll, Math.max(3, flow.interval || 5) * 1000); void poll();
      }
    } catch (error) { setMessage(error instanceof Error ? error.message : t("aiMarketplace.drawer.oauthCouldNotStart")); }
    finally { setBusy(""); }
  }

  async function completeOauth() {
    if (!oauth) return; setBusy(t("aiMarketplace.drawer.completing"));
    try { await api<{ message?: string }>(`/api/ai/oauth/${oauth.flowId}/complete`, { method: "POST", body: JSON.stringify({ code: oauthCode }) }); setMessage(t("aiMarketplace.drawer.connectedSuccess")); setOauth(null); reloadModelList(); setMode("models"); onChanged(); }
    catch (error) { setMessage(error instanceof Error ? error.message : t("aiMarketplace.drawer.oauthFailed")); }
    finally { setBusy(""); }
  }

  async function action(kind: "test" | "disconnect" | "refresh-models") {
    setBusy(kind === "test" ? t("aiMarketplace.drawer.testing") : kind === "disconnect" ? t("aiMarketplace.drawer.disconnecting") : t("aiMarketplace.drawer.refreshing")); setMessage("");
    try {
      const result = await api<Record<string, unknown>>(`/api/ai/providers/${encodeURIComponent(provider.id)}${kind === "disconnect" ? "" : `/${kind}`}`, { method: kind === "disconnect" ? "DELETE" : "POST" });
      setMessage(kind === "test" ? (result.valid ? t("aiMarketplace.drawer.connectionHealthy") : String(result.error || t("aiMarketplace.drawer.connectionTestFailed"))) : kind === "disconnect" ? t("aiMarketplace.drawer.providerDisconnected") : t("aiMarketplace.drawer.modelsSynchronized", { details: result.syncedModels ? `: ${result.syncedModels}` : "" }));
      if (kind !== "test") reloadModelList();
      onChanged(); if (kind === "disconnect") setMode("connect");
    } catch (error) { setMessage(error instanceof Error ? error.message : t("aiMarketplace.drawer.actionFailed")); }
    finally { setBusy(""); }
  }

  async function addModel(model: Model) {
    await api("/api/ai/models/add", { method: "POST", body: JSON.stringify({ providerId: provider.id, modelId: model.id }) });
    onChanged();
    setModels((items) => items.map((item) => item.id === model.id ? { ...item, added: true } : item));
    onClose();
    if (addedIds.size === 0) onReady();
  }

  return <div className="drawer-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <aside className="provider-drawer" aria-label="Provider details">
      <button className="drawer-close" onClick={onClose} aria-label={t("common.close")}><span>×</span></button>
      <header className="drawer-header"><ProviderIcon providerId={provider.id} name={provider.name} size="large" /><div><p className="section-kicker">{t("aiMarketplace.drawer.kicker")}</p><h2>{providerDisplayName(provider.name)}</h2></div></header>
      <ProviderBadges provider={provider} />
      <div className="drawer-tabs">
        <button className={mode === "details" ? "active" : ""} onClick={() => setMode("details")}>{t("aiMarketplace.drawer.overview")}</button>
        <button className={mode === "models" ? "active" : ""} onClick={showModels}>{t("aiMarketplace.drawer.models")}</button>
        <button className={mode === "connect" ? "active" : ""} onClick={() => setMode("connect")}>{provider.connected ? t("common.settings") : t("aiMarketplace.drawer.setup")}</button>
      </div>
      {message && <div className="inline-message">{message}</div>}
      {mode === "details" && <div className="details-body">
        <dl>
          <div><dt>{t("aiMarketplace.drawer.status")}</dt><dd>{getAvailabilityLabel(provider.availability, t)}</dd></div>
          <div><dt>{t("aiMarketplace.drawer.type")}</dt><dd>{provider.local ? t("aiMarketplace.filters.local") : t("aiMarketplace.filters.cloud")}</dd></div>
          <div><dt>{t("aiMarketplace.drawer.setupTitle")}</dt><dd>{getConnectionModeLabel(provider.connectionMode, t)}</dd></div>
          <div><dt>{t("aiMarketplace.drawer.registryModels")}</dt><dd>{provider.modelCount}</dd></div>
          {provider.localStatus && <div><dt>{t("aiMarketplace.drawer.localStatus")}</dt><dd>{getLabel(provider.localStatus, t)}</dd></div>}
        </dl>
        {provider.availabilityReason && <p className="provider-availability-note">{provider.availabilityReason}</p>}
        <div className="drawer-actions">{provider.connected ? <>
          <button className="button-primary" onClick={showModels}>{t("aiMarketplace.drawer.browseModels")}</button>
          <button className="button-secondary" disabled={!!busy} onClick={() => action("test")}>{t("aiMarketplace.drawer.testConnection")}</button>
          <button className="button-secondary" disabled={!!busy} onClick={() => action("refresh-models")}>{t("aiMarketplace.drawer.refreshModels")}</button>
          <button className="button-danger" disabled={!!busy} onClick={() => action("disconnect")}>{t("aiMarketplace.drawer.disconnect")}</button>
        </> : <button className="button-primary" onClick={() => setMode("connect")}>{providerActionLabel(provider, t)}</button>}</div>
      </div>}
      {mode === "connect" && <div className="connect-body">
        {provider.authHint && <p className="auth-hint">{provider.authHint.replaceAll("OmniRoute", "Npati")}</p>}
        {!provider.connectable ? <div className="provider-setup-note"><strong>{getAvailabilityLabel(provider.availability, t)}</strong><span>{provider.availabilityReason ?? t("aiMarketplace.drawer.notConfiguredRuntime")}</span>{provider.website && <a href={provider.website} target="_blank" rel="noreferrer">{t("aiMarketplace.drawer.openProviderDoc")}</a>}</div> : provider.authType === "oauth" ? <div className="oauth-flow"><button className="button-primary wide" disabled={!!busy} onClick={startOauth}>{busy || t("aiMarketplace.drawer.continueWith", { name: provider.name })}</button>{oauth && <><div className="oauth-instructions"><strong>{t("aiMarketplace.drawer.completeAuthInWindow")}</strong>{oauth.userCode && <p>{t("aiMarketplace.drawer.yourCode")} <code>{oauth.userCode}</code></p>}<a href={oauth.authorizationUrl} target="_blank" rel="noreferrer">{t("aiMarketplace.drawer.openAuthPage")}</a></div>{oauth.method === "authorization_code" && <div className="field"><label>{t("aiMarketplace.drawer.authCodeOrUrl")}</label><textarea value={oauthCode} onChange={(event) => setOauthCode(event.target.value)} /><button className="button-primary" disabled={!oauthCode || !!busy} onClick={completeOauth}>{t("aiMarketplace.drawer.completeConnection")}</button></div>}</>}</div> :
          <form onSubmit={connect}>{provider.authType === "none" && <div className="no-auth-note"><strong>{t("aiMarketplace.drawer.noAuthNote")}</strong><span>{t("aiMarketplace.drawer.noAuthSupport")}</span></div>}{provider.authType === "web_session" && <div className="provider-setup-note"><strong>{t("aiMarketplace.drawer.webSessionNotice")}</strong><span>{t("aiMarketplace.drawer.webSessionDesc")}</span>{provider.website && <a href={provider.website} target="_blank" rel="noreferrer">{t("aiMarketplace.drawer.openProviderSignIn")}</a>}</div>}{provider.local && <div className="field"><label>{t("aiMarketplace.drawer.serverUrl")}</label><input type="url" value={baseUrl} onChange={(event) => setBaseUrl(event.target.value)} required /></div>}{!["none", "local"].includes(provider.authType) || !provider.credentialOptional ? <div className="field"><label>{provider.authType === "web_session" ? t("aiMarketplace.drawer.sessionToken") : t("aiMarketplace.drawer.apiKey")}{provider.credentialOptional ? ` (${t("aiMarketplace.drawer.optional")})` : ""}</label><input type="password" autoComplete="off" value={apiKey} onChange={(event) => setApiKey(event.target.value)} required={!provider.credentialOptional} /><small>{t("aiMarketplace.drawer.credentialSecurity")}</small></div> : null}<button className="button-primary wide" disabled={!!busy}>{busy || t("aiMarketplace.drawer.connectProvider")}</button></form>}
      </div>}
      {mode === "models" && <div className="models-body">
        <div className="model-toolbar"><input value={modelSearch} onChange={(event) => setModelSearch(event.target.value)} placeholder={t("aiMarketplace.drawer.searchModels")} /><button className="button-secondary" disabled={loadingModels || !provider.connected} onClick={() => loadModels(0, true)}>{t("aiMarketplace.drawer.refreshModels")}</button></div>
        {modelsError && <div className="inline-message">{modelsError}</div>}
        <p className="showing-copy">{t("aiMarketplace.drawer.showingModels", { current: String(models.length), total: String(modelTotal) })}</p>
        {loadingModels && models.length === 0 ? <div className="loading-state">{t("aiMarketplace.drawer.loadingModels")}</div> : models.length === 0 ? <div className="empty-inline"><strong>{t("aiMarketplace.drawer.noModelsTitle")}</strong><span>{provider.connected ? t("aiMarketplace.drawer.noModelsDescConnected") : t("aiMarketplace.drawer.noModelsDescNotConnected")}</span></div> : <div className="model-list">{models.map((model) => <div className="model-row" key={model.id}><span><strong>{model.name}</strong><small>{model.upstreamId}</small><span className="capability-row">{model.capabilities.slice(0, 4).map((capability) => <i key={capability}>{getCapabilityLabel(capability, t)}</i>)}</span></span><button disabled={!provider.connected || model.added || addedIds.has(model.id)} onClick={() => addModel(model)}>{model.added || addedIds.has(model.id) ? t("aiMarketplace.drawer.added") : provider.connected ? t("aiMarketplace.drawer.addToNpati") : t("aiMarketplace.drawer.connectFirst")}</button></div>)}</div>}
        {models.length < modelTotal && <button className="load-more" disabled={loadingModels} onClick={() => loadModels(modelOffset)}>{loadingModels ? t("common.loading") : t("aiMarketplace.explore.loadMore")}</button>}
      </div>}
    </aside>
  </div>;
}

const OVERVIEW_CACHE_KEY = "npati_ai_overview_cache_v2";

function getCachedOverview(): { providers: number; models: number; connectedProviders: number; addedModels: number } | null {
  try {
    const raw = localStorage.getItem(OVERVIEW_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (typeof parsed?.providers === "number") return parsed;
    }
  } catch { /* storage unavailable */ }
  return null;
}

export function AIProviderMarketplace() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [tab, setTab] = useState<(typeof tabs)[number]>("all");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [type, setType] = useState(""); const [auth, setAuth] = useState(""); const [cost, setCost] = useState(""); const [capability, setCapability] = useState("");
  const [data, setData] = useState<MarketplaceData | null>(null);
  const [overview, setOverview] = useState(() => getCachedOverview());
  const [providers, setProviders] = useState<Provider[]>([]);
  const [loading, setLoading] = useState(true); const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(""); const [selected, setSelected] = useState<Provider | null>(null);
  const queryUser = useQueryUser();
  // The last library of this user shows at once, like the overview; the opening request refreshes it.
  const [storedLibrary] = useState(() => readStoredLibrary(queryUser));
  const [models, setModels] = useState<Model[]>(() => storedLibrary?.addedModels ?? []);
  const [routing, setRouting] = useState<Routing | null>(() => storedLibrary?.routing ?? null);
  const [version, setVersion] = useState(0);
  const queryClient = useQueryClient();
  // Which insights the opening request could not carry (null until it answered).
  const [insightGaps, setInsightGaps] = useState<{ usageMissing: boolean; healthMissing: boolean } | null>(null);
  const libraryVersion = useRef<number | null>(null);
  const requestId = useRef(0);
  const pendingReads = useRef(new Map<string, Promise<MarketplaceData | MarketplaceOpeningData>>());

  const providerSentinelRef = useRef<HTMLDivElement>(null);
  const providerGridRef = useRef<HTMLDivElement>(null);

  const cacheRef = useRef<Map<string, { data: MarketplaceData; providers: Provider[] }>>(new Map());

  const getCacheKey = useCallback((t: string, s: string, ty: string, au: string, co: string, ca: string, off: number) => {
    return `${t}|${s}|${ty}|${au}|${co}|${ca}|${off}`;
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 220);
    return () => window.clearTimeout(timer);
  }, [search]);

  const switchTab = useCallback((nextTab: (typeof tabs)[number]) => {
    setTab(nextTab);
    const key = getCacheKey(nextTab, debouncedSearch, nextTab === "all" ? type : "", nextTab === "all" ? auth : "", nextTab === "all" ? cost : "", nextTab === "all" ? capability : "", 0);
    const cached = cacheRef.current.get(key);
    if (cached) {
      const providersList = debouncedSearch ? sortSearchResults(cached.providers, debouncedSearch) : (nextTab === "recommended" ? sortRecommended(cached.providers) : cached.providers);
      setData({ ...cached.data, providers: providersList });
      setProviders(providersList);
      setLoading(false);
    }
  }, [debouncedSearch, type, auth, cost, capability, getCacheKey]);

  const load = useCallback(async (offset = 0, refresh = false) => {
    const id = ++requestId.current;
    if (refresh) {
      cacheRef.current.clear();
    }
    const key = getCacheKey(tab, debouncedSearch, tab === "all" ? type : "", tab === "all" ? auth : "", tab === "all" ? cost : "", tab === "all" ? capability : "", offset);
    const includeLibrary = offset === 0 && libraryVersion.current !== version;
    if (!refresh && !includeLibrary && offset === 0 && cacheRef.current.has(key)) {
      const cached = cacheRef.current.get(key)!;
      setData(cached.data);
      setProviders(cached.providers);
      setLoading(false);
      setLoadingMore(false);
      setError("");
      return;
    }

    offset ? setLoadingMore(true) : setLoading(true); setError("");
    try {
      const query = new URLSearchParams({
        tab,
        connectableOnly: "true",
        offset: String(offset),
        limit: "24",
        ...(includeLibrary ? { includeLibrary: "true" } : {}),
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
        ...(tab === "all" && type ? { type } : {}),
        ...(tab === "all" && auth ? { auth } : {}),
        ...(tab === "all" && cost ? { cost } : {}),
        ...(tab === "all" && capability ? { capability } : {}),
        ...(refresh ? { refresh: "true" } : {})
      });
      const pendingKey = `${version}:${query}`;
      let read = pendingReads.current.get(pendingKey);
      if (!read) {
        read = api<MarketplaceData | MarketplaceOpeningData>(`/api/ai/marketplace?${query}`)
          .finally(() => pendingReads.current.delete(pendingKey));
        pendingReads.current.set(pendingKey, read);
      }
      const response = await read;
      if (id !== requestId.current) return;
      let result: MarketplaceData;
      if ("library" in response) {
        libraryVersion.current = version;
        setInsightGaps(seedOpeningInsights(queryClient, queryUser, response.insights));
        setModels(response.library.addedModels);
        setRouting(response.library.routing);
        storeLibrary(queryUser, response.library);
        if (!response.catalog) {
          setError(response.catalogError ?? "AI Engine unavailable");
          return;
        }
        result = response.catalog;
      } else result = response;
      const resultProviders = debouncedSearch ? sortSearchResults(result.providers, debouncedSearch) : (tab === "recommended" ? sortRecommended(result.providers) : result.providers);
      const normalizedResult = { ...result, providers: resultProviders };
      setData(normalizedResult);
      if (result.overview) {
        setOverview(result.overview);
        try {
          localStorage.setItem(OVERVIEW_CACHE_KEY, JSON.stringify(result.overview));
        } catch { /* storage unavailable */ }
      }
      if (offset === 0) cacheRef.current.set(key, { data: normalizedResult, providers: resultProviders });
      setProviders(current => offset ? [...current, ...resultProviders] : resultProviders);
    } catch (reason) {
      if (id === requestId.current) setError(reason instanceof Error ? reason.message : "AI Engine unavailable");
      if (includeLibrary) setInsightGaps({ usageMissing: true, healthMissing: true });
    } finally {
      if (id === requestId.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, [tab, debouncedSearch, type, auth, cost, capability, getCacheKey, version, queryClient, queryUser]);

  useEffect(() => {
    void load();
    return () => { requestId.current++; };
  }, [load]);

  useEffect(() => {
    const sentinel = providerSentinelRef.current;
    if (!sentinel || !data?.pagination.hasMore || loading || loadingMore || error || !globalThis.IntersectionObserver) return;
    let active = true;
    let pending = false;
    const observer = new IntersectionObserver(entries => {
      if (!active || pending || !entries.some(entry => entry.isIntersecting)) return;
      pending = true;
      void load(providers.length).finally(() => { pending = false; });
    }, { rootMargin: "0px 0px 240px 0px" });
    observer.observe(sentinel);
    return () => { active = false; observer.disconnect(); };
  }, [data?.pagination.hasMore, loading, loadingMore, error, load, providers.length]);

  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (event.data === "npati-oauth-success") {
        cacheRef.current.clear();
        setVersion((value) => value + 1);
      }
    };
    window.addEventListener("message", receive); return () => window.removeEventListener("message", receive);
  }, []);
  // Usage of the account’s own AI key and live model state (TanStack Query, docs/TANSTACK_QUERY.md). They come with
  // the opening request and are read alone only when that answer could not include them; a failure only hides them.
  const usage = useAccountUsage(insightGaps?.usageMissing ?? false).data ?? null;
  const health = useModelHealth(insightGaps?.healthMissing ?? false).data ?? [];
  const addedIds = useMemo(() => new Set(models.map((model) => model.id)), [models]);
  const changed = () => {
    cacheRef.current.clear();
    setVersion((value) => value + 1);
    if (selected) {
      const selectedId = selected.id;
      api<Provider>(`/api/ai/providers/${encodeURIComponent(selectedId)}`)
        .then((updated) => setSelected((current) => current?.id === selectedId ? updated : current))
        .catch(() => undefined);
    }
  };

  return <main className="ai-marketplace">
    <header className="marketplace-hero">
      <div>
        <p className="eyebrow">{t("aiMarketplace.eyebrow")}</p>
        <h1>
          <Link to="/settings" className="marketplace-back-button" aria-label={t("common.back")} title={t("common.back")}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
          </Link>
          <span>{t("aiMarketplace.title")}</span>
          <PageGuideLink guide="ai" />
        </h1>
        <p>{t("aiMarketplace.description")}</p>
      </div>
    </header>
    <section className="overview-grid">
      <div><strong>{overview ? formatNumber(overview.providers) : (data ? formatNumber(data.overview.providers) : "—")}</strong><span>{t("aiMarketplace.stats.providersAvailable")}</span></div>
      <div><strong>{overview ? formatNumber(overview.models) : (data ? formatNumber(data.overview.models) : "—")}</strong><span>{t("aiMarketplace.stats.modelsAvailable")}</span></div>
      <div><strong>{overview ? overview.connectedProviders : (data ? data.overview.connectedProviders : "—")}</strong><span>{t("aiMarketplace.stats.providersConnected")}</span></div>
      <div><strong>{overview ? overview.addedModels : (data ? data.overview.addedModels : "—")}</strong><span>{t("aiMarketplace.stats.modelsAdded")}</span></div>
    </section>
    <AccountUsageTiles usage={usage} />
    <RoutingPanel routing={routing} models={models.filter(chatRoutableModel)} onChange={(next) => { setRouting(next); storeLibrary(queryUser, { addedModels: models, routing: next }); }} />
    {routing && (overview?.connectedProviders || data?.overview.connectedProviders || models.length > 0) ? <MyModels models={models} routing={routing} health={health} onChanged={changed} /> : null}
    <section className="explore-section">
      <div className="section-heading"><div><p className="section-kicker">{t("aiMarketplace.explore.kicker")}</p><h2>{t("aiMarketplace.explore.heading")}</h2></div></div>
      <div className="marketplace-controls">
        <div className="search-box">
          <span>⌕</span>
          <input value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") setDebouncedSearch(search); }} placeholder={t("aiMarketplace.explore.searchPlaceholder")} />
          {search && (<button type="button" className="search-clear-btn" onClick={() => { setSearch(""); setDebouncedSearch(""); }} aria-label={t("common.delete")} title={t("common.delete")}>×</button>)}
        </div>
        <div className="marketplace-tabs">
          {tabs.map((item) => (
            <button key={item} className={tab === item ? "active" : ""} onClick={() => switchTab(item)}>
              <span>{t(`aiMarketplace.tabs.${item}` as any)}</span>
              <small>{data?.counts[item] ?? "—"}</small>
            </button>
          ))}
        </div>
      </div>
      {tab === "all" && data && (
        <div className="filter-row">
          <select value={type} onChange={(event) => setType(event.target.value)}>
            <option value="">{t("aiMarketplace.filters.allTypes")}</option>
            <option value="cloud">{t("aiMarketplace.filters.cloud")}</option>
            {data.counts.local > 0 && <option value="local">{t("aiMarketplace.filters.local")}</option>}
          </select>
          <select value={auth} onChange={(event) => setAuth(event.target.value)}>
            <option value="">{t("aiMarketplace.filters.allAuth")}</option>
            {data.availableFilters.auth.map((item) => <option value={item} key={item}>{getLabel(item, t)}</option>)}
          </select>
          <select value={cost} onChange={(event) => setCost(event.target.value)}>
            <option value="">{t("aiMarketplace.filters.allCosts")}</option>
            {data.availableFilters.cost.map((item) => <option value={item} key={item}>{getLabel(item, t)}</option>)}
          </select>
          <select value={capability} onChange={(event) => setCapability(event.target.value)}>
            <option value="">{t("aiMarketplace.filters.allCapabilities")}</option>
            {data.availableFilters.capabilities.map((item) => <option value={item} key={item}>{getCapabilityLabel(item, t)}</option>)}
          </select>
        </div>
      )}
      {error ? (
        <div className="engine-error">
          <strong>{t("aiMarketplace.explore.engineUnavailable")}</strong>
          <p>{t("aiMarketplace.explore.engineErrorPrefix")} {error}</p>
          <button className="button-primary" onClick={() => load()}>{t("aiMarketplace.explore.retry")}</button>
        </div>
      ) : (loading && !data && providers.length === 0) ? (
        <div className="loading-state">{t("aiMarketplace.explore.loadingProviders")}</div>
      ) : providers.length === 0 ? (
        <div className="engine-error">
          <strong>{tab === "connected" ? t("aiMarketplace.explore.noConnectedTitle") : t("aiMarketplace.explore.noFoundTitle")}</strong>
          <p>{tab === "connected" ? t("aiMarketplace.explore.noConnectedDesc") : t("aiMarketplace.explore.noFoundDesc")}</p>
          {tab === "connected" && <button className="button-primary" onClick={() => switchTab("recommended")}>{t("aiMarketplace.explore.exploreProviders")}</button>}
        </div>
      ) : (
        <>
          <p className="showing-copy">{t("aiMarketplace.explore.showingProviders", { current: String(providers.length), total: String(data?.pagination.total ?? providers.length) })}</p>
          <div className="provider-grid" ref={providerGridRef}>
            {providers.map((provider) => (
              <ProviderCard key={provider.id} provider={provider} onOpen={() => setSelected(provider)} onConnect={() => setSelected(provider)} />
            ))}
          </div>
          {data?.pagination.hasMore && (
            <div ref={providerSentinelRef} className="provider-scroll-sentinel" style={{ minHeight: 1 }}>
              {loadingMore && <div className="loading-state" role="status">{t("common.loading")}</div>}
            </div>
          )}
        </>
      )}
    </section>
    <CatalogScrollToTop gridRef={providerGridRef} items={providers} enabled={!error} />
    {selected && <ProviderDrawer key={selected.id} provider={selected} addedIds={addedIds} preloadModels onClose={() => setSelected(null)} onChanged={changed} />}
  </main>;
}

export function OAuthCallback() {
  const { t } = useTranslation();
  const location = useLocation();
  const [status, setStatus] = useState(() => t("aiMarketplace.oauthCallback.completing"));
  useEffect(() => {
    const query = new URLSearchParams(location.search);
    const flowId = query.get("npati_flow");
    const code = query.get("code");
    if (!flowId || !code) { setStatus(t("aiMarketplace.oauthCallback.missingCode")); return; }
    api<{ message?: string }>(`/api/ai/oauth/${encodeURIComponent(flowId)}/complete`, { method: "POST", body: JSON.stringify({ code: window.location.href }) })
      .then((result) => { setStatus(result.message || t("aiMarketplace.oauthCallback.success")); window.opener?.postMessage("npati-oauth-success", window.location.origin); window.setTimeout(() => window.close(), 900); })
      .catch((error) => setStatus(error instanceof Error ? error.message : t("aiMarketplace.oauthCallback.failed")));
  }, [location.search, t]);
  return <main className="oauth-callback-page"><span className="provider-avatar large">AI</span><h1>{status}</h1><p>{t("aiMarketplace.oauthCallback.closeWindow")}</p><Link to="/settings/ai">{t("aiMarketplace.oauthCallback.backToMarketplace")}</Link></main>;
}
