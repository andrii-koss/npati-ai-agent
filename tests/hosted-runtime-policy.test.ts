import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { assertDeploymentRuntimePolicy, assertProjectRuntimeProvider, projectRuntimeMode } from "../apps/agent-api/src/sandbox-provider";

/**
 * Audit 2026-11-24 F1: the shared runtime runs every project in one container on one kernel. A hosted deployment runs
 * different customers' code, so it never selects that runtime by accident: not by default, and not through a compose file
 * that hardcodes it.
 */
describe("hosted deployments and the shared project runtime", () => {
  const hosted = { NPATI_DEPLOYMENT_TYPE: "npati_hosted" };

  it("defaults a hosted deployment to isolated runtimes and a self-hosted one to shared", () => {
    expect(projectRuntimeMode(hosted)).toBe("isolated");
    expect(projectRuntimeMode({ ...hosted, NPATI_SANDBOX_RUNNER_MODE: "local" })).toBe("isolated");
    expect(projectRuntimeMode({ NPATI_DEPLOYMENT_TYPE: "self_hosted" })).toBe("shared");
    expect(projectRuntimeMode({ NPATI_DEPLOYMENT_TYPE: "self_hosted", NPATI_PROJECT_RUNTIME_MODE: "isolated" })).toBe("isolated");
  });

  it("refuses to start a hosted deployment configured for the shared runtime", () => {
    const env = { ...hosted, NPATI_PROJECT_RUNTIME_MODE: "shared" };
    expect(() => assertDeploymentRuntimePolicy(env, () => undefined)).toThrow(/NPATI_DEPLOYMENT_TYPE=npati_hosted .* requires isolated project runtimes/);
    expect(() => assertProjectRuntimeProvider("shared", env)).toThrow(/requires isolated/);
    expect(() => projectRuntimeMode({ ...env, NPATI_HOSTED_ALLOW_SHARED_RUNTIME: "yes" })).toThrow(/requires isolated/);
  });

  it("runs it with the explicit override and says so at every start", () => {
    const warn = vi.fn();
    expect(assertDeploymentRuntimePolicy({ ...hosted, NPATI_PROJECT_RUNTIME_MODE: "shared", NPATI_HOSTED_ALLOW_SHARED_RUNTIME: "true" }, warn)).toBe("shared");
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("one shared runtime on one kernel"));
  });

  it("leaves self-hosted deployments as they were, without warnings", () => {
    const warn = vi.fn();
    expect(assertDeploymentRuntimePolicy({ NPATI_DEPLOYMENT_TYPE: "self_hosted", NPATI_PROJECT_RUNTIME_MODE: "shared" }, warn)).toBe("shared");
    expect(assertDeploymentRuntimePolicy({ NPATI_PROJECT_RUNTIME_MODE: "shared" }, warn)).toBe("shared");
    expect(warn).not.toHaveBeenCalled();
  });

  it("checks the policy when the API, the worker and both runtimes start", () => {
    for (const file of ["server.ts", "worker.ts", "shared-project-runtime-server.ts", "sandbox-runner-server.ts"]) {
      expect(readFileSync(`apps/agent-api/src/${file}`, "utf8"), file).toMatch(/\nassertDeploymentRuntimePolicy\(\);/);
    }
  });

  it("does not hardcode the shared runtime for the API in the shipped compose files", () => {
    for (const file of ["docker-compose.yml", "docker-compose.dokploy.yml"]) {
      const compose = readFileSync(file, "utf8");
      const api = compose.slice(compose.indexOf("environment: &agent-api-env"), compose.indexOf("\n  company-worker:"));
      expect(api, file).toMatch(/NPATI_PROJECT_RUNTIME_MODE: \$\{NPATI_PROJECT_RUNTIME_MODE:-shared\}/);
      expect(api, file).toContain("NPATI_HOSTED_ALLOW_SHARED_RUNTIME");
      // The shared runtime container learns the deployment type, so it refuses a hosted deployment on its own too.
      const runtime = compose.slice(compose.indexOf("\n  sandbox-runner:"));
      expect(runtime, file).toMatch(/NPATI_DEPLOYMENT_TYPE: \$\{NPATI_DEPLOYMENT_TYPE:-self_hosted\}/);
    }
  });
});
