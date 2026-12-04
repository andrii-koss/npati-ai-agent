import type { Pool } from "pg";
import type { AuthContext } from "./types";

const resourceCounts = {
  companies: "SELECT count(*) AS used FROM companies WHERE user_id=$1",
  agents: "SELECT count(*) AS used FROM company_agents WHERE company_id=$1",
  projects: "SELECT count(*) AS used FROM projects WHERE created_by=$1",
  databases: "SELECT count(*) AS used FROM data_backends WHERE created_by=$1",
} as const;

export type PlanResource = keyof typeof resourceCounts;
export type ReadPlanResourceLimit = (context: AuthContext, resource: PlanResource) => Promise<number | null>;
type Query = Pick<Pool, "query">;

export class PlanResourceLimitError extends Error {
  readonly code = "PLAN_RESOURCE_LIMIT";
  readonly status = 403;

  constructor(readonly resource: PlanResource, readonly limit: number, readonly used: number) {
    super(`Your plan allows up to ${limit} ${resource}${resource === "agents" ? " per company" : ""}. Visit /settings/billing to upgrade your plan.`);
  }
}

export async function lockPlanResource(client: Query, context: AuthContext, resource: PlanResource, companyId?: string) {
  const owner = resource === "agents" ? companyId : context.userId;
  await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [`plan-resource:${resource}:${owner}`]);
  return owner;
}

export async function assertPlanResourceLimit(client: Query, context: AuthContext, resource: PlanResource, limit: number | null, companyId?: string) {
  if (limit === null) return;
  await lockPlanResource(client, context, resource, companyId);
  await checkPlanResourceCount(client, context, resource, limit, companyId);
}

export async function checkPlanResourceCount(client: Query, context: AuthContext, resource: PlanResource, limit: number | null, companyId?: string) {
  if (limit === null) return;
  const owner = resource === "agents" ? companyId : context.userId;
  const result = await client.query<{ used: string }>(resourceCounts[resource], [owner]);
  const used = Number(result.rows[0]?.used ?? 0);
  if (used >= limit) throw new PlanResourceLimitError(resource, limit, used);
}

export async function withPlanResourceCreation<T>(pool: Pool, context: AuthContext, resource: PlanResource, limit: number | null,
  options: { companyId?: string; existing: (client: Query) => Promise<boolean>; create: (client: Query) => Promise<T> }) {
  if (limit === null) return options.create(pool);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await lockPlanResource(client, context, resource, options.companyId);
    if (!await options.existing(client)) await checkPlanResourceCount(client, context, resource, limit, options.companyId);
    const result = await options.create(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
