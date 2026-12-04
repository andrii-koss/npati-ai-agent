import Fastify from "fastify";
import { createHmac, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { authenticateRunnerRequest, registerRunnerPreAuth, runnerBodyLimitBytes, runnerRequestPreCheck, signRunnerRequest } from "../apps/agent-api/src/runner-readiness";

/**
 * Audit 2026-11-24 F6: the runner read a request body of any size before checking its signature, a signature made for one
 * endpoint was valid for another, and the shared secret could not be rotated without stopping every runner.
 */
const secret = "runner-secret-0123456789abcdef0123456789";
const previous = "runner-secret-previous-0123456789abcdef01";
const body = JSON.stringify({ operation: "getStatus", payload: {} });

describe("runner request signatures", () => {
  it("binds a version 2 signature to its method and path", () => {
    const headers = signRunnerRequest({ secret, body, method: "POST", path: "/v1/sandbox" });
    expect(headers["x-npati-signature-version"]).toBe("2");
    expect(authenticateRunnerRequest({ headers, body, secret, seen: new Map(), method: "POST", path: "/v1/sandbox" })).toEqual({ ok: true });
    const replayed = signRunnerRequest({ secret, body, method: "POST", path: "/v1/readiness" });
    expect(authenticateRunnerRequest({ headers: replayed, body, secret, seen: new Map(), method: "POST", path: "/v1/sandbox" })).toMatchObject({ ok: false, status: 401 });
  });

  it("keeps accepting version 1 signatures until the runner requires version 2", () => {
    const v1 = signRunnerRequest({ secret, body });
    expect(v1["x-npati-signature-version"]).toBeUndefined();
    expect(authenticateRunnerRequest({ headers: v1, body, secret, seen: new Map(), method: "POST", path: "/v1/sandbox" })).toEqual({ ok: true });
    expect(authenticateRunnerRequest({ headers: signRunnerRequest({ secret, body }), body, secret, seen: new Map(), method: "POST", path: "/v1/sandbox", requireV2: true })).toMatchObject({ ok: false, status: 401 });
  });

  it("accepts the previous secret during a rotation and no other", () => {
    const signedBefore = signRunnerRequest({ secret: previous, body, method: "POST", path: "/v1/sandbox" });
    expect(authenticateRunnerRequest({ headers: signedBefore, body, secret, previousSecret: previous, seen: new Map(), method: "POST", path: "/v1/sandbox" })).toEqual({ ok: true });
    expect(authenticateRunnerRequest({ headers: signRunnerRequest({ secret: previous, body, method: "POST", path: "/v1/sandbox" }), body, secret, seen: new Map(), method: "POST", path: "/v1/sandbox" })).toMatchObject({ ok: false });
    const stranger = signRunnerRequest({ secret: "x".repeat(40), body, method: "POST", path: "/v1/sandbox" });
    expect(authenticateRunnerRequest({ headers: stranger, body, secret, previousSecret: previous, seen: new Map(), method: "POST", path: "/v1/sandbox" })).toMatchObject({ ok: false });
  });

  it("refuses a replayed nonce and a stale timestamp", () => {
    const seen = new Map<string, number>();
    const headers = signRunnerRequest({ secret, body, method: "POST", path: "/v1/sandbox" });
    expect(authenticateRunnerRequest({ headers, body, secret, seen, method: "POST", path: "/v1/sandbox" })).toEqual({ ok: true });
    expect(authenticateRunnerRequest({ headers, body, secret, seen, method: "POST", path: "/v1/sandbox" })).toMatchObject({ ok: false });
    expect(runnerRequestPreCheck(signRunnerRequest({ secret, body, timestamp: Date.now() - 60_000 }), new Map())).toMatchObject({ ok: false });
  });

  it("signs exactly what the in-runtime Project API binding signs", () => {
    const source = readFileSync("apps/agent-api/src/sandbox-project-api-binding.mjs", "utf8");
    expect(source).toContain('"x-npati-signature-version": "2"');
    expect(source).toContain('["v2", "POST", "/v1/project-api/dispatch", timestamp, nonce, body].join("\\n")');
    const timestamp = String(Date.now()), nonce = randomUUID();
    const signature = createHmac("sha256", secret).update(["v2", "POST", "/v1/project-api/dispatch", timestamp, nonce, body].join("\n")).digest("hex");
    const headers = { "x-npati-timestamp": timestamp, "x-npati-nonce": nonce, "x-npati-signature": signature, "x-npati-signature-version": "2" };
    expect(authenticateRunnerRequest({ headers, body, secret, seen: new Map(), method: "POST", path: "/v1/project-api/dispatch", requireV2: true })).toEqual({ ok: true });
  });
});

describe("runner servers", () => {
  it("refuse a request without signature headers before reading its body", async () => {
    const app = Fastify({ bodyLimit: runnerBodyLimitBytes() });
    const parse = vi.fn((_request: unknown, payload: string, done: (error: null, value: string) => void) => done(null, payload));
    app.addContentTypeParser("application/json", { parseAs: "string" }, parse);
    registerRunnerPreAuth(app as never, new Map());
    app.post("/v1/sandbox", async () => ({ ok: true }));
    const response = await app.inject({ method: "POST", url: "/v1/sandbox", headers: { "content-type": "application/json" }, payload: "x".repeat(2_000_000) });
    expect(response.statusCode).toBe(401);
    expect(parse).not.toHaveBeenCalled();
    const signed = await app.inject({ method: "POST", url: "/v1/sandbox", headers: signRunnerRequest({ secret, body, method: "POST", path: "/v1/sandbox" }), payload: body });
    expect(signed.statusCode).toBe(200);
    await app.close();
  });

  it("limit the body size and install the check on both runtimes", () => {
    expect(runnerBodyLimitBytes({})).toBe(512 * 1024 * 1024);
    expect(runnerBodyLimitBytes({ NPATI_SANDBOX_RUNNER_BODY_LIMIT_BYTES: "67108864" })).toBe(67_108_864);
    for (const file of ["sandbox-runner-server.ts", "shared-project-runtime-server.ts"]) {
      const source = readFileSync(`apps/agent-api/src/${file}`, "utf8");
      expect(source, file).toContain("registerRunnerPreAuth(app, seen);");
      expect(source, file).toContain("bodyLimit: runnerBodyLimitBytes()");
      expect(source, file).not.toContain("Number.MAX_SAFE_INTEGER");
      expect(source, file).toContain("method: request.method, path: request.url, ...runnerAuthSettings()");
    }
  });
});
