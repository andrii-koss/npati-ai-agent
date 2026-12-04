import { createContext, useContext } from "react";

/**
 * The user id every query key starts with, provided by QueryProvider from the signed-in session. Kept apart from
 * AuthContext so query hooks do not depend on the auth module; outside a provider it is "anonymous".
 */
export const QueryUserContext = createContext("anonymous");

export function useQueryUser(): string {
  return useContext(QueryUserContext);
}
