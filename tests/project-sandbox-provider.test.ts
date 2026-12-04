import { createHmac } from "node:crypto";
import { mkdir, mkdtemp, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { DockerSandboxProvider, assignSandboxOwner } from "../apps/agent-api/src/docker-sandbox-provider";
import { RemoteSandboxProvider } from "../apps/agent-api/src/sandbox-provider";

const scope = { workspaceId: "workspace-a", userId: "user-a", companyId: "company-a", projectId: "project-a" };
describe("Remote sandbox provider", () => {
  it("signs each request with method, path, body, timestamp, and nonce", async () => {
    const secret = "sandbox-test-secret-12345678901234567890";
    const transport = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      const body = String(init?.body ?? ""), headers = new Headers(init?.headers);
      const timestamp = headers.get("x-npati-timestamp")!;
      const nonce = headers.get("x-npati-nonce")!;
      expect(nonce).toMatch(/^[0-9a-f-]{36}$/);
      // Audit 2026-11-24 F6: version 2 binds the signature to the endpoint it was made for.
      expect(headers.get("x-npati-signature-version")).toBe("2");
      expect(headers.get("x-npati-signature")).toBe(createHmac("sha256", secret).update(`v2\nPOST\n/v1/sandbox\n${timestamp}\n${nonce}\n${body}`).digest("hex"));
      expect(JSON.parse(body)).toMatchObject({ operation: "getStatus", payload: { scope, sandboxId: "sandbox-a" } });
      return new Response(JSON.stringify({ result: { id: "sandbox-a", state: "running", createdAt: "", lastActivityAt: "" } }), { status: 200 });
    });
    const provider = new RemoteSandboxProvider("https://runner.example", secret, transport as typeof fetch);
    expect((await provider.getStatus(scope, "sandbox-a")).state).toBe("running");
    expect(transport).toHaveBeenCalledOnce();
  });
  it("rejects non-TLS external endpoints and weak signing secrets", () => {
    expect(() => new RemoteSandboxProvider("http://runner.example", "a".repeat(40))).toThrow("HTTPS");
    expect(() => new RemoteSandboxProvider("https://runner.example", "short")).toThrow("32 characters");
  });
  it("permits HTTP only for the trusted local Docker service", () => {
    const secret = "a".repeat(40);
    expect(() => new RemoteSandboxProvider("http://sandbox-runner:7865", secret, fetch, "local")).not.toThrow();
    expect(() => new RemoteSandboxProvider("http://other-runner:7865", secret, fetch, "local")).toThrow();
    expect(() => new RemoteSandboxProvider("http://sandbox-runner:7865", secret, fetch, "remote")).toThrow("HTTPS");
    expect(() => new RemoteSandboxProvider("https://runner.example", secret, fetch, "remote")).not.toThrow();
  });
  it("signs runner-mediated preview requests", async () => {
    const transport = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      const parsed = JSON.parse(String(init?.body));
      expect(parsed).toMatchObject({ operation: "proxyPreview", payload: { scope, sandboxId: "sandbox-a", options: { port: 3000, path: "/", method: "GET" } } });
      return new Response(JSON.stringify({ result: { status: 200, headers: { "content-type": "text/html" }, body: "b2s=" } }), { status: 200 });
    });
    const provider = new RemoteSandboxProvider("http://sandbox-runner:7865", "a".repeat(40), transport as typeof fetch, "local");
    expect((await provider.proxyPreview(scope, "sandbox-a", { port: 3000, path: "/", method: "GET", headers: {} })).body).toBe("b2s=");
  });
  it("rejects resource limits that would disable containment", () => {
    expect(() => new DockerSandboxProvider({ cpu: "0" })).toThrow("resource limits");
    expect(() => new DockerSandboxProvider({ memory: "0" })).toThrow("resource limits");
    expect(() => new DockerSandboxProvider({ pids: 0 })).toThrow("resource limits");
    expect(() => new DockerSandboxProvider({ diskBytes: 0 })).toThrow("resource limits");
  });
  it("assigns permissions and does not fail upload if chown throws EPERM", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "npati-test-upload-"));
    try {
      const sub = path.join(dir, "nested");
      await mkdir(sub, { recursive: true });
      const testFile = path.join(sub, "test.txt");
      await writeFile(testFile, "hello");

      await expect(assignSandboxOwner(dir)).resolves.not.toThrow();
      const s = await stat(testFile);
      expect(s.size).toBe(5);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});