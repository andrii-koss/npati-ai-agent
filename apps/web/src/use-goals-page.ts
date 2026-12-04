import { fetchGoalsPage, goalsPageKey, openGoalsPage, type GoalsFilters } from "./goals-page-read";
import { useSettingsRecordsPage } from "./use-settings-records-page";

export function useGoalsPage(filters: GoalsFilters, onError: (message: string) => void) {
  const { businessId, companyId, status, priority, search } = filters;
  return useSettingsRecordsPage(filters, {
    scope: goalsPageKey(businessId, companyId),
    unfiltered: !status && !priority && !search,
    open: () => openGoalsPage(businessId, "page", companyId),
    fetch: fetchGoalsPage,
    append: (current, next) => ({ ...current, goals: [...current.goals, ...next.goals], nextCursor: next.nextCursor }),
    changedEvent: "npati:goals-changed",
    onError,
  });
}
