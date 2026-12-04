import { planResourceCopy } from "./plan-resource-copy";
import { PLAN_RESOURCE_FIELDS, planResourceLimit, type PlanResource, type PlanResourceLimits } from "./plan-resource-limits";

export interface BillingFeaturePlan {
  code: string;
  limits: PlanResourceLimits & { monthly_credits: number; requests_per_day: number; code_runs_per_month?: number };
}

interface FeatureCopy {
  credits: (value: string) => string;
  dailyRequests: (value: string) => string;
  ownModels: (providers: string, models: string) => string;
}

const english: FeatureCopy = {
  credits: value => `${value} credits every month`,
  dailyRequests: value => `${value} requests a day`,
  ownModels: (providers, models) => `Your own models without credit limits (${providers} providers available · ${models} models available)`,
};

export function billingPlanFeatures(plan: BillingFeaturePlan, language = "en", copy = english) {
  const number = new Intl.NumberFormat(language);
  const labels = planResourceCopy(language);
  const resources = (Object.keys(PLAN_RESOURCE_FIELDS) as PlanResource[]).map(resource => {
    const limit = planResourceLimit(plan.limits, resource);
    return { key: resource, text: `${labels[resource]} · ${limit === null ? labels.unlimited : number.format(limit)}`, on: limit !== 0 };
  });
  return [
    { key: "credits", text: copy.credits(number.format(plan.limits.monthly_credits)), on: true },
    { key: "code", text: "Npati Code", on: plan.limits.code_runs_per_month !== 0 },
    { key: "daily", text: copy.dailyRequests(number.format(plan.limits.requests_per_day)), on: true },
    ...resources,
    { key: "production", text: "Sandbox Production", on: plan.code !== "free" },
    { key: "own-models", text: copy.ownModels(number.format(270), number.format(1245)), on: true },
  ];
}
