/** The run ID selects the checkpoint used to show the agent's changes to a file. */
export type ChatFileTarget = { companyId: string; projectId: string; path: string; runId?: string };
const FILE_KEY = "npati_open_chat_file";
const FRONT_PANEL_KEY = "npati_chat_front_panel";

export function readChatPanelValue(key: string, pathname?: string): string | null {
  try {
    const prefix = (pathname ?? window.location.pathname) + "|";
    const stored = sessionStorage.getItem(key);
    return stored?.startsWith(prefix) ? stored.slice(prefix.length) : null;
  } catch { return null; }
}

export function rememberChatPanelValue(key: string, value: string | null) {
  try {
    if (value !== null) sessionStorage.setItem(key, window.location.pathname + "|" + value);
    else if (readChatPanelValue(key) !== null) sessionStorage.removeItem(key);
  } catch { /* The current panel still works if storage is disabled. */ }
}

export function readOpenChatFile(pathname?: string): ChatFileTarget | null {
  const saved = readChatPanelValue(FILE_KEY, pathname);
  if (!saved) return null;
  try {
    const target = JSON.parse(saved) as ChatFileTarget | null;
    return target && typeof target.companyId === "string" && target.companyId
      && typeof target.projectId === "string" && target.projectId && typeof target.path === "string" && target.path
      && (target.runId === undefined || typeof target.runId === "string") ? target : null;
  } catch { return null; }
}

export function rememberOpenChatFile(target: ChatFileTarget | null) {
  rememberChatPanelValue(FILE_KEY, target ? JSON.stringify(target) : null);
  if (target) markChatPanelOpened("file");
}

export function markChatPanelOpened(panel: "file" | "preview") {
  rememberChatPanelValue(FRONT_PANEL_KEY, panel);
}

export function restoreFileInFront() {
  return Boolean(readOpenChatFile()) && readChatPanelValue(FRONT_PANEL_KEY) === "file";
}
