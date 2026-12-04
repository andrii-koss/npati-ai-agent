import { contentRunsPerCompany, type ContentLibraryRead } from "./content-library-read";
import type { ActivityCatalog } from "./activity-catalog";
import { countMemoryTypes, MEMORY_CATEGORIES, MEMORY_PAGE_SIZE, memoryPageCursor, type MemoryPageData, type MemoryPageQuery } from "./memory-page";
import { GOALS_PAGE_SIZE, goalPageCursor, type GoalCounts, type GoalPage, type GoalPageQuery } from "./goals-page";
import type { AuthContext, Business, CodeRunStateRecord, Company, CompanyAgentRun, Goal, MemoryItem, Project, UserSetting } from "./types";
import type { InMemoryGoalState } from "./in-memory-goal-store";

/** What the page reads of the in-memory store (in-memory-store.ts) work on. */
export interface PageReadSource {
  companies: Map<string, Company>;
  companyRuns: Map<string, CompanyAgentRun>;
  projects: Map<string, Project>;
  codeRunStates: Map<string, CodeRunStateRecord>;
  goals: Map<string, Goal>;
  memories: Map<string, MemoryItem>;
  /** One Business (access-checked) when an id is given, otherwise every Business of the account. */
  businesses(context: AuthContext, businessId?: string): Promise<Business[]>;
  agentDisplay: InMemoryGoalState["agentDisplay"];
}

export function readContentLibrary(source: PageReadSource, context: AuthContext, settings: UserSetting | null | undefined): ContentLibraryRead {
  const companies = [...source.companies.values()]
    .filter(company => company.workspaceId === context.workspaceId && company.userId === context.userId
      && (!context.companyId || company.id === context.companyId))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  const byCompany = new Map<string, CompanyAgentRun[]>();
  for (const run of source.companyRuns.values()) {
    if (run.workspaceId !== context.workspaceId || !run.task.startsWith("[NPATI_CONTENT:")) continue;
    const runs = byCompany.get(run.companyId);
    if (runs) runs.push(run);
    else byCompany.set(run.companyId, [run]);
  }
  const runs = companies.flatMap(company => (byCompany.get(company.id) ?? [])
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id))
    .slice(0, contentRunsPerCompany)
    .flatMap(run => run.status === "completed" && run.result ? [{
      id: run.id, companyId: company.id, companyName: company.name, task: run.task, result: run.result, createdAt: run.createdAt,
    }] : []));
  return { runs, overrides: settings?.value ?? null };
}

export function readActivityCatalog(source: PageReadSource, context: AuthContext, companyId?: string): ActivityCatalog {
  const companies = [...source.companies.values()]
    .filter(company => company.workspaceId === context.workspaceId && company.userId === context.userId
      && (!context.companyId || company.id === context.companyId))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))
    .map(({ id, name }) => ({ id, name }));
  const scopeIds = new Set(companies.filter(company => !companyId || company.id === companyId).map(company => company.id));
  const projects = [...source.projects.values()]
    .filter(project => project.workspaceId === context.workspaceId && project.createdBy === context.userId && scopeIds.has(project.companyId))
    .map(({ id, companyId }) => ({ id, companyId }));
  const agentRuns = [...source.companyRuns.values()]
    .filter(run => run.workspaceId === context.workspaceId && run.userId === context.userId && scopeIds.has(run.companyId))
    .map(({ id, companyId, projectId, task, requestedMode, executionMode, status, omnirouteComboName, totalDurationMs,
      totalTokens, totalCost, createdAt, completedAt }) => ({
      id, companyId, projectId, task, requestedMode, executionMode, status, omnirouteComboName, totalDurationMs,
      totalTokens, totalCost, createdAt, completedAt,
    }));
  const codeRuns = [...source.codeRunStates.values()].filter(run => {
    const project = source.projects.get(run.projectId);
    return run.workspaceId === context.workspaceId && scopeIds.has(run.companyId)
      && project?.workspaceId === context.workspaceId && project.companyId === run.companyId && project.createdBy === context.userId;
  });
  return { companies, projects, agentRuns, codeRuns };
}

export async function listGoalPage(source: PageReadSource, context: AuthContext, query: GoalPageQuery): Promise<GoalPage> {
  const limit = query.limit ?? GOALS_PAGE_SIZE;
  const businesses = await source.businesses(context, query.businessId);
  const ids = new Set(businesses.map(business => business.id));
  const scope = [...source.goals.values()].filter(goal => goal.workspaceId === context.workspaceId && ids.has(goal.businessId));
  const counts: GoalCounts | null = query.after ? null : {
    total: scope.length,
    active: scope.filter(goal => goal.status === "active").length,
    paused: scope.filter(goal => goal.status === "paused").length,
    completed: scope.filter(goal => goal.status === "completed").length,
    highPriority: scope.filter(goal => goal.priority === 1).length,
  };
  const search = query.search?.toLowerCase();
  const after = query.after;
  const rows = scope.filter(goal => (!query.status || goal.status === query.status)
    && (!query.priority || goal.priority === query.priority)
    && (!search || [goal.title, goal.description, goal.targetUnit].some(value => value?.toLowerCase().includes(search)))
    && (!after || goal.createdAt < after.createdAt || (goal.createdAt === after.createdAt && goal.id < after.id)))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
  const { agentDisplay } = source;
  const goals = rows.slice(0, limit).map(goal => goal.assignedAgentId && !query.limit
    ? { ...goal, assignedAgent: agentDisplay?.(goal.assignedAgentId) ?? null }
    : goal);
  return { goals, counts, ...(!after && { matchingTotal: rows.length }), nextCursor: rows.length > limit ? goalPageCursor(goals.at(-1)!) : null };
}

export async function listMemoryPage(source: PageReadSource, context: AuthContext, query: MemoryPageQuery): Promise<MemoryPageData> {
  const limit = query.limit ?? MEMORY_PAGE_SIZE;
  const businesses = await source.businesses(context, query.businessId);
  const ids = new Set(businesses.map(business => business.id));
  const scope = [...source.memories.values()].filter(item => item.workspaceId === context.workspaceId && ids.has(item.businessId));
  const { after } = query;
  const byType = new Map<string, number>();
  if (!after) for (const item of scope) byType.set(item.type, (byType.get(item.type) ?? 0) + 1);
  const category: readonly string[] | undefined = query.category && MEMORY_CATEGORIES[query.category];
  const search = query.search?.toLowerCase();
  const rows = scope.filter(item => (!category || category.includes(item.type))
    && (!search || query.searchTypes?.includes(item.type)
      || [item.title, item.content, item.source].some(value => value?.toLowerCase().includes(search)))
    && (!after || item.updatedAt < after.updatedAt || (item.updatedAt === after.updatedAt && item.id < after.id)))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || b.id.localeCompare(a.id));
  const items = rows.slice(0, limit);
  return { items, counts: after ? null : countMemoryTypes(byType), ...(!after && { matchingTotal: rows.length }),
    nextCursor: rows.length > limit ? memoryPageCursor(items.at(-1)!) : null };
}
