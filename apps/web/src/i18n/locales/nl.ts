import type { TranslationSchema } from "../types";
import { core } from "./nl/core";
import { business } from "./nl/business";
import { activity } from "./nl/activity";
import { email } from "./nl/email";
import { workspace } from "./nl/workspace";
import { integrations } from "./nl/integrations";
import { billingNl } from "./nl/billing";
import { creatorsNl } from "./nl/creators";

export const nl: TranslationSchema = {
  billing: billingNl,
  creators: creatorsNl,
  ...core,
  ...business,
  ...activity,
  ...email,
  ...workspace,
  ...integrations,
};
