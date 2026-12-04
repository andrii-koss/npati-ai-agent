import type { TranslationSchema } from "../types";
import { core } from "./ru/core";
import { business } from "./ru/business";
import { activity } from "./ru/activity";
import { email } from "./ru/email";
import { workspace } from "./ru/workspace";
import { integrations } from "./ru/integrations";
import { billingRu } from "./ru/billing";
import { creatorsRu } from "./ru/creators";

export const ru: TranslationSchema = {
  billing: billingRu,
  creators: creatorsRu,
  ...core,
  ...business,
  ...activity,
  ...email,
  ...workspace,
  ...integrations,
};
