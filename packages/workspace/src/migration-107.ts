import type { PoolClient } from "pg";

export async function runMigration107(client: PoolClient) {
  await client.query(`
    CREATE INDEX IF NOT EXISTS companies_plan_owner_idx ON companies(user_id);
    CREATE INDEX IF NOT EXISTS company_agents_plan_company_idx ON company_agents(company_id);
    CREATE INDEX IF NOT EXISTS projects_plan_owner_idx ON projects(created_by);
    CREATE INDEX IF NOT EXISTS data_backends_plan_owner_idx ON data_backends(created_by);
  `);
}
