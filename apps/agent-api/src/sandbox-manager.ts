import type { Pool } from "pg";
import {
  RemoteSandboxProvider,
  SandboxProviderError,
  type PreviewProxyRequest,
  type ProjectRuntimeMode,
  type SandboxBrowserQaOptions,
  type SandboxCommandOptions,
  type SandboxCreateOptions,
  type SandboxFile,
  type SandboxProvider,
  type SandboxScope,
  type SandboxUploadOptions,
} from "./sandbox-provider";
import { InMemorySandboxPlacementStore, PostgresSandboxPlacementStore, type SandboxPlacementStore } from "./sandbox-placement-store";

/**
 * Sandbox audit 2026-11-24, stage 2: the Sandbox Manager.
 *
 * It is itself a `SandboxProvider`, so `ProjectSandboxService` does not change. Behind it are runner nodes, each one a
 * `RemoteSandboxProvider` (the existing signed client) in front of one driver. The manager picks the node for a new
 * sandbox, remembers the placement in Postgres, routes every later call to that node, and enforces the per-Company
 * limit of parallel sandboxes across all nodes and restarts.
 *
 * Without `NPATI_SANDBOX_NODES` nothing here is used: a deployment keeps its single runner exactly as before.
 */
export type SandboxDriver = "shared" | "docker" | "kata" | "firecracker";
export const SANDBOX_DRIVERS: readonly SandboxDriver[] = ["shared", "docker", "kata", "firecracker"];
/** Drivers whose boundary is a virtual machine: the only ones a hosted deployment places customer code on. */
export const MICROVM_DRIVERS: readonly SandboxDriver[] = ["kata", "firecracker"];

export interface SandboxNode {
  id: string;
  driver: SandboxDriver;
  /** Most sandboxes this node holds at once. */
  capacity: number;
  /** Stage 5: a draining node keeps its sandboxes but receives no new ones (before maintenance or removal). */
  draining?: boolean;
  provider: SandboxProvider;
}

export function driverRuntimeMode(driver: SandboxDriver): ProjectRuntimeMode {
  return driver === "shared" ? "shared" : "isolated";
}

/** Which drivers a deployment may place sandboxes on. */
export function allowedSandboxDrivers(deploymentType: string | undefined): readonly SandboxDriver[] {
  return deploymentType === "npati_hosted" ? MICROVM_DRIVERS : SANDBOX_DRIVERS;
}

export interface SandboxManagerOptions {
  deploymentType?: string;
  /** Parallel sandboxes one Company may hold across every node. */
  maxPerCompany: number;
  log?: (message: string) => void;
}

const isUnavailable = (error: unknown) => error instanceof SandboxProviderError && (error.code === "runner_unavailable" || error.retryable);

export class SandboxManager implements SandboxProvider {
  readonly executionMode: ProjectRuntimeMode;
  private readonly nodes = new Map<string, SandboxNode>();

  constructor(nodes: readonly SandboxNode[], private readonly store: SandboxPlacementStore, private readonly options: SandboxManagerOptions) {
    if (!nodes.length) throw new Error("Sandbox manager needs at least one runner node");
    const allowed = allowedSandboxDrivers(options.deploymentType);
    for (const node of nodes) {
      if (!/^[a-z0-9][a-z0-9-]{0,62}$/.test(node.id)) throw new Error(`Invalid sandbox node id: ${node.id}`);
      if (this.nodes.has(node.id)) throw new Error(`Duplicate sandbox node id: ${node.id}`);
      if (!allowed.includes(node.driver)) {
        throw new Error(`Sandbox node ${node.id} uses the ${node.driver} driver; ${options.deploymentType ?? "this"} deployment allows only ${allowed.join(", ")}`);
      }
      if (!Number.isSafeInteger(node.capacity) || node.capacity < 1) throw new Error(`Sandbox node ${node.id} needs a positive capacity`);
      this.nodes.set(node.id, node);
    }
    // Shared and isolated runtimes keep sandboxes differently after a run; one manager serves one of the two.
    const modes = new Set(nodes.map((node) => driverRuntimeMode(node.driver)));
    if (modes.size > 1) throw new Error("Sandbox nodes mix the shared runtime with isolated drivers");
    this.executionMode = [...modes][0]!;
    if (!Number.isSafeInteger(options.maxPerCompany) || options.maxPerCompany < 1) throw new Error("maxPerCompany must be positive");
  }

  /** The node a new sandbox goes to: the least loaded one, relative to its capacity, that still has room. */
  private async candidates(): Promise<SandboxNode[]> {
    const load = await this.store.loadByNode();
    return [...this.nodes.values()]
      .filter((node) => !node.draining && (load.get(node.id) ?? 0) < node.capacity)
      .sort((a, b) => (load.get(a.id) ?? 0) / a.capacity - (load.get(b.id) ?? 0) / b.capacity || a.id.localeCompare(b.id));
  }

  async createSandbox(scope: SandboxScope, options: SandboxCreateOptions = {}) {
    const candidates = await this.candidates();
    if (!candidates.length) throw new SandboxProviderError("runtime_capacity", "Every sandbox node is at capacity", 429, "createSandbox", "project.terminal.exec", true);
    let lastError: unknown;
    for (const node of candidates) {
      const reservation = await this.store.reserve(
        { nodeId: node.id, driver: node.driver, workspaceId: scope.workspaceId, userId: scope.userId, companyId: scope.companyId, projectId: scope.projectId },
        { maxPerCompany: this.options.maxPerCompany, nodeCapacity: node.capacity },
      );
      if ("refused" in reservation) {
        if (reservation.refused === "company_quota") {
          throw new SandboxProviderError("sandbox_quota_exceeded", `The Company already runs ${this.options.maxPerCompany} parallel sandboxes; stop one or wait for an idle one to stop.`, 429, "createSandbox");
        }
        continue; // This node filled up meanwhile; the next one may have room.
      }
      try {
        const status = await node.provider.createSandbox(scope, options);
        await this.store.bind(reservation.reservationId, status.id);
        return status;
      } catch (error) {
        await this.store.release(reservation.reservationId).catch(() => undefined);
        lastError = error;
        // A node that is down or overloaded does not stop the creation; any other refusal does.
        if (!isUnavailable(error)) throw error;
        this.options.log?.(`[sandbox-manager] node ${node.id} unavailable for a new sandbox; trying the next one`);
      }
    }
    throw lastError instanceof Error ? lastError : new SandboxProviderError("runtime_capacity", "No sandbox node could create the sandbox", 503, "createSandbox", "project.terminal.exec", true);
  }

  /** The node holding a sandbox. A sandbox the manager does not know, or one on a removed node, is "not found", so the caller creates a new one. */
  private async route(scope: SandboxScope, sandboxId: string): Promise<SandboxNode> {
    const placement = await this.store.get(sandboxId);
    if (!placement) throw new SandboxProviderError("sandbox_not_found", "Sandbox not found", 404);
    if (placement.workspaceId !== scope.workspaceId || placement.companyId !== scope.companyId || placement.projectId !== scope.projectId) {
      throw new SandboxProviderError("sandbox_scope_denied", "Sandbox belongs to another project", 403);
    }
    const node = this.nodes.get(placement.nodeId);
    if (!node) {
      await this.store.remove(sandboxId);
      throw new SandboxProviderError("sandbox_not_found", "Sandbox node was removed", 404);
    }
    return node;
  }

  /** Calls the node holding the sandbox. A node that lost the sandbox (404) loses its placement too. */
  private async onNode<T>(scope: SandboxScope, sandboxId: string, call: (provider: SandboxProvider) => Promise<T>): Promise<T> {
    const node = await this.route(scope, sandboxId);
    try {
      return await call(node.provider);
    } catch (error) {
      if (error instanceof SandboxProviderError && error.status === 404 && error.code === "sandbox_not_found") await this.store.remove(sandboxId);
      throw error;
    }
  }

  async destroySandbox(scope: SandboxScope, sandboxId: string) {
    try {
      await this.onNode(scope, sandboxId, (provider) => provider.destroySandbox(scope, sandboxId));
    } catch (error) {
      if (!(error instanceof SandboxProviderError && error.status === 404)) throw error;
    }
    await this.store.remove(sandboxId);
  }

  async pruneProjects(keepProjectIds: readonly string[], olderThanMs: number) {
    const removed = new Set<string>();
    for (const node of this.nodes.values()) {
      const result = await node.provider.pruneProjects?.(keepProjectIds, olderThanMs).catch((error) => {
        this.options.log?.(`[sandbox-manager] prune on ${node.id} failed: ${error instanceof Error ? error.message : String(error)}`);
        return { removed: [] as string[] };
      });
      for (const id of result?.removed ?? []) removed.add(id);
    }
    await this.store.pruneProjects(keepProjectIds, olderThanMs);
    return { removed: [...removed] };
  }

  /**
   * Stage 5: compares placements with the nodes. A sandbox a node no longer has (removed by hand, lost with its disk)
   * loses its placement, so it stops counting against its Company and its node. A node that does not answer is left
   * alone: unreachable is not the same as gone.
   */
  async reconcile(limit = 500): Promise<{ checked: number; removed: string[] }> {
    const removed: string[] = [];
    const placements = await this.store.list(limit);
    for (const placement of placements) {
      const node = this.nodes.get(placement.nodeId);
      if (!node) { await this.store.remove(placement.sandboxId); removed.push(placement.sandboxId); continue; }
      if (!placement.userId) continue;
      const scope = { workspaceId: placement.workspaceId, userId: placement.userId, companyId: placement.companyId, projectId: placement.projectId };
      try {
        await node.provider.getStatus(scope, placement.sandboxId);
      } catch (error) {
        if (error instanceof SandboxProviderError && error.status === 404) { await this.store.remove(placement.sandboxId); removed.push(placement.sandboxId); }
      }
    }
    return { checked: placements.length, removed };
  }

  /** Stage 5: capacity per node, for operators and autoscaling. */
  async capacityReport(): Promise<Array<{ id: string; driver: SandboxDriver; capacity: number; used: number; draining: boolean }>> {
    const load = await this.store.loadByNode();
    return [...this.nodes.values()].map((node) => ({ id: node.id, driver: node.driver, capacity: node.capacity, used: load.get(node.id) ?? 0, draining: Boolean(node.draining) }));
  }

  processCapabilities(scope: SandboxScope) {
    // Every node of one manager runs the same kind of runtime, so any of them answers for all.
    const node = [...this.nodes.values()][0]!;
    return node.provider.processCapabilities?.(scope) ?? Promise.resolve({ durableIdentity: false, terminalStatus: false });
  }
  startSandbox(scope: SandboxScope, id: string) { return this.onNode(scope, id, (p) => p.startSandbox(scope, id)); }
  stopSandbox(scope: SandboxScope, id: string) { return this.onNode(scope, id, (p) => p.stopSandbox(scope, id)); }
  getStatus(scope: SandboxScope, id: string) { return this.onNode(scope, id, (p) => p.getStatus(scope, id)); }
  executeCommand(scope: SandboxScope, id: string, command: string, options: SandboxCommandOptions) { return this.onNode(scope, id, (p) => p.executeCommand(scope, id, command, options)); }
  uploadFiles(scope: SandboxScope, id: string, files: SandboxFile[], options?: SandboxUploadOptions) { return this.onNode(scope, id, (p) => p.uploadFiles(scope, id, files, options)); }
  downloadFiles(scope: SandboxScope, id: string) { return this.onNode(scope, id, (p) => p.downloadFiles(scope, id)); }
  exposePort(scope: SandboxScope, id: string, port: number) { return this.onNode(scope, id, (p) => p.exposePort(scope, id, port)); }
  getLogs(scope: SandboxScope, id: string, processId?: string) { return this.onNode(scope, id, (p) => p.getLogs(scope, id, processId)); }
  startProcess(scope: SandboxScope, id: string, command: string, options: SandboxCommandOptions) { return this.onNode(scope, id, (p) => p.startProcess(scope, id, command, options)); }
  stopProcess(scope: SandboxScope, id: string, processId: string) { return this.onNode(scope, id, (p) => p.stopProcess(scope, id, processId)); }
  getProcessStatus(scope: SandboxScope, id: string, processId: string) { return this.onNode(scope, id, (p) => p.getProcessStatus(scope, id, processId)); }
  getProcessOutput(scope: SandboxScope, id: string, processId: string) {
    return this.onNode(scope, id, (p) => {
      if (!p.getProcessOutput) throw new SandboxProviderError("process_output_unavailable", "Bounded process output is unavailable", 503);
      return p.getProcessOutput(scope, id, processId);
    });
  }
  getLiveOutput(scope: SandboxScope, id: string) {
    return this.onNode(scope, id, (p) => p.getLiveOutput ? p.getLiveOutput(scope, id) : Promise.resolve({ running: false, output: "" }));
  }
  inspectBrowser(scope: SandboxScope, id: string, options: SandboxBrowserQaOptions) {
    return this.onNode(scope, id, (p) => {
      if (!p.inspectBrowser) throw new SandboxProviderError("browser_qa_unavailable", "Browser QA is unavailable on this node", 503);
      return p.inspectBrowser(scope, id, options);
    });
  }
  proxyPreview(scope: SandboxScope, id: string, options: PreviewProxyRequest) {
    return this.onNode(scope, id, (p) => {
      if (!p.proxyPreview) throw new SandboxProviderError("preview_unavailable", "Preview is unavailable on this node", 503);
      return p.proxyPreview(scope, id, options);
    });
  }
}

/** One entry of `NPATI_SANDBOX_NODES`. The secret is named, never written into the list. */
export interface SandboxNodeConfig { id: string; url: string; driver: SandboxDriver; capacity: number; secretEnv?: string; mode?: "local" | "remote"; draining?: boolean }

export function parseSandboxNodes(raw: string): SandboxNodeConfig[] {
  let value: unknown;
  try { value = JSON.parse(raw); } catch { throw new Error("NPATI_SANDBOX_NODES must be a JSON array"); }
  if (!Array.isArray(value) || !value.length) throw new Error("NPATI_SANDBOX_NODES must be a non-empty JSON array");
  return value.map((entry, index) => {
    const node = entry as Partial<SandboxNodeConfig>;
    if (typeof node.id !== "string" || typeof node.url !== "string" || !SANDBOX_DRIVERS.includes(node.driver as SandboxDriver)) {
      throw new Error(`NPATI_SANDBOX_NODES[${index}] needs id, url and a driver (${SANDBOX_DRIVERS.join(", ")})`);
    }
    if (node.secretEnv !== undefined && !/^[A-Z_][A-Z0-9_]{0,63}$/.test(node.secretEnv)) throw new Error(`NPATI_SANDBOX_NODES[${index}].secretEnv must name an environment variable`);
    return { id: node.id, url: node.url, driver: node.driver as SandboxDriver, capacity: Number(node.capacity ?? 20), secretEnv: node.secretEnv, mode: node.mode === "local" ? "local" : node.mode === "remote" ? "remote" : undefined, ...(node.draining === true ? { draining: true } : {}) };
  });
}

/**
 * The provider the API and the worker use. One runner (`NPATI_SANDBOX_RUNNER_URL`) is the existing client, unchanged.
 * A list of nodes (`NPATI_SANDBOX_NODES`) is a Sandbox Manager over them, with placements in Postgres when a pool is given.
 */
export function createConfiguredSandboxProvider(input: {
  env?: Record<string, string | undefined>;
  pool?: Pick<Pool, "connect" | "query">;
  deploymentType?: string;
  /** The runtime mode the single runner must report; the API passes it, the worker leaves it to the environment as before. */
  runtimeMode?: ProjectRuntimeMode;
  log?: (message: string) => void;
}): SandboxProvider | undefined {
  const env = input.env ?? process.env;
  const deploymentType = input.deploymentType ?? env.NPATI_DEPLOYMENT_TYPE;
  if (env.NPATI_SANDBOX_NODES) {
    const nodes = parseSandboxNodes(env.NPATI_SANDBOX_NODES).map((config): SandboxNode => {
      const secret = env[config.secretEnv ?? "NPATI_SANDBOX_RUNNER_SECRET"] ?? "";
      const provider = new RemoteSandboxProvider(config.url, secret, undefined, config.mode, driverRuntimeMode(config.driver), { driver: config.driver });
      return { id: config.id, driver: config.driver, capacity: config.capacity, provider, ...(config.draining ? { draining: true } : {}) };
    });
    const store = input.pool ? new PostgresSandboxPlacementStore(input.pool) : new InMemorySandboxPlacementStore();
    const maxPerCompany = Number(env.NPATI_SANDBOX_MAX_PER_COMPANY) || 5;
    return new SandboxManager(nodes, store, { deploymentType, maxPerCompany, log: input.log });
  }
  const url = env.NPATI_SANDBOX_RUNNER_URL, secret = env.NPATI_SANDBOX_RUNNER_SECRET;
  if (!url || !secret) return undefined;
  return new RemoteSandboxProvider(url, secret, undefined, undefined, input.runtimeMode);
}
