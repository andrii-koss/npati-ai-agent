import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { readActiveCompanyId } from "./active-company";
import type { WorkspaceOverview } from "./business-workspace-shared";
import { ALL_COMPANIES } from "./company-scope";
import { useLinkedBusiness } from "./linked-business";
import { listProjectCompanies } from "./website-builder-cache";

type Company = Awaited<ReturnType<typeof listProjectCompanies>>[number];
type Owner = { id: string; kind: "businesses" | "companies" };
const key = ({ id, kind }: Owner) => `${kind}/${encodeURIComponent(id)}`;

export function useBusinessRecordCompanies(overview: WorkspaceOverview | null, switchBusiness: (id: string) => Promise<void>) {
  const [params] = useSearchParams();
  const [owner, setOwner] = useState<Owner | null>(() => {
    const id = params.get("business");
    return id && id !== ALL_COMPANIES ? { id, kind: "businesses" } : null;
  });
  useLinkedBusiness(overview, switchBusiness);
  const [companies, setCompanies] = useState<Company[]>();
  const [activeCompanyId, setActiveCompanyId] = useState("");
  const [selected, setSelected] = useState<string>();

  useEffect(() => {
    let cancelled = false;
    void listProjectCompanies(true).then(items => { if (!cancelled) setCompanies(items); })
      .catch(() => { if (!cancelled) setCompanies([]); });
    return () => { cancelled = true; };
  }, []);

  const linkedBusinesses = new Set(companies?.map(company => company.businessId));
  const owners = [
    ...(companies ?? []).map(company => ({ ...company, kind: "companies" as const })),
    ...(overview?.businesses ?? []).filter(business => !linkedBusinesses.has(business.id))
      .map(({ id, name }) => ({ id, name, businessId: id, kind: "businesses" as const })),
  ];
  const scoped = owner && (owners.find(item => key(item) === key(owner))
    ?? (owner.kind === "businesses" ? owners.find(item => item.businessId === owner.id) : undefined));
  const scope = owner?.kind === "companies" ? { companyId: owner.id } : { businessId: owner?.id };
  const choices = owners.map(item => ({
    value: key(item),
    name: owners.some(other => other !== item && other.name === item.name) ? `${item.name} · ${item.id.slice(0, 8)}` : item.name,
  }));
  const active = owners.find(item => item.kind === "companies" && item.id === activeCompanyId);
  const current = overview?.currentBusiness?.id;
  const preferred = owner ? scoped : active ?? (current ? owners.find(item => item.businessId === current) : undefined) ?? owners[0];
  const target = selected === undefined ? preferred : owners.find(item => key(item) === selected);

  return {
    scope, choices, name: scoped?.name,
    value: scoped ? key(scoped) : owner ? key(owner) : ALL_COMPANIES,
    select(value: string) {
      const next = owners.find(item => key(item) === value);
      setOwner(next ?? null);
      if (next?.kind === "businesses") void switchBusiness(next.id).catch(() => undefined);
    },
    creation: {
      options: choices,
      value: target && (owner || companies !== undefined) ? key(target) : "",
      onChange: setSelected,
      prepare() {
        setSelected(undefined);
        setActiveCompanyId(readActiveCompanyId());
      },
    },
  };
}
