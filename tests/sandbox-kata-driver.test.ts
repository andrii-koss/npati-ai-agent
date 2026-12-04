import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildSandboxCreateArgs, DockerSandboxProvider } from "../apps/agent-api/src/docker-sandbox-provider";
import { EgressEnforcement } from "../apps/agent-api/src/sandbox-egress-enforcement";
import { createRunnerReadiness } from "../apps/agent-api/src/runner-readiness";

/**
 * Sandbox audit 2026-11-24, stage 3: the Kata driver is the Docker driver with a microVM runtime. Each project runs in its
 * own virtual machine, its workspace is a volume (a tmpfs would be the guest's RAM), and no host folder enters it.
 */
const scope = { workspaceId: "ws", userId: "user", companyId: "company", projectId: "11111111-1111-4111-8111-111111111111" };
const base = { sandboxName: "npati-sb-x", sandboxId: "x", network: "npati-net-x", scope, image: "img@sha256:" + "a".repeat(64), cpus: "2", memory: "4096m", pids: 512, diskBytes: 10 * 1024 ** 3 };
afterEach(() => vi.unstubAllEnvs());

describe("Kata driver container arguments", () => {
  it("selects the microVM runtime and a workspace volume, keeping every container hardening flag", () => {
    const args = buildSandboxCreateArgs({ ...base, ociRuntime: "io.containerd.kata.v2", workspaceVolume: "npati-ws-x" });
    expect(args.slice(0, 3)).toEqual(["create", "--runtime", "io.containerd.kata.v2"]);
    expect(args).toContain("type=volume,source=npati-ws-x,target=/workspace");
    expect(args.join(" ")).not.toMatch(/--tmpfs \/workspace:/);
    expect(args.join(" ")).toMatch(/--tmpfs \/workspace\/\.npati-runtime:/);
    for (const flag of ["--read-only", "--cap-drop", "ALL", "no-new-privileges", "--user", "10001:10001", "--pids-limit"]) expect(args).toContain(flag);
    expect(args.join(" ")).not.toMatch(/docker\.sock|--privileged|type=bind/);
  });

  it("leaves the default container arguments unchanged", () => {
    const args = buildSandboxCreateArgs(base);
    expect(args[1]).toBe("--name");
    expect(args).not.toContain("--runtime");
    expect(args.join(" ")).toMatch(/--tmpfs \/workspace:rw,exec,nosuid,nodev,uid=10001,gid=10001,size=10737418240/);
  });
});

describe("Kata driver provider", () => {
  it("always uses a workspace volume and refuses an invalid runtime name", () => {
    const provider = new DockerSandboxProvider({ ociRuntime: "io.containerd.kata.v2", workspace: "tmpfs" });
    expect((provider as unknown as { limits: { workspace: string } }).limits.workspace).toBe("volume");
    expect(() => new DockerSandboxProvider({ ociRuntime: "kata; rm -rf /" })).toThrow(/OCI runtime/);
  });

  it("refuses a host folder mount before any container exists", async () => {
    vi.stubEnv("NPATI_PROJECT_RUNTIME_MODE", "isolated");
    const admit = vi.fn(async () => ({ reference: base.image, dev: false }));
    const provider = new DockerSandboxProvider({ ociRuntime: "io.containerd.kata.v2" }, { admit } as never, {} as never, { authorizeMount: vi.fn() } as never);
    await expect(provider.createSandbox(scope, { mount: { source: "/home/user/site", target: "/workspace", readOnly: false } }))
      .rejects.toMatchObject({ code: "mounted_folder_unsupported", status: 403 });
  });

  it("removes the workspace volume with the sandbox, and runs Browser QA in a virtual machine too", () => {
    const source = readFileSync("apps/agent-api/src/docker-sandbox-provider.ts", "utf8");
    expect(source).toMatch(/if \(this\.limits\.workspace === "volume"\) await args\("docker", \["volume", "rm", names\.volume\]\)/);
    expect(source).toMatch(/\["run", \.\.\.\(this\.limits\.ociRuntime \? \["--runtime", this\.limits\.ociRuntime\] : \[\]\), "--rm"/);
  });
});

describe("Kata runner readiness", () => {
  const enforcement = () => new EgressEnforcement({
    probe: { proxyHealth: async () => ({ ok: true }), directEgressBlocked: async () => ({ blocked: true }), dnsBypassBlocked: async () => ({ blocked: true }) },
    now: () => 1_000_000,
  });
  const images = { sandbox: "a", egressProxy: "b" };
  const docker = (runtimes: Record<string, unknown>) => async (args: string[]) => ({ ok: true, output: args[0] === "info" ? JSON.stringify(runtimes) : "ok" });

  it("is ready only when Docker knows the microVM runtime", async () => {
    const missing = await createRunnerReadiness({ docker: docker({ runc: {} }), enforcement: enforcement(), images, ociRuntime: "io.containerd.kata.v2", now: () => 1_000_000 }).collect(true);
    expect(missing).toMatchObject({ microvm_runtime_ready: false, overall_ready: false });
    expect(missing.reasons).toContain("microvm_runtime_missing:io.containerd.kata.v2");
    const present = await createRunnerReadiness({ docker: docker({ runc: {}, "io.containerd.kata.v2": {} }), enforcement: enforcement(), images, ociRuntime: "io.containerd.kata.v2", now: () => 1_000_000 }).collect(true);
    expect(present).toMatchObject({ microvm_runtime_ready: true, overall_ready: true });
  });

  it("reports nothing about microVMs for a container runner", async () => {
    const report = await createRunnerReadiness({ docker: docker({ runc: {} }), enforcement: enforcement(), images, now: () => 1_000_000 }).collect(true);
    expect(report.microvm_runtime_ready).toBeUndefined();
    expect(report.overall_ready).toBe(true);
  });

  it("tells the API it runs the Kata driver", () => {
    const source = readFileSync("apps/agent-api/src/sandbox-runner-server.ts", "utf8");
    expect(source).toContain('process.env.NPATI_SANDBOX_DRIVER === "kata" ? "kata" : "docker"');
    expect(source).toContain('runtimeMode: "isolated", driver: sandboxDriver');
    expect(source).toContain('"io.containerd.kata.v2"');
  });
});
