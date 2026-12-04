import { QueryClientProvider } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { createQueryClient } from "./query-client";

/** Tests: a fresh query cache per render, with the production defaults except automatic retries. */
export function QueryTestProvider({ children }: { children: ReactNode }) {
  const [client] = useState(() => {
    const value = createQueryClient();
    value.setDefaultOptions({ ...value.getDefaultOptions(), queries: { ...value.getDefaultOptions().queries, retry: false } });
    return value;
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
