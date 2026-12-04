import { getStoredAuthToken } from "./AuthContext";
import type { ChatAttachmentInput } from "./ChatAttachments";

/**
 * Chat with text-to-speech on: the message read aloud (`/api/audio/speech`) as an mp3 attachment of the turn. A refusal
 * or a failure gives a notice instead; the message is sent either way.
 */
export async function readSpeechAttachment(message: string, voice: string): Promise<{ attachment?: ChatAttachmentInput; notice?: string }> {
  try {
    const token = getStoredAuthToken();
    const ttsResponse = await fetch("/api/audio/speech", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ input: message, format: "mp3", voice }),
    });
    if (ttsResponse.ok) {
      const blob = await ttsResponse.blob();
      const buffer = await blob.arrayBuffer();
      let binary = "";
      const bytes = new Uint8Array(buffer);
      for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCharCode(bytes[i]!);
      }
      return { attachment: { name: `speech-${voice}.mp3`, mimeType: "audio/mpeg", kind: "audio", dataBase64: btoa(binary) } };
    }
    const payload = await ttsResponse.json().catch(() => null) as { error?: { message?: string } | string } | null;
    const errMsg = typeof payload?.error === "string" ? payload.error : payload?.error?.message ?? `TTS failed (${ttsResponse.status})`;
    return { notice: `Text-to-speech notice: ${errMsg}` };
  } catch (err) {
    return { notice: err instanceof Error ? err.message : "Text-to-speech failed." };
  }
}
