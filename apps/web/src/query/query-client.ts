import { QueryClient } from "@tanstack/react-query";

/** The HTTP status a request helper attached to its error (`workspace-api.ts` sets `status`), if any. */
export function errorStatus(error: unknown): number | undefined {
  const status = (error as { status?: unknown } | null)?.status;
  return typeof status === "number" ? status : undefined;
}

/**
 * Server data read through TanStack Query (see docs/TANSTACK_QUERY.md).
 * - staleTime 30 s: returning to a page within that time shows the cached data without asking the server again;
 *   older data is still shown at once and refreshed in the background.
 * - gcTime 5 min: data no component uses is dropped after that.
 * - Polling (`refetchInterval`) pauses while the tab is hidden and catches up when it is shown again.
 * - A 4xx answer (no access, not found, validation) is never retried; a network error or 5xx is retried twice.
 * - Changes (mutations) are never retried automatically.
 */
export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 5 * 60_000,
        refetchOnWindowFocus: true,
        refetchIntervalInBackground: false,
        retry: (failureCount, error) => {
          const status = errorStatus(error);
          if (status !== undefined && status >= 400 && status < 500) return false;
          return failureCount < 2;
        },
      },
      mutations: { retry: false },
    },
  });
}
