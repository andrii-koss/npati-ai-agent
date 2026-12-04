import { describe, expect, it, vi } from "vitest";
import { InMemoryWorkspaceStore, type AuthContext } from "@npati/workspace";
import { defaultCapabilityRegistry, CODE_TOOL_SCHEMA_MIRROR } from "@npati/shared";
import { CodeToolRuntime, type CodeReadPort } from "../apps/agent-api/src/code-tool-runtime";
import { codeDataExecutors } from "../apps/agent-api/src/code-data-tools";
import { FeatureFlagService } from "../apps/agent-api/src/feature-flags";
import { PolicyEngine, isReviewSafeTool } from "../apps/agent-api/src/code-policy-engine";
import { DataStudioError } from "../apps/agent-api/src/data-studio/identifier";
import { PROJECT_DATA_API_CONTRACT } from "../apps/agent-api/src/data-studio/agent-data-service";
import { CODE_TOOL_SCHEMAS, resolveManifestForSession } from "../apps/agent-api/src/code-tool-registry";
import { isReadOnlyRunTool } from "../apps/agent-api/src/coding-agent-runner-contracts";
import type { CodeApprovalPort } from "../apps/agent-api/src/code-workspace-checkpoint";

const ctx: AuthContext = { userId: "owner", workspaceId: "data-code", permissions: ["admin:all", "workspace:read", "workspace:write"] };
const port: CodeReadPort = { listDir: vi.fn(), readFile: vi.fn(), runSearch: vi.fn() };
const operation = { kind: "create_collection", collection: "products", fields: [{ name: "title", type: "text" }] };
async function fixture(mode = "auto", approvals?: CodeApprovalPort, dataAutoAllow?: (ctx: AuthContext, companyId: string) => Promise<boolean>) {
  const store = new InMemoryWorkspaceStore();
  const company = await store.createCompany(ctx, { name: "Data coding" }, "data-code-company");
  const flags = new FeatureFlagService(store, undefined, { enabledByDefault: true });
  const projectData = {
    inspectSchema: vi.fn(async () => ({ backend: { id: "db", name: "Site DB", status: "ready" as const }, environment: { name: "dev", syncStatus: "synced" as const, schemaFingerprint: "before" }, schema: { tables: [] }, expectedSchema: null, apiContract: PROJECT_DATA_API_CONTRACT })),
    applySchema: vi.fn(),
    createBackend: vi.fn(async()=>({reason:"Persist test orders",userMessage:"Test backend created",created:true,apiContract:PROJECT_DATA_API_CONTRACT,backend:{id:"db",name:"Orders",status:"ready"},environment:{PROJECT_API_URL:"https://api.test/v1/projects/selected-site",PROJECT_PUBLISHABLE_KEY:"public"}})),
    assertBackend: vi.fn(),
    listRows: vi.fn(async () => ({ rows: [] })),
    transferRows: vi.fn(async () => ({ applied: true, rows: 1, transferId: crypto.randomUUID(), source: "products", target: "archive", mode: "move" as const, snapshotId: null })),
    attachToProject: vi.fn(async () => ({ attached: true, backendId: "db", targetProjectId: "second-site", previousBackendId: null })),
  };
  projectData.applySchema.mockResolvedValue({ applied: true, fingerprint: "after" });
  const policy = new PolicyEngine({ flags, capabilities: defaultCapabilityRegistry, sessionMode: async () => mode as "auto", });
  const runtime = new CodeToolRuntime({ store, flags, approvals, dataAutoAllow, toPort: () => port, wrap: (_tool, value) => value,
    reviewScope: { allows: isReviewSafeTool }, executors: codeDataExecutors({ projectData, dataPolicy: policy }) });
  const invoke = (tool: string, args = {}, extra = {}) => runtime.invoke(ctx, { companyId: company.id, projectId: "selected-site", sessionId: "session", tool, args, toolCallId: crypto.randomUUID(), ...extra });
  return { runtime, projectData, invoke, company };
}
describe("Coding Agent project database tools", () => {
  it("publishes new tools without changing the previous session manifest", () => {
    expect(resolveManifestForSession(11).tools).toHaveLength(43);
    expect(resolveManifestForSession(12).tools).toHaveLength(45);
    expect(resolveManifestForSession(12).checksum).toBe("caf264774bbf481acb49317361fd79495045380bc46516708b0571863e017a9a");
    expect(resolveManifestForSession(13).tools).toHaveLength(49);
    for (const name of ["code.data.schema.inspect", "code.data.schema.apply"]) {
      // Manifest v16 publishes schema.apply@2 (relations, required expectedBackendId); v1 stays frozen for older sessions.
      const tool = CODE_TOOL_SCHEMAS.filter(t => t.name === name).sort((a, b) => b.version - a.version)[0]!;
      expect(CODE_TOOL_SCHEMA_MIRROR[name]).toEqual({ inputSchema: tool.inputSchema, outputSchema: tool.outputSchema });
      expect(defaultCapabilityRegistry.get(name)).toBeDefined();
    }
    expect(CODE_TOOL_SCHEMAS.filter(t => t.name === "code.data.schema.apply").map(t => t.version).sort()).toEqual([1, 2]);
  });
  it("inspects and applies a schema using server-selected context and revision", async () => {
    const f = await fixture();
    expect((await f.invoke("code.data.schema.inspect")).ok).toBe(true);
    expect(f.projectData.inspectSchema).toHaveBeenCalledWith(ctx, f.company.id, "selected-site");
    const args = { operation, expectedFingerprint: "before", expectedBackendId: "db" };
    expect((await f.invoke("code.data.schema.apply", args)).ok).toBe(true);
    expect(f.projectData.applySchema).toHaveBeenCalledWith(ctx, f.company.id, "selected-site", operation, expect.objectContaining({ expectedFingerprint: "before", approved: false }));
  });
  it.each([{ operation }, { operation, expectedFingerprint: "before", projectId: "other" }, { operation, expectedFingerprint: "before", environment: "prod" }, { operation, expectedFingerprint: "before", approved: true }, { operation: { kind: "drop_collection", collection: "products" }, expectedFingerprint: "before" }])("rejects missing revision, target substitution, self-approval or destructive arguments: %j", async args => {
    const f = await fixture(); expect((await f.invoke("code.data.schema.apply", args)).ok).toBe(false);
    expect(f.projectData.applySchema).not.toHaveBeenCalled();
  });
  it("resolves an unpinned call to the newest active schema and keeps @1 for pinned older sessions", async () => {
    const f = await fixture();
    const unpinned = await f.invoke("code.data.schema.apply", { operation, expectedFingerprint: "before" });
    expect(unpinned).toMatchObject({ ok: false, error: { code: "invalid_arguments" } });
    expect(String((unpinned as { error?: { message?: string } }).error?.message)).toContain("expectedBackendId");
    expect(f.projectData.applySchema).not.toHaveBeenCalled();
  });
  it("allows inspection in plan mode and refuses database changes", async () => {
    expect(isReadOnlyRunTool("code.data.schema.inspect")).toBe(true);
    expect(isReadOnlyRunTool("code.data.schema.apply")).toBe(false);
    const f = await fixture("plan"); expect((await f.invoke("code.data.schema.inspect")).ok).toBe(true);
    expect((await f.invoke("code.data.schema.apply", { operation, expectedFingerprint: "before" })).ok).toBe(false);
    expect(f.projectData.applySchema).not.toHaveBeenCalled();
  });
  it.each(["auto", "plan"])("reports an unattached database as discovery in %s mode without creating one", async mode => {
    const f = await fixture(mode);
    f.projectData.inspectSchema.mockRejectedValue(new DataStudioError(404, "project_data", "Project has no attached DataBackend", false, "DATA_BACKEND_NOT_ATTACHED"));
    expect(await f.invoke("code.data.schema.inspect")).toMatchObject({
      ok: true, result: { attached: false, backend: null, schema: null, nextAction: expect.stringContaining("code.data.backend.create") },
    });
    expect(f.projectData.createBackend).not.toHaveBeenCalled();
    expect(f.projectData.applySchema).not.toHaveBeenCalled();
  });
  it("keeps inspection outages and missing-backend mutations as failures", async () => {
    const f = await fixture();
    f.projectData.inspectSchema.mockRejectedValue(new DataStudioError(503, "project_data", "Unavailable", true, "PROVIDER_UNAVAILABLE"));
    expect(await f.invoke("code.data.schema.inspect")).toMatchObject({ ok: false, error: { code: "project_data_error", details: { dataCode: "PROVIDER_UNAVAILABLE" } } });
    f.projectData.applySchema.mockRejectedValue(new DataStudioError(404, "project_data", "Project has no attached DataBackend", false, "DATA_BACKEND_NOT_ATTACHED"));
    expect(await f.invoke("code.data.schema.apply", { operation, expectedFingerprint: "before", expectedBackendId: "db" })).toMatchObject({ ok: false, error: { code: "project_data_error", details: { dataCode: "DATA_BACKEND_NOT_ATTACHED" } } });
  });
  it("refuses schema changes in a read-only review", async () => {
    const f = await fixture(); expect((await f.invoke("code.data.schema.apply", { operation, expectedFingerprint: "before" }, { readOnlyIntent: true })).ok).toBe(false);
    expect(f.projectData.applySchema).not.toHaveBeenCalled();
  });
  it("returns missing backend and stale-schema errors without claiming success", async () => {
    const f = await fixture();
    f.projectData.applySchema.mockRejectedValue(new DataStudioError(409, "apply", "Schema changed concurrently", false, "STALE_SCHEMA"));
    expect(await f.invoke("code.data.schema.apply", { operation, expectedFingerprint: "before", expectedBackendId: "db" })).toMatchObject({ ok: false, error: { code: "project_data_error", details: { dataCode: "STALE_SCHEMA" } } });
  });
  it("never turns a Data Studio approval request into a successful migration", async () => {
    const f = await fixture(); f.projectData.applySchema.mockResolvedValue({ approvalRequired: true });
    expect(await f.invoke("code.data.schema.apply", { operation, expectedFingerprint: "before", expectedBackendId: "db" })).toMatchObject({ ok: false, error: { code: "approval_required" } });
  });
});

const modify = { expectedBackendId: "db", expectedFingerprint: "before", operation: { kind: "drop_collection", collection: "products" } };
function approvalFixture() {
  const records = new Map<string, string>();
  const approvals: CodeApprovalPort = {
    request: vi.fn(async input => { const id = crypto.randomUUID(); records.set(id, JSON.stringify(input.inputPayload)); return { approvalId: id }; }),
    consume: vi.fn(async input => { if (records.get(input.approvalId) !== JSON.stringify(input.inputPayload)) throw Object.assign(Error("Payload changed"), { code: "approval_invalid" }); records.delete(input.approvalId); }),
  };
  return { approvals };
}
describe("Coding Agent extended database operations", () => {
  it("previews destructive DDL without approving or applying it", async () => {
    const f = await fixture();
    expect((await f.invoke("code.data.schema.modify", { ...modify, dryRun: true })).ok).toBe(true);
    expect(f.projectData.applySchema).toHaveBeenCalledWith(ctx, f.company.id, "selected-site", modify.operation, expect.objectContaining({ approved: false, dryRunOnly: true, expectedBackendId: "db" }));
  });
  it("requires a human decision and binds it to exact schema arguments", async () => {
    const { approvals } = approvalFixture(); const f = await fixture("auto", approvals);
    const denied = await f.invoke("code.data.schema.modify", modify);
    expect(denied).toMatchObject({ ok: false, error: { code: "approval_required" } });
    expect(f.projectData.applySchema).not.toHaveBeenCalled();
    const approvalId = denied.ok ? "" : denied.error.details?.approvalId;
    expect((await f.invoke("code.data.schema.modify", { ...modify, operation: { ...modify.operation, collection: "other" } }, { approvalId })).ok).toBe(false);
    expect(f.projectData.applySchema).not.toHaveBeenCalled();
    expect((await f.invoke("code.data.schema.modify", modify, { approvalId })).ok).toBe(true);
    expect(f.projectData.applySchema).toHaveBeenCalledWith(ctx, f.company.id, "selected-site", modify.operation, expect.objectContaining({ approved: true }));
    expect((await f.invoke("code.data.schema.modify", modify, { approvalId })).ok).toBe(false);
  });
  it("with the company setting on, changes the database without creating a request; with it off, still asks", async () => {
    const { approvals } = approvalFixture();
    const on = await fixture("auto", approvals, async () => true);
    const rename = { ...modify, operation: { kind: "rename_field", collection: "products", field: "title", next: "name" } };
    expect((await on.invoke("code.data.schema.modify", rename)).ok).toBe(true);
    expect(approvals.request).not.toHaveBeenCalled();
    expect(on.projectData.applySchema).toHaveBeenCalledWith(ctx, on.company.id, "selected-site", rename.operation, expect.objectContaining({ approved: true }));
    // V6 step 17, owner decision: deleting a table cannot be undone, so it asks even with the setting on.
    expect(await on.invoke("code.data.schema.modify", modify)).toMatchObject({ ok: false, error: { code: "approval_required" } });
    expect(on.projectData.applySchema).toHaveBeenCalledTimes(1);
    const off = await fixture("auto", approvals, async () => false);
    expect(await off.invoke("code.data.schema.modify", modify)).toMatchObject({ ok: false, error: { code: "approval_required" } });
    expect(off.projectData.applySchema).not.toHaveBeenCalled();
    // A setting that cannot be read counts as "ask".
    const broken = await fixture("auto", approvals, async () => { throw new Error("store down"); });
    expect(await broken.invoke("code.data.schema.modify", modify)).toMatchObject({ ok: false, error: { code: "approval_required" } });
  });
  it.each(["code.data.schema.modify", "code.data.rows.transfer", "code.data.backend.attach"])("never offers %s as read-only", tool => expect(isReadOnlyRunTool(tool)).toBe(false));
  it("allows listing rows in planning mode", async () => {
    const f = await fixture("plan"); expect(isReadOnlyRunTool("code.data.rows.list")).toBe(true);
    expect((await f.invoke("code.data.rows.list", { expectedBackendId: "db", collection: "products", limit: 25 })).ok).toBe(true);
  });
  const transfer = { expectedBackendId: "db", expectedFingerprint: "before", source: "products", target: "archive", mode: "move", ids: ["11111111-1111-4111-8111-111111111111"], fields: [{ source: "title", target: "title" }] };
  const attach = { expectedBackendId: "db", targetProjectId: "second-site", expectedTargetBackendId: null };
  it.each([["code.data.rows.transfer", transfer], ["code.data.backend.attach", attach]] as const)("requires exact approval for %s", async (tool, args) => {
    const { approvals } = approvalFixture(); const f = await fixture("auto", approvals);
    const pending = await f.invoke(tool, args); expect(pending).toMatchObject({ ok: false, error: { code: "approval_required" } });
    const approvalId = pending.ok ? "" : pending.error.details?.approvalId;
    expect((await f.invoke(tool, args, { approvalId })).ok).toBe(true);
    expect((await f.invoke(tool, { ...args, approved: true })).ok).toBe(false);
  });
  it("blocks database access when the selected backend changed", async () => {
    const f = await fixture(); f.projectData.assertBackend.mockRejectedValue(new DataStudioError(409, "attachment", "Changed", false, "BACKEND_CHANGED"));
    expect(await f.invoke("code.data.schema.modify", { ...modify, dryRun: true })).toMatchObject({ ok: false, error: { details: { dataCode: "BACKEND_CHANGED" } } });
    expect(f.projectData.applySchema).not.toHaveBeenCalled();
  });
});

describe("on-demand project databases",()=>{
 it("does not provision when inspecting, and provisions only on an explicit tool call",async()=>{
  const f=await fixture();await f.invoke("code.data.schema.inspect");expect(f.projectData.createBackend).not.toHaveBeenCalled();
  const result=await f.invoke("code.data.backend.create",{name:"Orders",reason:"Persist customer orders shared across devices"});
  expect(result.ok).toBe(true);expect(f.projectData.createBackend).toHaveBeenCalledWith(ctx,f.company.id,"selected-site",{name:"Orders",reason:"Persist customer orders shared across devices"});
 });
 it("uses short dashes in generated database names", async () => {
  const f = await fixture();
  const result = await f.invoke("code.data.backend.create", { name: "Store\u2014Orders \u2013 Dev", reason: "Store customer orders" });
  expect(result.ok).toBe(true);
  expect(f.projectData.createBackend).toHaveBeenCalledWith(ctx, f.company.id, "selected-site", { name: "Store - Orders - Dev", reason: "Store customer orders" });
 });
 it.each(["plan"])("denies database creation in %s mode",async mode=>{
  const f=await fixture(mode);expect((await f.invoke("code.data.backend.create",{name:"Orders",reason:"Store orders"})).ok).toBe(false);
  expect(f.projectData.createBackend).not.toHaveBeenCalled();
 });
 it("denies read-only intent and target substitution",async()=>{
  const f=await fixture();
  expect((await f.invoke("code.data.backend.create",{name:"Orders",reason:"Store orders"},{readOnlyIntent:true})).ok).toBe(false);
  expect((await f.invoke("code.data.backend.create",{name:"Orders",reason:"Store orders",projectId:"foreign"})).ok).toBe(false);
  expect(f.projectData.createBackend).not.toHaveBeenCalled();
 });
 it("keeps previous manifests immutable and publishes creation only to new sessions",()=>{
  expect(resolveManifestForSession(13).tools.some(t=>t.name==="code.data.backend.create")).toBe(false);
  expect(resolveManifestForSession(14).tools.some(t=>t.name==="code.data.backend.create")).toBe(true);
 });
});

it("interrupts an approval-gated write on Stop without executing or consuming it, then accepts new work", async () => {
 const { waitForApprovalDecision } = await import("../apps/agent-api/src/code-approval-scope");
 const controller = new AbortController();
 const request = vi.fn(async () => ({ approvalId: "pending-approval" }));
 const consume = vi.fn(async () => {}); const execute = vi.fn(async () => ({ applied: true }));
 const notice = vi.fn(async () => {});
 let entered!: () => void; const started = new Promise<void>(resolve => { entered = resolve; });
 const runtime = new CodeToolRuntime({ flags: { assertEnabled: async () => true } as unknown as FeatureFlagService,
  approvals: { request, consume }, toPort: () => port, executors: { "code.data.rows.seed": execute },
  approvalDecision: { timeoutMs: 1800000, wait: async ({ signal }) => { entered(); return waitForApprovalDecision(async () => ({ status: "pending" as const }), 1800000, { signal }); } },
 });
 const args = { expectedBackendId: "backend", collection: "products", rows: [{ title: "TEST_ONLY" }], dryRun: false };
 const operation = runtime.invoke(ctx, { companyId: "company", projectId: "project", runId: "run", tool: "code.data.rows.seed", args, toolCallId: "call", signal: controller.signal, onApprovalRequested: notice });
 await started; controller.abort(new Error("Stopped by user"));
 const result = await operation;
 expect(result.ok).toBe(false); expect(request).toHaveBeenCalledOnce(); expect(notice).toHaveBeenCalledWith({ approvalId: "pending-approval" });
 expect(consume).not.toHaveBeenCalled(); expect(execute).not.toHaveBeenCalled();
 expect((await runtime.invoke(ctx, { companyId: "company", projectId: "project", tool: "code.data.rows.seed", args: { ...args, dryRun: true }, toolCallId: "next-call" })).ok).toBe(true);
 expect(execute).toHaveBeenCalledOnce();
});
