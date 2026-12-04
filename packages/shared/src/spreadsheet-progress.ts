export const spreadsheetProgressSteps = ["read", "analyze", "apply", "save"] as const;
export const spreadsheetProgressStatuses = ["active", "completed", "failed"] as const;

export type SpreadsheetProgressEvent = {
  type: "spreadsheet_progress";
  step: typeof spreadsheetProgressSteps[number];
  status: typeof spreadsheetProgressStatuses[number];
  title: string;
};
