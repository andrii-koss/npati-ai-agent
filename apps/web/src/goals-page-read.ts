import type { GoalCounts, GoalPageQuery } from "@npati/workspace";
import type { WorkspaceOverview } from "./business-workspace-shared";
import { api, type Goal } from "./goals-types";
import { readBulkRecords } from "./bulk-records-api";
import { createSettingsRecordsOpener } from "./settings-records-page-read";
import { requestSettingsRead } from "./settings-page-cache";

export type GoalsPageData = {
  matchingTotal?: number;
  goals: Goal[];
  counts: GoalCounts | null;
  nextCursor: string | null;
  overview?: WorkspaceOverview;
};

export type GoalsFilters = Omit<GoalPageQuery, "after"> & { companyId?: string };

export const goalsPageKey = (businessId?: string, companyId?: string) => `goals:page:${companyId ? `company:${companyId}` : businessId ?? "all"}`;

function pageParams(filters: GoalsFilters) {
  const params = new URLSearchParams();
  if (filters.companyId) params.set("companyId", filters.companyId);
  if (filters.businessId) params.set("businessId", filters.businessId);
  if (filters.status) params.set("status", filters.status);
  if (filters.priority) params.set("priority", String(filters.priority));
  if (filters.search) params.set("search", filters.search);
  return params;
}

export function fetchGoalsPage(filters: GoalsFilters, cursor?: string, includeWorkspace = false) {
  const params = pageParams(filters);
  if (cursor) params.set("cursor", cursor);
  if (includeWorkspace) params.set("workspace", "1");
  return api<GoalsPageData>(params.size ? `/goals/page?${params}` : "/goals/page");
}

export const readGoalsSelection = (filters: GoalsFilters) => readBulkRecords("goals", pageParams(filters));

const openBusinessGoalsPage = createSettingsRecordsOpener(goalsPageKey, businessId => fetchGoalsPage({ businessId }, undefined, true));

export function openGoalsPage(businessId?: string, consumer?: "page" | "workspace", companyId?: string) {
  if (!companyId) return openBusinessGoalsPage(businessId, consumer);
  return requestSettingsRead(goalsPageKey(undefined, companyId), () => fetchGoalsPage({ companyId }));
}
