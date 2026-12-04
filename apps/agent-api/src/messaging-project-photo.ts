import type { AuthContext } from "@npati/workspace";
import type { GatewayOutboundAttachment } from "./messaging-gateway";
import type { ProjectBrowserQaService } from "./project-browser-qa-service";

type ThumbnailSource = Pick<ProjectBrowserQaService, "inspect" | "getSavedThumbnail">;

const EXTENSIONS: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };

function photo(mimeType: string, base64: string): GatewayOutboundAttachment | null {
  const extension = EXTENSIONS[mimeType];
  if (!extension || !base64) return null;
  return { kind: "image", name: `project.${extension}`, mimeType, dataBase64: base64 };
}

function fromDataUrl(dataUrl: string): GatewayOutboundAttachment | null {
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  return match ? photo(match[1]!, match[2]!) : null;
}

function within<T>(work: Promise<T>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), ms);
    timer.unref?.();
    work.then((value) => { clearTimeout(timer); resolve(value); }, () => { clearTimeout(timer); resolve(null); });
  });
}

/**
 * A picture of the project for a messenger: a fresh screenshot of the site as it is now (the same visual capture as
 * the app's "Create screenshot"), or the last saved one. Null when neither is available: the message then goes as text.
 */
export async function projectPhoto(qa: ThumbnailSource, ctx: AuthContext, companyId: string, projectId: string, timeoutMs = 40_000): Promise<GatewayOutboundAttachment | null> {
  const fresh = await within(qa.inspect(ctx, companyId, {
    projectId, viewport: "desktop", checks: ["screenshot"], screenshotMode: "visual", maxScreenshotBytes: 2_000_000,
  }), timeoutMs);
  const shot = fresh?.screenshots.find((image) => image.captureMode === "visual");
  const captured = shot ? photo(shot.mimeType, shot.base64Data) : null;
  if (captured) return captured;
  const saved = await qa.getSavedThumbnail(ctx, companyId, projectId).catch(() => null);
  return saved ? fromDataUrl(saved.dataUrl) : null;
}
