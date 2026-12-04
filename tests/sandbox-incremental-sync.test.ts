import { execFileSync, spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile, access } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { sandboxDownloadScript } from "../apps/agent-api/src/docker-sandbox-provider";
import { SharedProjectRuntimeProvider } from "../apps/agent-api/src/shared-project-runtime-provider";
import { ProjectSandboxService } from "../apps/agent-api/src/project-sandbox-service";
import type { SandboxProvider } from "../apps/agent-api/src/sandbox-provider";

/**
 * Sandbox audit 2026-11-24, stage 4: syncing a project with its sandbox. Reading files back is one process instead of
 * one per file, and after the first upload a sandbox receives only the files that changed.
 */
describe("reading a sandbox's files in one pass", () => {
  it("returns every project file, skips generated folders and links, and keeps bytes exact", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "npati-download-"));
    try {
      await mkdir(path.join(root, "src"), { recursive: true });
      await mkdir(path.join(root, "node_modules", "x"), { recursive: true });
      await writeFile(path.join(root, "src", "app.js"), "console.log('hi');");
      await writeFile(path.join(root, "logo.png"), Buffer.from([137, 80, 78, 71, 0, 255]));
      await writeFile(path.join(root, "node_modules", "x", "index.js"), "skip");
      await symlink(path.join(root, "src", "app.js"), path.join(root, "link.js")).catch(() => undefined);
      const output = execFileSync(process.execPath, ["-e", sandboxDownloadScript(100, 1_000_000, root)], { encoding: "utf8" });
      const files = (JSON.parse(output) as Array<{ path: string; content: string }>).map((file) => ({ path: file.path.split(path.sep).join("/"), bytes: Buffer.from(file.content, "base64") }));
      expect(files.map((file) => file.path).sort()).toEqual(["logo.png", "src/app.js"]);
      expect(files.find((file) => file.path === "logo.png")!.bytes).toEqual(Buffer.from([137, 80, 78, 71, 0, 255]));
    } finally { await rm(root, { recursive: true, force: true }); }
  });

  it("stops inside the sandbox when a limit is passed", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "npati-download-"));
    try {
      for (let index = 0; index < 3; index++) await writeFile(path.join(root, `f${index}.txt`), "0123456789");
      expect(spawnSync(process.execPath, ["-e", sandboxDownloadScript(2, 1_000_000, root)]).status).toBe(3);
      expect(spawnSync(process.execPath, ["-e", sandboxDownloadScript(100, 15, root)]).status).toBe(4);
    } finally { await rm(root, { recursive: true, force: true }); }
  });
});

describe("incremental upload into the shared runtime", () => {
  async function runtime(root: string) {
    const provider = Object.create(SharedProjectRuntimeProvider.prototype) as SharedProjectRuntimeProvider;
    Object.assign(provider, {
      entry: async () => ({}),
      collect: async (_entry: unknown, _executable: string, args: string[], input: string) =>
        ({ exitCode: 0, stdout: execFileSync(process.execPath, args, { cwd: root, input, encoding: "utf8" }), stderr: "" }),
    });
    return provider;
  }
  const scope = { workspaceId: "w", userId: "u", companyId: "c", projectId: "p" };

  it("writes the changed files and keeps the unchanged ones it was not sent", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "npati-upload-"));
    try {
      await writeFile(path.join(root, "a.txt"), "old");
      await writeFile(path.join(root, "b.txt"), "unchanged");
      await writeFile(path.join(root, "c.txt"), "deleted in the project");
      const provider = await runtime(root);
      await provider.uploadFiles(scope, "sandbox", [{ path: "a.txt", content: "new" }], { keep: ["a.txt", "b.txt"], removed: ["c.txt"] });
      expect(await readFile(path.join(root, "a.txt"), "utf8")).toBe("new");
      expect(await readFile(path.join(root, "b.txt"), "utf8")).toBe("unchanged");
      await expect(access(path.join(root, "c.txt"))).rejects.toThrow();
    } finally { await rm(root, { recursive: true, force: true }); }
  });

  it("still treats an upload without options as the whole project", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "npati-upload-"));
    try {
      await writeFile(path.join(root, "stale.txt"), "x");
      await (await runtime(root)).uploadFiles(scope, "sandbox", [{ path: "a.txt", content: "a" }]);
      await expect(access(path.join(root, "stale.txt"))).rejects.toThrow();
      expect(await readFile(path.join(root, "a.txt"), "utf8")).toBe("a");
    } finally { await rm(root, { recursive: true, force: true }); }
  });
});

describe("what the project sandbox service sends", () => {
  it("sends the whole project first, then only the changed files with the kept and removed paths", async () => {
    let files: Record<string, string> = { "index.html": "<h1>1</h1>", "app.js": "a()", "old.css": "x" };
    const workspace = {
      listFiles: async () => Object.entries(files).map(([file, content]) => ({ path: file, revision: `${file}:${content}`, size: content.length, mtimeMs: 1 })),
      readFile: async (_ctx: unknown, _company: string, _project: string, file: string) => ({ path: file, content: files[file]!, revision: `${file}:${files[file]}`, size: files[file]!.length, binary: false }),
    };
    const uploadFiles = vi.fn(async () => undefined);
    const service = new ProjectSandboxService({ get: vi.fn() } as never, {} as never, workspace as never, { uploadFiles } as unknown as SandboxProvider, {} as never);
    const upload = (service as unknown as { upload: (...args: unknown[]) => Promise<unknown> }).upload.bind(service);
    const project = { id: "p", companyId: "c" };
    await upload({}, project, {}, "sandbox-1", null);
    expect(uploadFiles).toHaveBeenLastCalledWith({}, "sandbox-1", expect.arrayContaining([expect.objectContaining({ path: "old.css" })]));
    expect((uploadFiles.mock.calls[0] as unknown[])[2]).toHaveLength(3);

    files = { "index.html": "<h1>2</h1>", "app.js": "a()" };
    await upload({}, project, {}, "sandbox-1", null);
    const [, , changed, options] = uploadFiles.mock.calls[1] as unknown as [unknown, unknown, Array<{ path: string }>, { keep: string[]; removed: string[] }];
    expect(changed.map((file) => file.path)).toEqual(["index.html"]);
    expect(options.keep.sort()).toEqual(["app.js", "index.html"]);
    expect(options.removed).toEqual(["old.css"]);
  });
});
