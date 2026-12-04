import type { SpreadsheetProgressEvent } from "@npati/shared";
import type { ResearchProgressEvent } from "@npati/web-research";

export type ChatTurnProgressListener = (event: ResearchProgressEvent | SpreadsheetProgressEvent) => void;

const attachmentStatuses = {
  page_fetch_started: "active",
  page_fetch_completed: "completed",
  page_fetch_failed: "failed",
} as const;

export function isWorkbookFilename(name: string) {
  return /\.(xlsx|xlsm|xlsb|xls|csv)$/i.test(name);
}

export function createSpreadsheetProgress(progress?: ChatTurnProgressListener) {
  let current: SpreadsheetProgressEvent | undefined;
  const read = (status: SpreadsheetProgressEvent["status"], title: string) =>
    progress?.({ type: "spreadsheet_progress", step: "read", status, title });
  const finish = (status: "completed" | "failed") => {
    if (!current) return;
    progress?.({ ...current, status });
    current = undefined;
  };
  return {
    read,
    attachment(event: ResearchProgressEvent) {
      if ((event.type === "page_fetch_started" || event.type === "page_fetch_completed" || event.type === "page_fetch_failed")
        && event.domain === "file" && event.title && isWorkbookFilename(event.title)) {
        return read(attachmentStatuses[event.type], event.title);
      }
      progress?.(event);
    },
    advance(step: Exclude<SpreadsheetProgressEvent["step"], "read">, title: string) {
      finish("completed");
      current = { type: "spreadsheet_progress", step, status: "active", title };
      progress?.(current);
    },
    finish,
  };
}
