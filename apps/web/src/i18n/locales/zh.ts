import type { TranslationSchema } from "../types";
import { core } from "./zh/core";
import { business } from "./zh/business";
import { activity } from "./zh/activity";
import { email } from "./zh/email";
import { workspace } from "./zh/workspace";
import { integrations } from "./zh/integrations";
import { billingZh } from "./zh/billing";
import { creatorsZh } from "./zh/creators";

export const zh: TranslationSchema = {
  billing: billingZh,
  creators: creatorsZh,
  ...core,
  ...business,
  ...activity,
  ...email,
  ...workspace,
  ...integrations,
};
