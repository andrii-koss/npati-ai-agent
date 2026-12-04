import type { MemoryCounts, MemoryPageQuery } from "@npati/workspace";
import type { WorkspaceOverview } from "./business-workspace-shared";
import type { MemoryItem } from "./memory-types";
import { readBulkRecords } from "./bulk-records-api";
import { createSettingsRecordsOpener } from "./settings-records-page-read";
import { requestSettingsRead } from "./settings-page-cache";
import { api } from "./workspace-api";

type MemoryPageData = {
  matchingTotal?: number;
  items: MemoryItem[];
  counts: MemoryCounts | null;
  nextCursor: string | null;
  overview?: WorkspaceOverview;
};

export type MemoryFilters = Omit<MemoryPageQuery, "after"> & { companyId?: string };

export const memoryPageKey = (businessId?: string, companyId?: string) => `memory:page:${companyId ? `company:${companyId}` : businessId ?? "all"}`;

function pageParams(filters: MemoryFilters) {
  const params = new URLSearchParams();
  if (filters.companyId) params.set("companyId", filters.companyId);
  if (filters.businessId) params.set("businessId", filters.businessId);
  if (filters.category) params.set("category", filters.category);
  if (filters.search) params.set("search", filters.search);
  if (filters.searchTypes?.length) params.set("searchTypes", filters.searchTypes.join(","));
  return params;
}

export function fetchMemoryPage(filters: MemoryFilters, cursor?: string, includeWorkspace = false) {
  const params = pageParams(filters);
  if (cursor) params.set("cursor", cursor);
  if (includeWorkspace) params.set("workspace", "1");
  return api<MemoryPageData>(params.size ? `/memory/page?${params}` : "/memory/page");
}

export const readMemorySelection = (filters: MemoryFilters) => readBulkRecords("memory", pageParams(filters));

const openBusinessMemoryPage = createSettingsRecordsOpener(memoryPageKey, businessId => fetchMemoryPage({ businessId }, undefined, true));

export function openMemoryPage(businessId?: string, consumer?: "page" | "workspace", companyId?: string) {
  if (!companyId) return openBusinessMemoryPage(businessId, consumer);
  return requestSettingsRead(memoryPageKey(undefined, companyId), () => fetchMemoryPage({ companyId }));
}
