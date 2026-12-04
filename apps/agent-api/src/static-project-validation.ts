import path from "node:path";
import type { AuthContext } from "@npati/workspace";
import { ProjectFileError, type ProjectWorkspace } from "./project-workspace";

/** Older chat runs used the framework public directory even when the static server served the workspace root. */
export async function restoreStaticChatAssets(workspace: Pick<ProjectWorkspace, "readFile" | "createFile">, ctx: AuthContext,
  companyId: string, projectId: string, files: readonly { path: string }[]): Promise<Array<{ path: string }>> {
  const known = new Set(files.map(file => file.path));
  const restored: Array<{ path: string }> = [];
  for (const { path: source } of files) {
    if (!/^public\/assets\/chat\/[a-f0-9]{32}\.(?:png|jpg|webp|gif|mp4|webm|ogv|mov)$/u.test(source)) continue;
    const destination = source.slice("public/".length);
    if (known.has(destination)) continue;
    const file = await workspace.readFile(ctx, companyId, projectId, source);
    if (file.contentBase64 === undefined) throw new Error(`Static chat asset could not be read as binary: ${source}`);
    try { await workspace.createFile(ctx, companyId, projectId, destination, Buffer.from(file.contentBase64, "base64")); }
    catch (error) {
      if (!(error instanceof ProjectFileError) || error.code !== "file_exists") throw error;
    }
    restored.push({ path: destination });
  }
  return restored;
}

/** Validate authored HTML resources before opening a static server, without running user scripts. */
export async function validateStaticProjectResources(files: Array<{path:string}>, read: (file:string)=>Promise<string>): Promise<void> {
  const known = new Set(files.map(file => file.path));
  if (!known.has("index.html")) throw Error("Static website is missing index.html");
  const assertPresent = (resource: string, source: string) => {
    if (!known.has(resource)) throw Error("Static website references missing resource: " + resource + " (from " + source + ")");
  };
  for (const file of files.filter(file => /\.html?$/i.test(file.path))) {
    const html = await read(file.path);
    const documentUrl = new URL(file.path, "http://project.local/");
    const baseHref = html.match(/<base\b[^>]*\bhref\s*=\s*["']([^"']+)["']/i)?.[1];
    const base = baseHref ? new URL(baseHref, documentUrl) : documentUrl;
    for (const tag of html.matchAll(/<(?:script|link|img|source|video|audio)\b[^>]*>/gi)) {
      for (const match of tag[0].matchAll(/\b(?:src|href|poster)\s*=\s*["']([^"']+)["']/gi)) {
        const target = match[1]!;
        if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(target)) continue;
        const url = new URL(target, base);
        if (url.origin !== documentUrl.origin) continue;
        const resource = path.posix.normalize(decodeURIComponent(url.pathname).replace(/^\/+/, ""));
        assertPresent(resource, file.path);
      }
    }
  }
  for (const file of files.filter(file => /\.css$/i.test(file.path))) {
    const css = (await read(file.path)).replace(/\/\*[\s\S]*?\*\//g, "");
    for (const url of css.matchAll(/url\(\s*(?:["']([^"']+)["']|([^\s)'";]+))\s*\)/gi)) {
      const target = url[1] ?? url[2] ?? "";
      if (!/(?:^|\/)assets\/chat\//u.test(target) || /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(target)) continue;
      if (target.startsWith("/")) throw Error(`Static chat asset URL must be relative to its stylesheet: ${target} (from ${file.path})`);
      const resource = decodeURIComponent(new URL(target, new URL(file.path, "http://project.local/")).pathname.slice(1));
      assertPresent(resource, file.path);
    }
  }
}
