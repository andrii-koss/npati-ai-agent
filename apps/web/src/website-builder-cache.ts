import { getStoredAuthToken } from "./AuthContext";
import { requestSettingsRead } from "./settings-page-cache";
import type { Company } from "@npati/workspace";

export interface WebsiteProject {
  id: string;
  companyId: string;
  name: string;
  description?: string;
  type: "website" | "web_app" | "landing_page" | "mobile_app" | "code_project";
  kind?: "website" | "web_app" | "game" | "mobile_app" | "api";
  status: string;
  framework?: string;
  repositoryBranch?: string;
  sandboxId?: string;
  previewUrl?: string;
  previewPort?: number;
  lastBuildStatus?: string;
  deploymentStatus?: string;
  deploymentUrl?: string;
  lastDeployedAt?: string;
  revision: number;
  hasThumbnail?: boolean;
  createdAt?: string;
  updatedAt: string;
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  const token = getStoredAuthToken();
  if (token) headers.set("Authorization", "Bearer " + token);
  if (init?.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const res = await fetch("/api" + path, { ...init, headers });
  if (res.status === 204) return undefined as T;
  const json = (await res.json().catch(() => null)) as (T & { error?: { message?: string }; message?: string }) | null;
  if (!res.ok) {
    throw new Error(json?.error?.message || json?.message || `Request failed with status ${res.status}`);
  }
  return json as T;
}

type ProjectCompany = Pick<Company, "id" | "name" | "businessId">;
let companiesMemoryCache: { token: string | null; time: number; items: ProjectCompany[] } | null = null;

/** Projects remain company-scoped; fetch every company page so the selector does not hide older projects. */
export async function listProjectCompanies(fresh = false): Promise<ProjectCompany[]> {
  const token = getStoredAuthToken();
  if (!fresh && companiesMemoryCache && companiesMemoryCache.token === token && Date.now() - companiesMemoryCache.time < 60_000) return companiesMemoryCache.items;
  return requestSettingsRead("companies:list", () => readProjectCompanies(token), false);
}

async function readProjectCompanies(token: string | null): Promise<ProjectCompany[]> {
  const companies = new Map<string, ProjectCompany>();
  const cursors = new Set<string>();
  let cursor: string | undefined;
  do {
    const page = await apiFetch<{ companies: ProjectCompany[]; pagination?: { nextCursor?: string | null } }>(
      `/companies?limit=100${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`,
    );
    for (const company of page.companies ?? []) companies.set(company.id, company);
    cursor = page.pagination?.nextCursor || undefined;
    if (cursor && cursors.has(cursor)) throw new Error("Company pagination did not advance");
    if (cursor) cursors.add(cursor);
  } while (cursor);
  const items = [...companies.values()];
  companiesMemoryCache = { token, time: Date.now(), items };
  return items;
}
