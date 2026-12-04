import { getStoredAuthToken } from "./AuthContext";

type DownloadableAttachment = { filename: string; contentType?: string; contentBase64?: string; url?: string };

function saveBlob(blob: Blob, filename: string) {
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

/**
 * Saves an e-mail attachment carried inline or served by the API. "external": its link points elsewhere and must be
 * opened through the link inspection; "missing": there is nothing to download.
 */
export async function downloadEmailAttachment(attachment: DownloadableAttachment): Promise<"saved" | "external" | "missing"> {
  if (attachment.contentBase64) {
    const binary = atob(attachment.contentBase64);
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    saveBlob(new Blob([bytes], { type: attachment.contentType }), attachment.filename);
    return "saved";
  }
  if (!attachment.url) return "missing";
  if (!attachment.url.startsWith("/api/")) return "external";
  const headers = new Headers();
  const token = getStoredAuthToken();
  if (token) headers.set("authorization", `Bearer ${token}`);
  const response = await fetch(attachment.url, { headers });
  if (!response.ok) throw new Error(`Attachment download failed (${response.status}).`);
  saveBlob(await response.blob(), attachment.filename);
  return "saved";
}
