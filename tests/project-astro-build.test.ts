import { createHash } from "node:crypto";
import { expect, it, vi } from "vitest";
import type { AuthContext } from "@npati/workspace";
import type { SandboxCommandResult, SandboxFile, SandboxScope } from "../apps/agent-api/src/sandbox-provider";
import { astroBuildArtifactProbe, inspectAstroBuild } from "../apps/agent-api/src/project-astro-build";
import { ProjectSandboxService } from "../apps/agent-api/src/project-sandbox-service";
import type { ProjectWorkspace } from "../apps/agent-api/src/project-workspace";

const command = "npm run build";
const config = 'import { defineConfig } from "astro/config";\nexport default defineConfig({ output: "static" });\n';
const files = (overrides: Record<string, string> = {}) => new Map<string, SandboxFile>(Object.entries({
  "package.json": JSON.stringify({ scripts: { build: "astro build" }, dependencies: { astro: "5.7.13" } }),
  "astro.config.mjs": config,
  "package-lock.json": "{}",
  "src/layouts/Base.astro": "<slot />",
  "src/data/posts.ts": "export const posts = [];",
  "src/pages/index.astro": '---\nimport Base from "../layouts/Base.astro";\n---\n<Base />',
  ...overrides,
}).map(([path, content]) => [path, { path, content }]));

function sandboxFixture(source = files()) {
  const ctx: AuthContext = { workspaceId: "workspace", userId: "owner", permissions: ["workspace:write"] };
  const companyId = "company", projectId = "project", sandboxId = "sandbox";
  const fileContent = (file: SandboxFile) => ({ ...file, size: file.content.length, revision: createHash("sha256").update(file.content).digest("hex") });
  const workspace = {
    listFiles: async () => [...source.values()].map(fileContent),
    readFile: async (_ctx: AuthContext, _companyId: string, _projectId: string, path: string) => fileContent(source.get(path)!),
  } as unknown as ProjectWorkspace;
  let artifact = "a".repeat(64);
  const executeCommand = vi.fn(async (_scope: SandboxScope, _id: string, cmd: string): Promise<SandboxCommandResult> => ({
    status: "completed", exitCode: 0, durationMs: 20, stdout: cmd === astroBuildArtifactProbe ? `astro-build:${artifact}` : "Build complete!",
    stderr: "", step: "command", tool: "project.terminal.exec", retryable: false,
  }));
  let synced: SandboxFile[] = [];
  const provider = { getStatus: vi.fn(async () => ({ state: "running" })), executeCommand,
    uploadFiles: vi.fn(async (_scope: SandboxScope, _id: string, updates: SandboxFile[]) => {
      const all = new Map(synced.map(file => [file.path, file]));
      for (const file of updates) all.set(file.path, file);
      synced = [...all.values()];
    }), downloadFiles: vi.fn(async () => synced),
  };
  const events = { append: vi.fn(async () => undefined) };
  const service = new ProjectSandboxService({ get: vi.fn(async () => ({ id: projectId, companyId, sandboxId })) } as never, {} as never,
    workspace, provider as never, events as never);
  const run = (captureFailure = false, options: { command?: string; runId?: string } = {}) => service.execute(ctx, companyId, {
    projectId, command, runId: "run", agentId: "system", captureFailure, ...options,
  });
  return { run, events, provider, source, setArtifact: (value: string) => { artifact = value; },
    builds: () => executeCommand.mock.calls.filter(([, , cmd]) => cmd === command).length };
}

it("reports the relative imports, casing and missing static route export together before running Astro", async () => {
  const setup = sandboxFixture(files({
    "src/pages/404.astro": '---\nimport Base from "../layouts/base.astro";\n---\n<Base />',
    "src/pages/iontralacha/index.astro": '---\nimport Base from "../layouts/Base.astro";\nimport { posts } from "../data/posts";\n---\n<Base />',
    "src/pages/iontralacha/[slug].astro": '---\nimport Base from "../../layouts/Base.astro";\n---\n<Base />',
  }));
  await expect(setup.run()).rejects.toMatchObject({ code: "build_failed", message: expect.stringContaining("getStaticPaths()") });
  const checks = await setup.run(true);
  expect(checks).toMatchObject({ exitCode: 1, status: "failed" });
  expect(checks.stderr.split("\n")).toHaveLength(4);
  expect(checks.stderr).toContain('Use "../layouts/Base.astro"');
  expect(checks.stderr).toContain('"../data/posts" does not resolve');
  expect(checks.stderr).toContain('"../layouts/Base.astro" does not resolve');
  expect(setup.provider.executeCommand).not.toHaveBeenCalled();
  expect(setup.provider.downloadFiles).not.toHaveBeenCalled();
  expect(setup.events.append).toHaveBeenLastCalledWith(expect.anything(), "company", "project", expect.objectContaining({ commandSummary: "Astro pre-build check" }));
});

it("reuses a successful manual build for verification and rebuilds after source or sandbox changes", async () => {
  const setup = sandboxFixture();
  await expect(setup.run()).resolves.toMatchObject({ exitCode: 0 });
  await expect(setup.run(true)).resolves.toMatchObject({ stdout: expect.stringContaining("Reused"), exitCode: 0 });
  expect(setup.builds()).toBe(1);
  expect(setup.events.append).toHaveBeenLastCalledWith(expect.anything(), "company", "project", expect.objectContaining({ commandSummary: "Reused Astro build" }));
  setup.source.set("src/data/posts.ts", { path: "src/data/posts.ts", content: 'export const posts = ["new"];' });
  await setup.run(true);
  expect(setup.builds()).toBe(2);
  setup.setArtifact("b".repeat(64));
  await setup.run(true);
  expect(setup.builds()).toBe(3);
  setup.setArtifact("");
  await setup.run(true);
  expect(setup.builds()).toBe(4);
  await setup.run(true, { runId: "other-run" });
  expect(setup.builds()).toBe(5);
});

it("leaves custom Astro configuration to Astro and accepts static route re-exports", () => {
  expect(inspectAstroBuild(command, ".", files({ "astro.config.mjs": config.replace('"static"', '"server"') }))).toBeUndefined();
  expect(inspectAstroBuild(command, ".", files({
    "src/pages/post/[slug].astro": '---\n// import Bad from "./not-present";\nimport type { Local } from "./declarations";\nexport { getStaticPaths } from "../../data/posts";\n---\n<p />',
  }))).toEqual([]);
});
