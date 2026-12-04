// @vitest-environment jsdom
// QueryProvider drops every cached answer when the signed-in user changes (sign-out or another account).
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { useQueryClient } from "@tanstack/react-query";
import { expect, it, vi } from "vitest";

let currentUser = "user-a";
vi.mock("../AuthContext", () => ({ useAuthSession: () => ({ userId: currentUser, isLoading: false }), getStoredAuthToken: () => null }));
const { QueryProvider } = await import("./QueryProvider");
const { useQueryUser } = await import("./user-context");

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

it("clears the cache when the user changes and keys every query with the new user", async () => {
  let client: ReturnType<typeof useQueryClient> | undefined;
  let user = "";
  function Probe() { client = useQueryClient(); user = useQueryUser(); return null; }
  const root = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () => root.render(<QueryProvider><Probe /></QueryProvider>));
  expect(user).toBe("user-a");
  client!.setQueryData(["user", "user-a", "ai", "usage"], { available: true });
  await act(async () => root.render(<QueryProvider><Probe /></QueryProvider>));
  expect(client!.getQueryData(["user", "user-a", "ai", "usage"])).toEqual({ available: true });

  currentUser = "user-b";
  await act(async () => root.render(<QueryProvider><Probe /></QueryProvider>));
  expect(user).toBe("user-b");
  expect(client!.getQueryCache().getAll()).toEqual([]);

  currentUser = "anonymous";
  client!.setQueryData(["user", "user-b", "ai", "usage"], { available: true });
  await act(async () => root.render(<QueryProvider><Probe /></QueryProvider>));
  expect(client!.getQueryCache().getAll()).toEqual([]);
  await act(async () => root.unmount());
});
