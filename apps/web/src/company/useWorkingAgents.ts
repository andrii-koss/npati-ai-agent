import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import { queryKeys } from "../query/keys";
import { useQueryUser } from "../query/user-context";
import { api } from "./cache";
import type { RunDetails, RunSummary } from "./types";

const ACTIVE = ["queued", "planning", "running", "cancelling"];

/** The agents of the company's active runs: each run's main agent, and while it runs its selected and delegated agents. */
async function readWorkingAgents(companyId: string, signal: AbortSignal): Promise<string[]> {
  try {
    const value = await api<{ runs: RunSummary[] }>(`/companies/${companyId}/runs?limit=20`, { signal });
    const activeRuns = (value.runs ?? []).filter((run) => ACTIVE.includes(run.status));
    const details = await Promise.all(activeRuns.map((run) => api<RunDetails>(`/companies/${companyId}/runs/${run.id}`, { signal })));
    const ids = new Set<string>();
    for (const detail of details) {
      if (!ACTIVE.includes(detail.run.status)) continue;
      if (detail.run.mainAgentId) ids.add(detail.run.mainAgentId);
      if (detail.run.status === "running" || detail.run.status === "cancelling") {
        for (const agentId of detail.run.selectedAgentIds ?? []) ids.add(agentId);
        for (const step of detail.steps ?? []) {
          if (step.status === "selected" || step.status === "delegated") ids.add(step.agentId);
        }
      }
    }
    return [...ids];
  } catch (error) {
    if (signal.aborted) throw error;
    // A failed read shows no agent as working, as before; the next poll corrects it.
    return [];
  }
}

/**
 * Company page: which agents are working now, read every 3 s while the tab is shown (TanStack Query,
 * docs/TANSTACK_QUERY.md). `update` changes the shown set at once (a run the person just started), until the next read.
 */
export function useWorkingAgents(companyId: string | undefined) {
  const user = useQueryUser();
  const queryClient = useQueryClient();
  const key = queryKeys.companyWorkingAgents(user, companyId ?? "");
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => readWorkingAgents(companyId!, signal),
    enabled: Boolean(companyId),
    staleTime: 0,
    refetchInterval: 3000,
    retry: false,
  });
  const ids = useMemo(() => new Set(companyId ? query.data ?? [] : []), [companyId, query.data]);
  const update = useCallback((change: (ids: Set<string>) => Set<string>) => {
    if (!companyId) return;
    queryClient.setQueryData<string[]>(key, (current) => [...change(new Set(current ?? []))]);
  }, [companyId, queryClient, key.join("\u0000")]);
  return { ids, update };
}
