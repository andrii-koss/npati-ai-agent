import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./business-workspace-shared";
import { queryKeys } from "./query/keys";
import { useQueryUser } from "./query/user-context";
import { useTranslation } from "./i18n";
import { approvalCopy, approvalToolLabel } from "./approval-i18n";
import { dataAutoAllowPath, saveDataAutoAllow, type DataAutoAllowView } from "./company/CompanyDataAutoAllow";

type PendingApproval = { id: string; toolName: string; actionSummary?: string; runId?: string | null; inputPayload?: { projectId?: string; targets?: { path?: string }[]; args?: { policies?: { collection?: string; rule?: string; actions?: string[] }[]; targetProjectId?: string; useTargetDatabase?: boolean; email?: string; roles?: string[]; collection?: string; values?: Record<string, unknown>; filters?: { field?: string; operator?: string; value?: unknown }[]; operation?: { kind?: string; collection?: string; field?: string | { name?: string }; next?: string; min?: number; max?: number; values?: unknown[] } } } };


type SchemaOperation = { kind?: string; collection?: string; field?: string | { name?: string }; next?: string; min?: number; max?: number; values?: unknown[] };

/** "Add a value rule: products.price 1-10000", so the person sees the change itself, not a tool name. */
function describeSchemaChange(operation: SchemaOperation, labels: Record<string, string>): string {
  const field = typeof operation.field === "string" ? operation.field : operation.field?.name;
  const target = [operation.collection, field].filter(Boolean).join(".");
  const range = operation.min !== undefined || operation.max !== undefined ? ` ${operation.min ?? "…"}–${operation.max ?? "…"}` : "";
  const values = operation.values?.length ? ` (${operation.values.join(", ")})` : "";
  const next = operation.next ? ` → ${operation.next}` : "";
  return `${labels[operation.kind ?? ""] ?? operation.kind}: ${target}${range}${values}${next}.`;
}

/**
 * A run can stop to wait for a person inside a tool call, long before it has a reply to carry a confirmation card. This
 * shows that request while the agent waits; the decision goes through the same audited route the run is polling.
 */
export function ChatRunApprovals({ companyId, runId, projectIds = [], language: chatLanguage }: { companyId: string; runId: string | null; projectIds?: string[]; language?: string | null }) {
  // The card speaks the language the person writes in; the interface language is the fallback.
  const { language } = useTranslation();
  const t = approvalCopy(chatLanguage || language);
  const [deciding, setDeciding] = useState<string | null>(null);
  const [error, setError] = useState("");
  const user = useQueryUser();
  const queryClient = useQueryClient();
  // The company’s pending approvals, read every 2 s while the tab is shown (TanStack Query, docs/TANSTACK_QUERY.md).
  const approvalsKey = queryKeys.companyPendingApprovals(user, companyId);
  const approvals = useQuery({
    queryKey: approvalsKey,
    queryFn: ({ signal }) => api<{ approvals: PendingApproval[] }>(`/companies/${encodeURIComponent(companyId)}/approvals?status=pending`, { signal }).then(value => value.approvals ?? []),
    staleTime: 0,
    refetchInterval: 2000,
  });
  const projectKey = projectIds.join(",");
  const pending = useMemo(() => (approvals.data ?? []).filter(item => (runId && item.runId === runId) || (item.runId && item.inputPayload?.projectId && projectIds.includes(item.inputPayload.projectId))), [approvals.data, runId, projectKey]);
  // A decided card leaves at once; the next 2 s read confirms it, as before.
  const removePending = (id: string) => queryClient.setQueryData<PendingApproval[]>(approvalsKey, list => list?.filter(item => item.id !== id));
  // Connecting a database names the two projects, so the person sees which one changes before allowing it.
  const projects = useQuery({
    queryKey: queryKeys.companyProjects(user, companyId),
    queryFn: ({ signal }) => api<{ projects: { id: string; name: string }[] }>(`/companies/${encodeURIComponent(companyId)}/projects`, { signal }),
    enabled: pending.some(item => item.toolName === "code.data.backend.attach"),
    staleTime: 60_000,
  });
  const names = useMemo<Record<string, string>>(() => Object.fromEntries((projects.data?.projects ?? []).map(project => [project.id, project.name])), [projects.data]);

  async function decide(id: string, decision: "approved" | "rejected") {
    setDeciding(id); setError("");
    try {
      await api(`/companies/${encodeURIComponent(companyId)}/approvals/${encodeURIComponent(id)}/decide`, { method: "POST", body: JSON.stringify({ decision }) });
      removePending(id);
    } catch (failure) { setError(failure instanceof Error ? failure.message : String(failure)); }
    setDeciding(null);
  }

  // A company owner or admin can stop these questions; the server then allows the actions itself (and audits each one), so
  // no card is created for them at all. A git write still asks, so its card does not offer this.
  const coverable = (toolName: string) => !toolName.startsWith("code.git.");
  const hasCoverableCard = pending.some(item => coverable(item.toolName));
  const settingKey = queryKeys.companyDataAutoAllow(user, companyId);
  const setting = useQuery({
    queryKey: settingKey,
    queryFn: ({ signal }) => api<DataAutoAllowView>(dataAutoAllowPath(companyId), { signal }),
    enabled: hasCoverableCard,
  }).data ?? null;

  async function allowAlways(id: string) {
    if (!setting) return;
    setDeciding(id); setError("");
    try {
      queryClient.setQueryData(settingKey, await saveDataAutoAllow(companyId, true, setting.revision));
      await api(`/companies/${encodeURIComponent(companyId)}/approvals/${encodeURIComponent(id)}/decide`, { method: "POST", body: JSON.stringify({ decision: "approved" }) });
      removePending(id);
    } catch (failure) { setError(failure instanceof Error ? failure.message : String(failure)); }
    setDeciding(null);
  }
  const shown = pending;

  return <>{shown.map(item => {
    const policies = item.inputPayload?.args?.policies;
    const current = item.inputPayload?.projectId, target = item.inputPayload?.args?.targetProjectId;
    const attach = item.toolName === "code.data.backend.attach" && current && target
      ? (item.inputPayload?.args?.useTargetDatabase ? t.attach(names[target] ?? target, names[current] ?? current) : t.attach(names[current] ?? current, names[target] ?? target))
      : item.toolName === "code.data.schema.modify" && item.inputPayload?.args?.operation?.kind
        ? describeSchemaChange(item.inputPayload.args.operation, t.schema as Record<string, string>)
      : item.toolName === "code.data.rows.delete" && item.inputPayload?.args?.collection
        ? t.rowsDelete(item.inputPayload.args.collection, (item.inputPayload.args.filters ?? []).map(filter => `${filter.field} ${filter.operator} ${JSON.stringify(filter.value)}`).join(", "))
      : item.toolName === "code.fs.delete" && item.inputPayload?.targets?.length
        ? t.filesDelete(item.inputPayload.targets.map(target => target.path).filter(Boolean).join(", "))
      : item.toolName === "code.data.rows.update" && item.inputPayload?.args?.collection
        ? t.rowsUpdate(item.inputPayload.args.collection, Object.entries(item.inputPayload.args.values ?? {}).map(([field, value]) => `${field} = ${JSON.stringify(value)}`).join(", "),
          (item.inputPayload.args.filters ?? []).map(filter => `${filter.field} ${filter.operator} ${JSON.stringify(filter.value)}`).join(", "))
      : item.toolName === "code.data.users.roles.set" && item.inputPayload?.args?.email
        ? t.roles(item.inputPayload.args.email, (item.inputPayload.args.roles ?? []).join(", "))
      // The terminal command itself, as the server stored it with secrets masked (V6 step 17: only "run a command").
      : item.toolName === "code.shell.exec" && typeof (item.inputPayload as { command?: unknown } | undefined)?.command === "string"
        ? `${approvalToolLabel(item.toolName, t)}: ${(item.inputPayload as { command: string }).command}`
        : "";
    return (
      <article className="assistant" key={item.id}>
        <div className="chat-approval-card" role="group" aria-label={t.permissionTitle} data-testid="run-approval">
          <div className="chat-approval-card-title">{t.permissionTitle}</div>
          <div className="chat-approval-card-action">{policies?.length ? t.policies : t.wantsToRun}</div>
          {policies?.length
            ? <ul className="chat-run-approval-list">{policies.map((policy, index) => <li key={index}><code>{policy.collection}</code> {policy.actions?.join(", ")} — {(t.rule as Record<string, string>)[policy.rule ?? ""] ?? policy.rule}</li>)}</ul>
            : <div className="chat-approval-card-action">{attach || approvalToolLabel(item.toolName, t)}</div>}
          <div className="chat-approval-card-actions">
            <button type="button" disabled={deciding !== null} onClick={() => void decide(item.id, "approved")}>{deciding === item.id ? t.saving : t.allow}</button>
            <button type="button" className="secondary" disabled={deciding !== null} onClick={() => void decide(item.id, "rejected")}>{t.reject}</button>
            {coverable(item.toolName) && setting?.canChange && !setting.autoAllow
              ? <button type="button" className="secondary" title={t.alwaysHint} disabled={deciding !== null} onClick={() => void allowAlways(item.id)} data-testid="run-approval-always">{t.always}</button>
              : null}
          </div>
          {error ? <div className="chat-approval-card-error" role="alert">{error}</div> : null}
        </div>
      </article>
    );
  })}</>;
}
