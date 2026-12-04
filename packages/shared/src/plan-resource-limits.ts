export const PLAN_RESOURCE_FIELDS = {
  companies: "max_companies",
  agents: "max_agents_per_company",
  projects: "max_projects",
  databases: "max_databases",
} as const;

export type PlanResource = keyof typeof PLAN_RESOURCE_FIELDS;
export type PlanResourceLimits = Partial<Record<(typeof PLAN_RESOURCE_FIELDS)[PlanResource], number | null>>;

export function planResourceLimit(limits: PlanResourceLimits, resource: PlanResource): number | null {
  const value = limits[PLAN_RESOURCE_FIELDS[resource]];
  if (value === null) return null;
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : 0;
}
