import { isolatedPreviewUrl } from "./preview-origin";
import { apiFetch } from "./website-builder-cache";

export function projectPreviewRoot(companyId: string, projectId: string) {
  return `/companies/${encodeURIComponent(companyId)}/projects/${encodeURIComponent(projectId)}`;
}
/**
 * Only call after the user chooses Preview or Create screenshot. Returns the address on the project's own Preview
 * origin (NPATI_PREVIEW_ORIGIN), like the chat does: the server refuses a Preview opened from the app's origin.
 */
export async function openableProjectPreview(companyId: string, projectId: string): Promise<string> {
  const root = projectPreviewRoot(companyId, projectId);
  const status = await apiFetch<{ isRunning?: boolean }>(root + "/preview/status");
  const result = status.isRunning
    ? await apiFetch<{ token: string }>(root + "/preview/token")
    : await apiFetch<{ token: string }>(root + "/preview/start", { method: "POST", body: "{}" });
  if (!result.token) throw new Error("Preview did not return an access token");
  return isolatedPreviewUrl(`/api${root}/preview/proxy/?token=${encodeURIComponent(result.token)}`);
}
