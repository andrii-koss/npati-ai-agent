import { Component, type ErrorInfo, type ReactNode } from "react";
import { useTranslation } from "./i18n";

const RELOAD_MARK = "npati_stale_build_reload_at";

/** A page file that is gone after a new deploy (the browser still runs the previous build). */
export function isStaleBuildError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? "");
  return /dynamically imported module|Importing a module script failed|error loading dynamically imported|ChunkLoadError|Unable to preload CSS/i.test(message);
}

/**
 * Reloads the page once to pick up the new build. A second failure within a minute is not reloaded again (no loop):
 * it is shown as an error instead. Returns whether a reload was started.
 */
export function reloadForNewBuild(): boolean {
  try {
    const last = Number(sessionStorage.getItem(RELOAD_MARK) ?? 0);
    if (Date.now() - last < 60_000) return false;
    sessionStorage.setItem(RELOAD_MARK, String(Date.now()));
  } catch { /* storage unavailable: still reload once */ }
  window.location.reload();
  return true;
}

/** After a deploy, a page file the old build asks for no longer exists: reload instead of failing (Vite event). */
export function installStaleBuildRecovery() {
  window.addEventListener("vite:preloadError", (event) => {
    if (reloadForNewBuild()) event.preventDefault();
  });
}

function PageErrorFallback({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="workspace-notice error" role="alert">
      <strong>{t("common.pageError.title")}</strong>
      <p>{t("common.pageError.description")}</p>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button type="button" className="button-primary" onClick={onRetry}>{t("common.pageError.retry")}</button>
        <button type="button" className="button-secondary" onClick={() => window.location.reload()}>{t("common.pageError.reload")}</button>
      </div>
    </div>
  );
}

interface Props { children: ReactNode; resetKey: string }
interface State { error: Error | null }

/**
 * Keeps a render error inside the page that threw it: the shell (sidebar, menus) stays usable and the page area shows
 * what happened with Retry and Reload. Moving to another address clears the error. A page file missing after a deploy
 * reloads the app once instead.
 */
export class PageErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[PageErrorBoundary] Page render error:", error, info.componentStack);
    if (isStaleBuildError(error)) reloadForNewBuild();
  }

  componentDidUpdate(previous: Props) {
    if (this.state.error && previous.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    if (this.state.error) return <PageErrorFallback onRetry={() => this.setState({ error: null })} />;
    return this.props.children;
  }
}
