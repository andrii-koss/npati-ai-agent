import { createHash } from "node:crypto";
import { posix } from "node:path";
import type { SandboxCommandResult, SandboxFile } from "./sandbox-provider";

const scaffoldConfig = /^\s*import\s*\{\s*defineConfig\s*\}\s*from\s*["']astro\/config["']\s*;?\s*export\s+default\s+defineConfig\(\s*\{\s*output\s*:\s*["']static["']\s*,?\s*\}\s*\)\s*;?\s*$/u;
const moduleExtensions = [".mjs", ".js", ".mts", ".ts", ".jsx", ".tsx", ".json", ".astro"];
const moduleImports = /^\s*import\b(?!\s+type\b)\s*(?:[\w$*{},\s]+?\s+from\s*)?["'](\.{1,2}\/[^"'\r\n\\]+)["']/gmu;

/** The generated root Astro scaffold has standard resolution and static routes. Other build configurations use Astro directly. */
export function inspectAstroBuild(command: string, cwd: string, files: ReadonlyMap<string, SandboxFile>) {
  if (cwd !== "." || command !== "npm run build" || !scaffoldConfig.test(files.get("astro.config.mjs")?.content ?? "")) return;
  if ([...files.keys()].some(path => /^astro\.config\.(?:js|cjs|ts|mts|cts)$/u.test(path))) return;
  try {
    const { scripts } = JSON.parse(files.get("package.json")?.content ?? "{}") as { scripts?: Record<string, string> };
    if (scripts?.build?.trim() !== "astro build" || scripts.prebuild || scripts.postbuild) return;
  } catch { return; }

  const exactPaths = new Set(files.keys());
  const foldedPaths = new Map([...exactPaths].sort().map(path => [path.toLowerCase(), path]));
  const findings: string[] = [];
  for (const [path, file] of files) {
    if (!path.endsWith(".astro") || file.encoding === "base64") continue;
    const frontmatter = /^(?:\uFEFF)?---[ \t]*\r?\n([\s\S]*?)(?:\r?\n)?^---[ \t]*(?:\r?\n|$)/mu.exec(file.content);
    const frontmatterSource = frontmatter?.index === 0 ? frontmatter[1]! : "";
    // Preserve quoted imports, while avoiding commented imports and examples in template strings.
    const source = frontmatterSource.replace(/"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|`(?:\\[\s\S]|[^`\\])*`|\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/gu,
      token => /^["']/u.test(token) ? token : token.replace(/[^\r\n]/gu, " "));
    for (const [, specifier] of source.matchAll(moduleImports)) {
      if (!specifier || /[?#%]/u.test(specifier)) continue;
      const target = posix.normalize(posix.join(posix.dirname(path), specifier));
      if (target.startsWith("../") && target !== "..") continue;
      const plain = posix.extname(target);
      const tsSource = /\.(?:js|jsx|mjs)$/u.test(plain) ? target.replace(/\.([mj]?)js(x?)$/u, ".$1ts$2") : target;
      const candidates = [target, tsSource, ...moduleExtensions.flatMap(ext => [target + ext, posix.join(target, "index" + ext)])];
      if (candidates.some(candidate => exactPaths.has(candidate))) continue;
      const matchingCase = candidates.map(candidate => foldedPaths.get(candidate.toLowerCase())).find(Boolean);
      const relative = matchingCase && posix.relative(posix.dirname(path), matchingCase);
      findings.push(`${path}: Error: import ${JSON.stringify(specifier)} ${relative
        ? `has different filename casing. Use ${JSON.stringify(relative.startsWith(".") ? relative : "./" + relative)}.`
        : `does not resolve from this file. Check the relative path to ${posix.basename(target)}.`}`);
    }
    if (path.startsWith("src/pages/") && /\[[^/\]]+\]/u.test(path) && !/\bgetStaticPaths\b|\bexport\s*\*|\bprerender\s*=\s*false\b/u.test(source)) {
      findings.push(`${path}: Error: a static dynamic route must export getStaticPaths().`);
    }
  }
  return findings;
}

/** Hash files delivered to this sandbox and effective environment. No source or environment values are kept in the receipt. */
export function astroBuildInputs(runId: string, environment: Record<string, string>, files: ReadonlyMap<string, SandboxFile>): string {
  const hash = createHash("sha256").update(JSON.stringify([runId, Object.entries(environment).sort()]));
  for (const name of [...files.keys()].sort()) {
    const file = files.get(name)!;
    hash.update(JSON.stringify([name, file.encoding, file.content]));
  }
  return hash.digest("hex");
}

// Probe the installed dependency tree and generated output inside the same sandbox. Symlinks outside these trees,
// missing artifacts and very large trees fall back to running the configured build.
export const astroBuildArtifactProbe = `node -e 'const fs=require("node:fs"),path=require("node:path"),hash=require("node:crypto").createHash("sha256");
const cwd=fs.realpathSync("."),roots=["dist","node_modules"].map(name=>path.join(cwd,name));
if(!fs.lstatSync("dist/index.html").isFile()||!fs.lstatSync("node_modules/astro/package.json").isFile())process.exit(1);
let entries=0;
function visit(file,root){if(++entries>30000)process.exit(1);
const stat=fs.lstatSync(file,{bigint:true}); hash.update(JSON.stringify([path.relative(cwd,file),...([stat.dev,stat.ino,stat.mode,stat.size,stat.mtimeNs,stat.ctimeNs].map(String))]));
if(stat.isSymbolicLink()){const target=fs.realpathSync(file);if(!target.startsWith(root+path.sep))process.exit(1);hash.update(target);return;}
if(stat.isDirectory()){for(const name of fs.readdirSync(file).sort())visit(path.join(file,name),root);return;}
if(!stat.isFile())process.exit(1);}
for(const root of roots)visit(root,root);process.stdout.write("astro-build:"+hash.digest("hex")+"\\n");'`.replace(/\n/gu, " ");

type BuildResult = { raw: SandboxCommandResult; operation?: string };

export class AstroBuildReceipts {
  private readonly successful = new Map<string, { inputs: string; artifacts: string }>();

  forget(sandboxId: string): void { this.successful.delete(sandboxId); }

  async run(input: {
    sandboxId: string; command: string; cwd: string; readOnly: boolean; verification: boolean;
    runId?: string; signal?: AbortSignal; files?: ReadonlyMap<string, SandboxFile>; environment: Record<string, string>;
    dispatch(): Promise<SandboxCommandResult>; probe(): Promise<SandboxCommandResult>;
  }): Promise<BuildResult> {
    const { sandboxId, runId, files, environment, signal } = input;
    const findings = runId && files ? inspectAstroBuild(input.command, input.cwd, files) : undefined;
    const previous = this.successful.get(sandboxId);
    if (!input.readOnly) this.forget(sandboxId);
    if (!findings || !runId || !files) return { raw: await input.dispatch() };
    signal?.throwIfAborted();
    const receipt = { durationMs: 0, step: "install_build", tool: "project.terminal.exec", retryable: false };
    if (findings.length) return { operation: "Astro pre-build check", raw: {
      ...receipt, status: "failed", exitCode: 1, stdout: "", stderr: findings.slice(0, 30).join("\n"),
    } };

    const inputs = astroBuildInputs(runId, environment, files);
    const probe = async () => {
      const result = await input.probe().catch(() => undefined);
      signal?.throwIfAborted();
      return result?.exitCode === 0 ? /^astro-build:([a-f0-9]{64})$/mu.exec(result.stdout)?.[1] : undefined;
    };
    if (input.verification && previous?.inputs === inputs && previous.artifacts === await probe()) {
      this.successful.set(sandboxId, previous);
      return { operation: "Reused Astro build", raw: {
        ...receipt, status: "completed", exitCode: 0, stdout: "Reused the successful Astro build for these unchanged inputs.", stderr: "",
      } };
    }
    const raw = await input.dispatch();
    if (raw.status === "completed" && raw.exitCode === 0) {
      const artifacts = await probe();
      if (artifacts) this.successful.set(sandboxId, { inputs, artifacts });
      if (this.successful.size > 256) this.successful.delete(this.successful.keys().next().value!);
    }
    return { raw };
  }
}
