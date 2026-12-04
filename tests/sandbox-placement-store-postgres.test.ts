import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runMigration101 } from "../packages/workspace/src/migration-101";
import { PostgresSandboxPlacementStore } from "../apps/agent-api/src/sandbox-placement-store";

/**
 * Sandbox audit 2026-11-24, stage 2: the placement store on a real PostgreSQL. Point
 * NPATI_SANDBOX_PLACEMENT_TEST_DATABASE_URL at an empty, disposable database to run it.
 */
const databaseUrl = process.env.NPATI_SANDBOX_PLACEMENT_TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("sandbox placements in PostgreSQL", () => {
  let pool: Pool;
  beforeAll(async () => {
    pool = new Pool({ connectionString: databaseUrl });
    const client = await pool.connect();
    try { await runMigration101(client); await client.query("DELETE FROM sandbox_placements"); } finally { client.release(); }
  });
  afterAll(async () => { await pool.query("DELETE FROM sandbox_placements").catch(() => undefined); await pool.end(); });

  const input = (projectId: string, nodeId = "node-a", companyId = "company-a") => ({ nodeId, driver: "kata", workspaceId: "ws", companyId, projectId });

  it("reserves, binds, routes and removes a placement", async () => {
    const store = new PostgresSandboxPlacementStore(pool);
    const reserved = await store.reserve(input("p1"), { maxPerCompany: 5, nodeCapacity: 5 });
    if (!("reservationId" in reserved)) throw new Error("refused");
    await store.bind(reserved.reservationId, "sb-1");
    expect(await store.get("sb-1")).toMatchObject({ sandboxId: "sb-1", nodeId: "node-a", companyId: "company-a", projectId: "p1" });
    expect((await store.loadByNode()).get("node-a")).toBe(1);
    await store.remove("sb-1");
    expect(await store.get("sb-1")).toBeNull();
  });

  it("holds the Company limit and the node capacity under concurrent reservations", async () => {
    const store = new PostgresSandboxPlacementStore(pool);
    const results = await Promise.all(Array.from({ length: 8 }, (_, index) => store.reserve(input(`c-${index}`, "node-b", "company-race"), { maxPerCompany: 3, nodeCapacity: 100 })));
    expect(results.filter((result) => "reservationId" in result)).toHaveLength(3);
    expect(results.filter((result) => "refused" in result && result.refused === "company_quota")).toHaveLength(5);
    const node = await Promise.all(Array.from({ length: 6 }, (_, index) => store.reserve(input(`n-${index}`, "node-c", `company-${index}`), { maxPerCompany: 10, nodeCapacity: 2 })));
    expect(node.filter((result) => "reservationId" in result)).toHaveLength(2);
  });

  it("releases an unbound reservation and prunes placements of deleted projects", async () => {
    const store = new PostgresSandboxPlacementStore(pool);
    const reserved = await store.reserve(input("p-release", "node-d"), { maxPerCompany: 50, nodeCapacity: 50 });
    if (!("reservationId" in reserved)) throw new Error("refused");
    await store.release(reserved.reservationId);
    expect((await store.loadByNode()).get("node-d")).toBeUndefined();
    const kept = await store.reserve(input("p-keep", "node-e"), { maxPerCompany: 50, nodeCapacity: 50 });
    const gone = await store.reserve(input("p-gone", "node-e"), { maxPerCompany: 50, nodeCapacity: 50 });
    if (!("reservationId" in kept) || !("reservationId" in gone)) throw new Error("refused");
    await store.bind(kept.reservationId, "sb-keep");
    await store.bind(gone.reservationId, "sb-gone");
    expect(await store.pruneProjects(["p-keep"], 0)).toBeGreaterThanOrEqual(1);
    expect(await store.get("sb-gone")).toBeNull();
    expect(await store.get("sb-keep")).not.toBeNull();
  });
});
