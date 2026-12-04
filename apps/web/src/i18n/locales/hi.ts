import type { TranslationSchema } from "../types";
import { core } from "./hi/core";
import { business } from "./hi/business";
import { activity } from "./hi/activity";
import { email } from "./hi/email";
import { workspace } from "./hi/workspace";
import { integrations } from "./hi/integrations";
import { billingHi } from "./hi/billing";
import { creatorsHi } from "./hi/creators";

export const hi: TranslationSchema = {
  billing: billingHi,
  creators: creatorsHi,
  ...core,
  ...business,
  ...activity,
  ...email,
  ...workspace,
  ...integrations,
};
