import { codeSearchTypeArguments } from "./code-search-types";
import { normalizeWorkspacePath } from "./code-tools-path";
import { safeProjectPath } from "./project-workspace";
import { SandboxProviderError } from "./sandbox-provider";

/** A project text search (`code.fs.grep`) run with ripgrep inside the Project sandbox. */
export interface SandboxSearchRequest {
  projectId: string;
  query: string;
  path?: string;
  maxResults?: number;
  timeoutMs?: number;
  glob?: string;
  type?: string;
  ignoreCase?: boolean;
  fixedStrings?: boolean;
  contextLines?: number;
}

/**
 * The ripgrep command for a search, with its bounded result count and timeout. The query travels base64-encoded and
 * every path or glob is single-quoted, so nothing the caller sends is read by the shell. Null for an empty query.
 */
export function buildSandboxSearchCommand(request: SandboxSearchRequest): { command: string; maxResults: number; timeoutMs: number } | null {
  if (typeof request.query !== "string" || !request.query.trim()) return null;
  const maxResults = Math.max(1, Math.min(request.maxResults ?? 200, 1000));
  const timeoutMs = Math.max(1000, Math.min(request.timeoutMs ?? 15_000, 60_000));

  let target = ".";
  if (request.path && request.path !== ".") {
    const safe = safeProjectPath(request.path);
    target = `./${safe.replace(/^\.?\/+/, "")}`;
  }

  const b64Query = Buffer.from(request.query, "utf8").toString("base64");
  const flags: string[] = ["--json", "--line-number", "--no-heading", "--color=never", "--no-require-git", `--max-count ${maxResults}`];
  if (request.ignoreCase) flags.push("-i");
  if (request.fixedStrings) flags.push("-F");
  if (request.contextLines && request.contextLines > 0) {
    flags.push(`-C ${Math.max(0, Math.min(10, request.contextLines))}`);
  }
  if (request.glob !== undefined) {
    const glob = normalizeWorkspacePath(request.glob, { tool: "code.fs.grep", allowGlob: true, maxLength: 256 });
    flags.push("--glob '" + glob.replace(/'/g, "'\''") + "'");
  }
  if (request.type !== undefined) {
    if (!/^[a-zA-Z0-9_-]+$/.test(request.type)) throw new SandboxProviderError("invalid_search_options", "Invalid file type filter", 400);
    for (const [flag, value] of codeSearchTypeArguments(request.type)) flags.push(flag + " '" + value + "'");
  }

  const quotedTarget = "'" + target.replace(/'/g, "'\''") + "'";
  const command = `QUERY="$(printf '%s' "${b64Query}" | base64 -d)" && rg ${flags.join(" ")} -e "$QUERY" -- ${quotedTarget}`;
  return { command, maxResults, timeoutMs };
}
