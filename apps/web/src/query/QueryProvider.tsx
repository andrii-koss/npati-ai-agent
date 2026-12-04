import { QueryClientProvider } from "@tanstack/react-query";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useAuthSession } from "../AuthContext";
import { createQueryClient } from "./query-client";
import { bindUserDataCaches } from "./user-data-cache";
import { QueryUserContext } from "./user-context";

/**
 * One query cache per browser tab, bound to the signed-in user: when the user signs out or another account signs
 * in, every cached answer and every running query is dropped. Keys also start with the user id (query/keys.ts), so
 * the next account cannot read an old entry even before this clear runs. The data the app keeps in browser storage is
 * bound to the same user (query/user-data-cache.ts), before any page below reads it.
 */
export function QueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(createQueryClient);
  const { userId, isLoading } = useAuthSession();
  const bound = useRef("");
  const binding = `${userId}\u0000${isLoading}`;
  if (bound.current !== binding) {
    bound.current = binding;
    bindUserDataCaches(userId, isLoading);
  }
  const previous = useRef(userId);
  useEffect(() => {
    if (previous.current === userId) return;
    previous.current = userId;
    void client.cancelQueries();
    client.clear();
  }, [client, userId]);
  return <QueryClientProvider client={client}><QueryUserContext.Provider value={userId}>{children}</QueryUserContext.Provider></QueryClientProvider>;
}
