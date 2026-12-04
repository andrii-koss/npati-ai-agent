export const CHAT_VIDEO_EXTENSIONS = {
  mp4: "video/mp4", m4v: "video/mp4", webm: "video/webm", ogv: "video/ogg", mov: "video/quicktime",
} as const;

export function chatVideoMimeType(name: string, declaredMime?: string): string | undefined {
  const mime = declaredMime?.split(";", 1)[0]?.trim().toLowerCase();
  if (mime === "video/x-m4v") return "video/mp4";
  if (mime && Object.values(CHAT_VIDEO_EXTENSIONS).some(candidate => candidate === mime)) return mime;
  if (mime && mime !== "application/octet-stream") return undefined;
  const ext = /\.([^.]+)$/u.exec(name.toLowerCase())?.[1];
  return ext && Object.hasOwn(CHAT_VIDEO_EXTENSIONS, ext) ? CHAT_VIDEO_EXTENSIONS[ext as keyof typeof CHAT_VIDEO_EXTENSIONS] : undefined;
}
