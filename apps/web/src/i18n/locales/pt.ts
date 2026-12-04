import type { TranslationSchema } from "../types";
import { core } from "./pt/core";
import { business } from "./pt/business";
import { activity } from "./pt/activity";
import { email } from "./pt/email";
import { workspace } from "./pt/workspace";
import { integrations } from "./pt/integrations";
import { billingPt } from "./pt/billing";
import { creatorsPt } from "./pt/creators";

export const pt: TranslationSchema = {
  billing: billingPt,
  creators: creatorsPt,
  ...core,
  ...business,
  ...activity,
  ...email,
  ...workspace,
  ...integrations,
};
