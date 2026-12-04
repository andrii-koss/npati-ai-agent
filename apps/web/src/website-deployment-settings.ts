import type { WebsiteDomainConfig } from "@npati/shared";
import { projectDomain } from "./website-builder-production";
import type { ProductionDraftLimits } from "./code-workspace/project-production";

/** The create/edit form fields that decide where and how a site is served. */
export interface WebsiteDeploymentForm {
  name: string;
  domain: string;
  alias: { domain: string; redirect: boolean };
  internalPath: string;
  stripPath: boolean;
  containerPort: number;
  useCustomEntrypoint: boolean;
  customEntrypoint: string;
  sslCertificate: boolean;
  runtimeEnvironment: string;
  publish: boolean;
  productionEnabled: boolean;
  limits: ProductionDraftLimits | undefined;
  language: string;
}

/**
 * Domain, Production settings and deployment.json content for a site being created or edited. Without a domain of the
 * user's own a temporary technical preview domain is generated. Throws on runtime variables that are not JSON.
 */
export function buildWebsiteDeploymentSettings(form: WebsiteDeploymentForm) {
  const slug = form.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "site";
  const userDomainTrimmed = projectDomain(form.domain);
  const randomSuffix = Math.random().toString(36).substring(2, 6);
  const technicalDomain = `${slug}-${randomSuffix}.preview.npati.com`;
  const finalDomain = userDomainTrimmed || technicalDomain;
  const isTechnical = !userDomainTrimmed;
  const aliasDomain = projectDomain(form.alias.domain);

  const domainConfig: WebsiteDomainConfig = {
    domain: finalDomain,
    isTechnicalDomain: isTechnical,
    path: form.internalPath.trim() || "/",
    stripPath: form.stripPath,
    port: form.containerPort,
    customEntrypoint: form.useCustomEntrypoint,
    entrypoints: form.useCustomEntrypoint
      ? form.customEntrypoint.split(",").map((s) => s.trim()).filter(Boolean)
      : ["web", "websecure"],
    sslCertificate: form.sslCertificate,
    certificateProvider: form.sslCertificate ? "letsencrypt" : "none",
  };
  const entrypoints = [...new Set(domainConfig.entrypoints)].sort().join(",");
  const entrypoint = !form.useCustomEntrypoint || entrypoints === "web,websecure" ? "auto" : entrypoints;
  let environment: unknown;
  if (form.publish && form.runtimeEnvironment.trim()) {
    try { environment = JSON.parse(form.runtimeEnvironment); }
    catch { throw new Error(form.language === "uk" ? "Введіть змінні середовища як об’єкт JSON." : "Enter runtime environment variables as a JSON object."); }
  }
  const settings = {
    domain: userDomainTrimmed, aliasDomain, redirectAlias: form.alias.redirect,
    path: domainConfig.path ?? "/", stripPath: form.stripPath, port: domainConfig.port,
    entrypoint, tls: domainConfig.sslCertificate, limits: form.limits,
    environment,
  };
  const deploymentConfigData = JSON.stringify({
    domain: finalDomain, isTechnicalDomain: isTechnical, path: domainConfig.path, stripPath: form.stripPath,
    port: domainConfig.port, entrypoints: domainConfig.entrypoints, customEntrypoint: form.useCustomEntrypoint,
    ssl: domainConfig.sslCertificate ? "Let's Encrypt" : "Disabled",
    ...(form.productionEnabled ? { productionLimits: form.limits, aliasDomain, redirectAlias: form.alias.redirect } : {}),
  }, null, 2);
  return { userDomainTrimmed, aliasDomain, finalDomain, domainConfig, settings, deploymentConfigData };
}
