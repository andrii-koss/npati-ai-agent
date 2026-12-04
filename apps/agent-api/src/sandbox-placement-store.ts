import { randomUUID } from "node:crypto";
import type { Pool } from "pg";

/** Where one project sandbox runs (sandbox audit 2026-11-24, stage 2). */
export interface SandboxPlacement {
  sandboxId: string;
  nodeId: string;
  driver: string;
  workspaceId: string;
  /** The person the sandbox was created for: part of the scope a runner checks, so reconciliation can ask about it. */
  userId?: string;
  companyId: string;
  projectId: string;
  createdAt: string;
}

export interface SandboxReservationInput { nodeId: string; driver: string; workspaceId: string; userId?: string; companyId: string; projectId: string }
export interface SandboxReservationLimits { maxPerCompany: number; nodeCapacity: number }
export type SandboxReservationRefusal = "company_quota" | "node_capacity";

/**
 * The placements of every sandbox. A creation first reserves a row, checked against the Company limit and the node's
 * capacity in one step, then binds it to the sandbox id the node returned, or releases it when the node failed.
 */
export interface SandboxPlacementStore {
  reserve(input: SandboxReservationInput, limits: SandboxReservationLimits): Promise<{ reservationId: string } | { refused: SandboxReservationRefusal }>;
  bind(reservationId: string, sandboxId: string): Promise<void>;
  release(reservationId: string): Promise<void>;
  get(sandboxId: string): Promise<SandboxPlacement | null>;
  remove(sandboxId: string): Promise<void>;
  /** Placements (and live reservations) per node. */
  loadByNode(): Promise<Map<string, number>>;
  /** Removes the placements of projects that are gone and older than `olderThanMs`. */
  pruneProjects(keepProjectIds: readonly string[], olderThanMs: number): Promise<number>;
  /** Bound placements, oldest first, for reconciliation. */
  list(limit: number): Promise<SandboxPlacement[]>;
}

/** A reservation a creation never bound (a crashed API) stops counting after this. */
export const STALE_RESERVATION_MS = 10 * 60_000;
const PLACEMENT_COLUMNS = `sandbox_id AS "sandboxId", node_id AS "nodeId", driver, workspace_id AS "workspaceId", user_id AS "userId",
  company_id AS "companyId", project_id AS "projectId", created_at AS "createdAt"`;

export class PostgresSandboxPlacementStore implements SandboxPlacementStore {
  constructor(private readonly pool: Pick<Pool, "connect" | "query">) {}

  async reserve(input: SandboxReservationInput, limits: SandboxReservationLimits) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      // One Company's creations, and one node's, are counted and reserved one at a time.
      await client.query("SELECT pg_advisory_xact_lock(hashtext('sandbox-company:' || $1))", [input.companyId]);
      await client.query("SELECT pg_advisory_xact_lock(hashtext('sandbox-node:' || $1))", [input.nodeId]);
      await client.query("DELETE FROM sandbox_placements WHERE sandbox_id IS NULL AND created_at < now() - ($1 || ' milliseconds')::interval", [String(STALE_RESERVATION_MS)]);
      const company = await client.query<{ count: string }>("SELECT count(*) FROM sandbox_placements WHERE company_id = $1 AND project_id <> $2", [input.companyId, input.projectId]);
      if (Number(company.rows[0]?.count ?? 0) >= limits.maxPerCompany) { await client.query("ROLLBACK"); return { refused: "company_quota" as const }; }
      const node = await client.query<{ count: string }>("SELECT count(*) FROM sandbox_placements WHERE node_id = $1", [input.nodeId]);
      if (Number(node.rows[0]?.count ?? 0) >= limits.nodeCapacity) { await client.query("ROLLBACK"); return { refused: "node_capacity" as const }; }
      const reservationId = randomUUID();
      await client.query(
        "INSERT INTO sandbox_placements (id, node_id, driver, workspace_id, user_id, company_id, project_id) VALUES ($1, $2, $3, $4, $5, $6, $7)",
        [reservationId, input.nodeId, input.driver, input.workspaceId, input.userId ?? null, input.companyId, input.projectId],
      );
      await client.query("COMMIT");
      return { reservationId };
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  async bind(reservationId: string, sandboxId: string) {
    await this.pool.query("UPDATE sandbox_placements SET sandbox_id = $2 WHERE id = $1", [reservationId, sandboxId]);
  }

  async release(reservationId: string) {
    await this.pool.query("DELETE FROM sandbox_placements WHERE id = $1 AND sandbox_id IS NULL", [reservationId]);
  }

  async get(sandboxId: string): Promise<SandboxPlacement | null> {
    const result = await this.pool.query<SandboxPlacement>(
      `SELECT ${PLACEMENT_COLUMNS} FROM sandbox_placements WHERE sandbox_id = $1`,
      [sandboxId],
    );
    return result.rows[0] ?? null;
  }

  async list(limit: number) {
    const result = await this.pool.query<SandboxPlacement>(`SELECT ${PLACEMENT_COLUMNS} FROM sandbox_placements WHERE sandbox_id IS NOT NULL ORDER BY created_at LIMIT $1`, [limit]);
    return result.rows;
  }

  async remove(sandboxId: string) {
    await this.pool.query("DELETE FROM sandbox_placements WHERE sandbox_id = $1", [sandboxId]);
  }

  async loadByNode() {
    const result = await this.pool.query<{ node_id: string; count: string }>(
      "SELECT node_id, count(*) FROM sandbox_placements WHERE sandbox_id IS NOT NULL OR created_at >= now() - ($1 || ' milliseconds')::interval GROUP BY node_id",
      [String(STALE_RESERVATION_MS)],
    );
    return new Map(result.rows.map((row) => [row.node_id, Number(row.count)]));
  }

  async pruneProjects(keepProjectIds: readonly string[], olderThanMs: number) {
    const result = await this.pool.query(
      "DELETE FROM sandbox_placements WHERE NOT (project_id = ANY($1::text[])) AND created_at < now() - ($2 || ' milliseconds')::interval",
      [[...keepProjectIds], String(olderThanMs)],
    );
    return result.rowCount ?? 0;
  }
}

/** The same rules in one process: tests, and an installation without a database. */
export class InMemorySandboxPlacementStore implements SandboxPlacementStore {
  private readonly rows = new Map<string, SandboxPlacement & { reservationId: string; at: number }>();
  constructor(private readonly now: () => number = Date.now) {}

  private live() {
    for (const [id, row] of this.rows) if (!row.sandboxId && this.now() - row.at >= STALE_RESERVATION_MS) this.rows.delete(id);
    return [...this.rows.values()];
  }

  async reserve(input: SandboxReservationInput, limits: SandboxReservationLimits) {
    const rows = this.live();
    if (rows.filter((row) => row.companyId === input.companyId && row.projectId !== input.projectId).length >= limits.maxPerCompany) return { refused: "company_quota" as const };
    if (rows.filter((row) => row.nodeId === input.nodeId).length >= limits.nodeCapacity) return { refused: "node_capacity" as const };
    const reservationId = randomUUID();
    this.rows.set(reservationId, { ...input, reservationId, sandboxId: "", createdAt: new Date(this.now()).toISOString(), at: this.now() });
    return { reservationId };
  }
  async bind(reservationId: string, sandboxId: string) { const row = this.rows.get(reservationId); if (row) row.sandboxId = sandboxId; }
  async release(reservationId: string) { const row = this.rows.get(reservationId); if (row && !row.sandboxId) this.rows.delete(reservationId); }
  async get(sandboxId: string) {
    const row = this.live().find((item) => item.sandboxId === sandboxId);
    if (!row) return null;
    const { reservationId: _reservation, at: _at, ...placement } = row;
    return placement;
  }
  async remove(sandboxId: string) { for (const [id, row] of this.rows) if (row.sandboxId === sandboxId) this.rows.delete(id); }
  async list(limit: number) {
    return this.live().filter((row) => row.sandboxId).sort((a, b) => a.at - b.at).slice(0, limit).map(({ reservationId: _r, at: _a, ...placement }) => placement);
  }
  async loadByNode() {
    const load = new Map<string, number>();
    for (const row of this.live()) load.set(row.nodeId, (load.get(row.nodeId) ?? 0) + 1);
    return load;
  }
  async pruneProjects(keepProjectIds: readonly string[], olderThanMs: number) {
    const keep = new Set(keepProjectIds);
    let removed = 0;
    for (const [id, row] of this.rows) if (!keep.has(row.projectId) && this.now() - row.at >= olderThanMs) { this.rows.delete(id); removed++; }
    return removed;
  }
}
