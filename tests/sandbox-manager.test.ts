import { describe, expect, it, vi } from "vitest";
import { SandboxManager, allowedSandboxDrivers, createConfiguredSandboxProvider, parseSandboxNodes, type SandboxNode } from "../apps/agent-api/src/sandbox-manager";
import { InMemorySandboxPlacementStore, STALE_RESERVATION_MS } from "../apps/agent-api/src/sandbox-placement-store";
import { RemoteSandboxProvider, SandboxProviderError, type SandboxProvider, type SandboxScope } from "../apps/agent-api/src/sandbox-provider";

/**
 * Sandbox audit 2026-11-24, stage 2: the Sandbox Manager places sandboxes on runner nodes, routes every call to the node
 * holding the sandbox, and enforces the per-Company limit across nodes, with placements kept outside the runners.
 */
const scope = (projectId: string, companyId = "company-a"): SandboxScope => ({ workspaceId: "ws", userId: "user", companyId, projectId });

function fakeNode(id: string, options: { capacity?: number; driver?: SandboxNode["driver"]; create?: () => Promise<never> } = {}) {
  let next = 0;
  const provider = {
    createSandbox: vi.fn(options.create ?? (async () => ({ id: `${id}-sb-${++next}`, state: "created", createdAt: "", lastActivityAt: "" }))),
    getStatus: vi.fn(async (_scope: SandboxScope, sandboxId: string) => ({ id: sandboxId, state: "running", createdAt: "", lastActivityAt: "" })),
    destroySandbox: vi.fn(async () => undefined),
    executeCommand: vi.fn(async () => ({ status: "completed", exitCode: 0, stdout: id, stderr: "", durationMs: 1, step: "command", tool: "t", retryable: false })),
    pruneProjects: vi.fn(async () => ({ removed: [] as string[] })),
  } as unknown as SandboxProvider & Record<string, ReturnType<typeof vi.fn>>;
  return { id, driver: options.driver ?? "docker", capacity: options.capacity ?? 10, provider } satisfies SandboxNode;
}

describe("Sandbox Manager", () => {
  it("places a new sandbox on the least loaded node and routes later calls to it", async () => {
    const a = fakeNode("node-a", { capacity: 2 }), b = fakeNode("node-b", { capacity: 2 });
    const manager = new SandboxManager([a, b], new InMemorySandboxPlacementStore(), { maxPerCompany: 10 });
    const first = await manager.createSandbox(scope("p1"));
    const second = await manager.createSandbox(scope("p2"));
    expect([first.id, second.id].sort()).toEqual(["node-a-sb-1", "node-b-sb-1"]);
    const result = await manager.executeCommand(scope("p2"), second.id, "ls", { timeoutMs: 1000, outputLimitBytes: 1000 });
    expect(result.stdout).toBe(second.id.startsWith("node-a") ? "node-a" : "node-b");
  });

  it("refuses a sandbox of another project, and treats an unknown one as missing so it is recreated", async () => {
    const manager = new SandboxManager([fakeNode("node-a")], new InMemorySandboxPlacementStore(), { maxPerCompany: 10 });
    const created = await manager.createSandbox(scope("p1"));
    await expect(manager.getStatus(scope("p2"), created.id)).rejects.toMatchObject({ code: "sandbox_scope_denied", status: 403 });
    await expect(manager.getStatus(scope("p1", "company-b"), created.id)).rejects.toMatchObject({ status: 403 });
    await expect(manager.getStatus(scope("p1"), "unknown")).rejects.toMatchObject({ code: "sandbox_not_found", status: 404 });
  });

  it("holds the per-Company limit across every node", async () => {
    const manager = new SandboxManager([fakeNode("node-a"), fakeNode("node-b")], new InMemorySandboxPlacementStore(), { maxPerCompany: 3 });
    for (const project of ["p1", "p2", "p3"]) await manager.createSandbox(scope(project));
    await expect(manager.createSandbox(scope("p4"))).rejects.toMatchObject({ code: "sandbox_quota_exceeded", status: 429 });
    // Another Company is not affected, and the same project may replace its own sandbox.
    await expect(manager.createSandbox(scope("p9", "company-b"))).resolves.toBeTruthy();
    await expect(manager.createSandbox(scope("p1"))).resolves.toBeTruthy();
  });

  it("frees the Company's place when a sandbox is destroyed", async () => {
    const manager = new SandboxManager([fakeNode("node-a")], new InMemorySandboxPlacementStore(), { maxPerCompany: 1 });
    const created = await manager.createSandbox(scope("p1"));
    await expect(manager.createSandbox(scope("p2"))).rejects.toMatchObject({ code: "sandbox_quota_exceeded" });
    await manager.destroySandbox(scope("p1"), created.id);
    await expect(manager.createSandbox(scope("p2"))).resolves.toBeTruthy();
  });

  it("skips full nodes and says so when all are full", async () => {
    const a = fakeNode("node-a", { capacity: 1 }), b = fakeNode("node-b", { capacity: 1 });
    const manager = new SandboxManager([a, b], new InMemorySandboxPlacementStore(), { maxPerCompany: 10 });
    await manager.createSandbox(scope("p1"));
    await manager.createSandbox(scope("p2"));
    await expect(manager.createSandbox(scope("p3"))).rejects.toMatchObject({ code: "runtime_capacity", status: 429 });
  });

  it("moves to the next node when one is unavailable, but not past a real refusal", async () => {
    const down = fakeNode("node-a", { create: async () => { throw new SandboxProviderError("runner_unavailable", "down", 503, "createSandbox", "t", true); } });
    const up = fakeNode("node-b");
    const store = new InMemorySandboxPlacementStore();
    const manager = new SandboxManager([down, up], store, { maxPerCompany: 10 });
    expect((await manager.createSandbox(scope("p1"))).id).toBe("node-b-sb-1");
    expect((await store.loadByNode()).get("node-a")).toBeUndefined();
    const refusing = fakeNode("node-c", { create: async () => { throw new SandboxProviderError("sandbox_image_denied", "no", 403); } });
    const strict = new SandboxManager([refusing, fakeNode("node-d")], new InMemorySandboxPlacementStore(), { maxPerCompany: 10 });
    await expect(strict.createSandbox(scope("p1"))).rejects.toMatchObject({ code: "sandbox_image_denied" });
  });

  it("forgets a sandbox whose node was removed or lost it", async () => {
    const store = new InMemorySandboxPlacementStore();
    const a = fakeNode("node-a");
    const created = await new SandboxManager([a], store, { maxPerCompany: 10 }).createSandbox(scope("p1"));
    const withoutA = new SandboxManager([fakeNode("node-b")], store, { maxPerCompany: 10 });
    await expect(withoutA.getStatus(scope("p1"), created.id)).rejects.toMatchObject({ code: "sandbox_not_found", status: 404 });
    expect(await store.get(created.id)).toBeNull();

    const b = fakeNode("node-b");
    const manager = new SandboxManager([b], store, { maxPerCompany: 10 });
    const other = await manager.createSandbox(scope("p2"));
    (b.provider.getStatus as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new SandboxProviderError("sandbox_not_found", "gone", 404));
    await expect(manager.getStatus(scope("p2"), other.id)).rejects.toMatchObject({ status: 404 });
    expect(await store.get(other.id)).toBeNull();
  });

  it("stops counting a reservation that was never bound", async () => {
    let now = 0;
    const store = new InMemorySandboxPlacementStore(() => now);
    const reserved = await store.reserve({ nodeId: "node-a", driver: "docker", workspaceId: "ws", companyId: "c", projectId: "p1" }, { maxPerCompany: 1, nodeCapacity: 1 });
    expect("reservationId" in reserved).toBe(true);
    expect(await store.reserve({ nodeId: "node-a", driver: "docker", workspaceId: "ws", companyId: "c", projectId: "p2" }, { maxPerCompany: 1, nodeCapacity: 5 })).toEqual({ refused: "company_quota" });
    now = STALE_RESERVATION_MS + 1;
    expect("reservationId" in await store.reserve({ nodeId: "node-a", driver: "docker", workspaceId: "ws", companyId: "c", projectId: "p2" }, { maxPerCompany: 1, nodeCapacity: 5 })).toBe(true);
  });
});

describe("Sandbox Manager configuration", () => {
  it("lets a hosted deployment place sandboxes only on microVM drivers", () => {
    expect(allowedSandboxDrivers("npati_hosted")).toEqual(["kata", "firecracker"]);
    expect(allowedSandboxDrivers("self_hosted")).toEqual(["shared", "docker", "kata", "firecracker"]);
    const store = new InMemorySandboxPlacementStore();
    expect(() => new SandboxManager([fakeNode("node-a", { driver: "docker" })], store, { deploymentType: "npati_hosted", maxPerCompany: 5 })).toThrow(/allows only kata, firecracker/);
    expect(() => new SandboxManager([fakeNode("node-a", { driver: "shared" })], store, { deploymentType: "npati_hosted", maxPerCompany: 5 })).toThrow(/allows only/);
    expect(new SandboxManager([fakeNode("node-a", { driver: "kata" })], store, { deploymentType: "npati_hosted", maxPerCompany: 5 }).executionMode).toBe("isolated");
  });

  it("refuses a mix of the shared runtime with isolated drivers, duplicate ids and empty lists", () => {
    const store = new InMemorySandboxPlacementStore();
    expect(() => new SandboxManager([fakeNode("a", { driver: "shared" }), fakeNode("b", { driver: "docker" })], store, { maxPerCompany: 5 })).toThrow(/mix/);
    expect(() => new SandboxManager([fakeNode("a"), fakeNode("a")], store, { maxPerCompany: 5 })).toThrow(/Duplicate/);
    expect(() => new SandboxManager([], store, { maxPerCompany: 5 })).toThrow(/at least one/);
  });

  it("reads NPATI_SANDBOX_NODES without secrets in the list", () => {
    expect(parseSandboxNodes('[{"id":"kvm-1","url":"https://kvm-1.internal:7865","driver":"kata","capacity":40,"secretEnv":"NPATI_RUNNER_KVM1_SECRET"}]'))
      .toEqual([{ id: "kvm-1", url: "https://kvm-1.internal:7865", driver: "kata", capacity: 40, secretEnv: "NPATI_RUNNER_KVM1_SECRET", mode: undefined }]);
    expect(() => parseSandboxNodes('[{"id":"x","url":"https://x","driver":"lxc"}]')).toThrow(/driver/);
    expect(() => parseSandboxNodes('[{"id":"x","url":"https://x","driver":"kata","secretEnv":"not a name"}]')).toThrow(/secretEnv/);
    expect(() => parseSandboxNodes("{}")).toThrow(/non-empty JSON array/);
  });

  it("keeps the single runner when no node list is configured", () => {
    const single = createConfiguredSandboxProvider({ env: { NPATI_SANDBOX_RUNNER_URL: "https://runner.example", NPATI_SANDBOX_RUNNER_SECRET: "s".repeat(40) } });
    expect(single).toBeInstanceOf(RemoteSandboxProvider);
    expect(createConfiguredSandboxProvider({ env: {} })).toBeUndefined();
    const managed = createConfiguredSandboxProvider({ env: {
      NPATI_SANDBOX_NODES: '[{"id":"kvm-1","url":"https://kvm-1.example","driver":"kata","secretEnv":"NODE_SECRET"}]', NODE_SECRET: "n".repeat(40),
    }, deploymentType: "npati_hosted" });
    expect(managed).toBeInstanceOf(SandboxManager);
    expect(() => createConfiguredSandboxProvider({ env: { NPATI_SANDBOX_NODES: '[{"id":"d","url":"https://d.example","driver":"docker"}]', NPATI_SANDBOX_RUNNER_SECRET: "s".repeat(40) }, deploymentType: "npati_hosted" })).toThrow(/allows only/);
  });
});

describe("runner node driver check", () => {
  it("refuses a node that runs another driver than configured", async () => {
    vi.stubEnv("NPATI_RUNNER_READINESS_WAIT_MS", "0");
    const transport = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({ overall_ready: true, details: { runtimeMode: "isolated", driver: "docker" } })));
    const provider = new RemoteSandboxProvider("https://kvm-1.example", "k".repeat(40), transport, "remote", "isolated", { driver: "kata" });
    await expect(provider.getStatus(scope("p1"), "s")).rejects.toMatchObject({ code: "runtime_architecture_violation" });
    vi.unstubAllEnvs();
  });

  it("accepts a node that reports the configured driver", async () => {
    const transport = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(JSON.stringify({ overall_ready: true, details: { runtimeMode: "isolated", driver: "kata" } })))
      .mockResolvedValueOnce(new Response(JSON.stringify({ result: { id: "s", state: "running", createdAt: "", lastActivityAt: "" } })));
    const provider = new RemoteSandboxProvider("https://kvm-1.example", "k".repeat(40), transport, "remote", "isolated", { driver: "kata" });
    expect((await provider.getStatus(scope("p1"), "s")).state).toBe("running");
  });
});

describe("Sandbox Manager operations (stage 5)", () => {
  it("places no new sandbox on a draining node and keeps routing to its existing ones", async () => {
    const store = new InMemorySandboxPlacementStore();
    const a = fakeNode("node-a"), b = fakeNode("node-b");
    const existing = await new SandboxManager([a], store, { maxPerCompany: 10 }).createSandbox(scope("p1"));
    const manager = new SandboxManager([{ ...a, draining: true }, b], store, { maxPerCompany: 10 });
    expect((await manager.createSandbox(scope("p2"))).id).toBe("node-b-sb-1");
    await expect(manager.getStatus(scope("p1"), existing.id)).resolves.toMatchObject({ id: existing.id });
    expect(await manager.capacityReport()).toEqual([
      { id: "node-a", driver: "docker", capacity: 10, used: 1, draining: true },
      { id: "node-b", driver: "docker", capacity: 10, used: 1, draining: false },
    ]);
  });

  it("reconciles placements with the nodes: gone sandboxes are forgotten, unreachable nodes are left alone", async () => {
    const store = new InMemorySandboxPlacementStore();
    const a = fakeNode("node-a"), b = fakeNode("node-b");
    const manager = new SandboxManager([a, b], store, { maxPerCompany: 10 });
    const first = await manager.createSandbox(scope("p1"));
    const second = await manager.createSandbox(scope("p2"));
    const gone = first.id.startsWith("node-a") ? a : b, down = gone === a ? b : a;
    (gone.provider.getStatus as ReturnType<typeof vi.fn>).mockRejectedValue(new SandboxProviderError("sandbox_not_found", "gone", 404));
    (down.provider.getStatus as ReturnType<typeof vi.fn>).mockRejectedValue(new SandboxProviderError("runner_unavailable", "down", 503, "getStatus", "t", true));
    const result = await manager.reconcile();
    expect(result).toEqual({ checked: 2, removed: [first.id] });
    expect(await store.get(first.id)).toBeNull();
    expect(await store.get(second.id)).not.toBeNull();
    expect((gone.provider.getStatus as ReturnType<typeof vi.fn>).mock.calls[0]?.[0]).toEqual(scope("p1"));
  });

  it("reads draining from the node list", () => {
    expect(parseSandboxNodes('[{"id":"a","url":"https://a","driver":"kata","draining":true}]')[0]).toMatchObject({ draining: true });
  });
});
