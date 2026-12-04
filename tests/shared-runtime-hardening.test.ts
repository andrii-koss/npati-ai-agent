import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { SharedProjectRuntimeProvider, projectDiskLimitBytes } from "../apps/agent-api/src/shared-project-runtime-provider";

/**
 * Sandbox audit 2026-11-24, stage 1: the shared runtime is one kernel and one disk for every project of a self-hosted
 * installation. Project commands lose more kernel attack surface, a single file cannot fill the disk, and a project past
 * its disk limit stops instead of filling it for the others.
 */
describe("project command filter", () => {
  const guard = readFileSync("apps/agent-api/project-runtime-guard.c", "utf8");

  it("denies the kernel keyring, userfaultfd and perf events to project commands", () => {
    for (const call of ["keyctl", "add_key", "request_key", "userfaultfd", "perf_event_open", "unshare", "setns", "mount", "ptrace", "bpf"]) {
      expect(guard, call).toContain(`"${call}"`);
    }
  });

  it("makes io_uring unavailable with ENOSYS, so runtimes fall back instead of failing", () => {
    expect(guard).toMatch(/"io_uring_setup", "io_uring_enter", "io_uring_register"/);
    expect(guard).toMatch(/SCMP_ACT_ERRNO\(ENOSYS\), call, 0\)\) fail\("io_uring seccomp rule"\)/);
  });

  it("limits the size of one file a project command writes", () => {
    expect(guard).toMatch(/setrlimit\(RLIMIT_FSIZE, &file_size\)/);
    expect(guard).toContain("4UL * 1024 * 1024 * 1024");
  });
});

describe("project disk limit", () => {
  type Internals = { diskLimit: number; diskUsage: Map<string, unknown>; entries: unknown[]; jobs: Map<string, Set<unknown>>; ready: Promise<void>; entry: () => Promise<unknown>; command: (c: string) => { command: string; cwd: string }; directory: () => string; measureProjectBytes: (dir: string) => Promise<number>; stopSandbox: (...args: unknown[]) => Promise<unknown> };
  const scope = { workspaceId: "w", userId: "u", companyId: "c", projectId: "11111111-1111-4111-8111-111111111111" };
  const entry = { id: "sandbox-1", scope, uid: 10001, port: 3001, state: "running", createdAt: "", lastActivityAt: "", processes: {} as Record<string, { status: string }> };
  function provider(bytes: number) {
    const instance = Object.create(SharedProjectRuntimeProvider.prototype) as SharedProjectRuntimeProvider & Internals;
    const stopSandbox = vi.fn(async () => undefined);
    Object.assign(instance, {
      diskLimit: 1_000, diskUsage: new Map(), entries: [entry], jobs: new Map(), ready: Promise.resolve(),
      entry: async () => entry, command: (command: string) => ({ command, cwd: "." }), directory: () => "/projects/p",
      measureProjectBytes: vi.fn(async () => bytes), stopSandbox,
      collect: vi.fn(async () => ({ status: "completed", exitCode: 0, stdout: "", stderr: "" })),
    });
    return { instance, stopSandbox };
  }

  it("defaults to 10 GB and accepts a configured limit", () => {
    expect(projectDiskLimitBytes({})).toBe(10 * 1024 ** 3);
    expect(projectDiskLimitBytes({ NPATI_PROJECT_DISK_LIMIT_BYTES: String(2 * 1024 ** 3) })).toBe(2 * 1024 ** 3);
    expect(projectDiskLimitBytes({ NPATI_PROJECT_DISK_LIMIT_BYTES: "5" })).toBe(10 * 1024 ** 3);
  });

  it("refuses a new command for a project past its limit and runs it below", async () => {
    const over = provider(2_000).instance;
    await expect(over.executeCommand(scope, "sandbox-1", "ls", { timeoutMs: 1000, outputLimitBytes: 1000 })).rejects.toMatchObject({ code: "project_disk_limit", status: 507 });
    await expect(over.startProcess(scope, "sandbox-1", "npm run dev", { timeoutMs: 1000, outputLimitBytes: 1000 })).rejects.toMatchObject({ code: "project_disk_limit" });
    const under = provider(500).instance;
    await expect(under.executeCommand(scope, "sandbox-1", "ls", { timeoutMs: 1000, outputLimitBytes: 1000 })).resolves.toMatchObject({ exitCode: 0 });
  });

  it("stops the work of a busy project that passed its limit, and leaves idle ones alone", async () => {
    const busy = provider(2_000);
    busy.instance.jobs.set("sandbox-1", new Set([{}]));
    expect(await busy.instance.enforceDiskLimits()).toEqual([scope.projectId]);
    expect(busy.stopSandbox).toHaveBeenCalledWith(scope, "sandbox-1");
    const idle = provider(2_000);
    expect(await idle.instance.enforceDiskLimits()).toEqual([]);
    expect(idle.stopSandbox).not.toHaveBeenCalled();
  });
});
