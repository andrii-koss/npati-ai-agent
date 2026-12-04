import type { TranslationSchema } from "../types";
import { core } from "./tr/core";
import { business } from "./tr/business";
import { activity } from "./tr/activity";
import { email } from "./tr/email";
import { workspace } from "./tr/workspace";
import { integrations } from "./tr/integrations";
import { billingTr } from "./tr/billing";
import { creatorsTr } from "./tr/creators";

export const tr: TranslationSchema = {
  billing: billingTr,
  creators: creatorsTr,
  ...core,
  ...business,
  ...activity,
  ...email,
  ...workspace,
  ...integrations,
};
