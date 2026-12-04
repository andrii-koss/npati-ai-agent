import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import type { EgressEnforcement, EgressEnforcementReport } from "./sandbox-egress-enforcement";

/**
 * C4b (owner decision): the sandbox runner is the **authoritative** component for network enforcement,
 * because it is the process that owns the Docker daemon and creates the run network. The API process must
 * therefore not probe Docker itself; it asks the runner through an authenticated readiness endpoint.
 *
 * This module holds the two pieces both sides share:
 * - the runner request authentication (the same HMAC scheme every runner endpoint already uses, so a new
 *   endpoint inherits the existing mechanism instead of inventing a second one);
 * - the readiness aggregation, decomposed into the individual facts the owner asked for, built on top of
 *   the one `EgressEnforcement` probe (no second probe implementation).
 */
export interface RunnerAuthInput {
  headers: Record<string, string | string[] | undefined>;
  body: string;
  secret: string;
  /** Replay cache: nonce -> first seen timestamp. */
  seen: Map<string, number>;
  now?: number;
  /** The request's method and path (with its query): a version 2 signature covers them. */
  method?: string;
  path?: string;
  /** The secret before a rotation: requests signed with it are accepted until it is removed. */
  previousSecret?: string;
  /** Refuse version 1 signatures (body only), once every client signs version 2. */
  requireV2?: boolean;
}
export type RunnerAuthResult = { ok: true } | { ok: false; status: number; code: string; message: string };

const RUNNER_AUTH_WINDOW_MS = 30_000;
const RUNNER_NONCE_PATTERN = /^[0-9a-f-]{36}$/i;
const RUNNER_SIGNATURE_PATTERN = /^[0-9a-f]{64}$/i;
/** Header that marks a version 2 signature. */
export const RUNNER_SIGNATURE_VERSION_HEADER = "x-npati-signature-version";

function firstHeader(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

const UNAUTHORIZED: RunnerAuthResult = { ok: false, status: 401, code: "unauthorized", message: "Invalid runner authentication" };

/**
 * Version 1 signs `${timestamp}.${nonce}.${body}`: a signature for one endpoint was also valid for another.
 * Version 2 (audit 2026-11-24, F6) also signs the method and the path with its query.
 */
function signedText(version: "1" | "2", timestamp: string, nonce: string, body: string, method = "", path = ""): string {
  return version === "2" ? `v2\n${method.toUpperCase()}\n${path}\n${timestamp}\n${nonce}\n${body}` : `${timestamp}.${nonce}.${body}`;
}

/**
 * What can be checked before the body is read: the headers are present and well formed, the timestamp is fresh and the
 * nonce unused. Runner servers call it from an `onRequest` hook, so a request without them is refused before its body
 * is buffered (audit 2026-11-24, F6: the body was read in full, with no size limit, before any check).
 */
export function runnerRequestPreCheck(headers: RunnerAuthInput["headers"], seen: Map<string, number>, now = Date.now()): RunnerAuthResult {
  const time = Number(firstHeader(headers["x-npati-timestamp"]));
  const nonce = firstHeader(headers["x-npati-nonce"]);
  const signature = firstHeader(headers["x-npati-signature"]);
  if (!Number.isSafeInteger(time) || Math.abs(now - time) > RUNNER_AUTH_WINDOW_MS) return UNAUTHORIZED;
  if (!RUNNER_NONCE_PATTERN.test(nonce) || !RUNNER_SIGNATURE_PATTERN.test(signature)) return UNAUTHORIZED;
  if (seen.has(nonce)) return UNAUTHORIZED;
  return { ok: true };
}

/** Installs {@link runnerRequestPreCheck} on a runner server: POST requests without usable signature headers end here. */
export function registerRunnerPreAuth(app: { addHook(name: "onRequest", hook: (request: { method: string; headers: RunnerAuthInput["headers"] }, reply: { code(status: number): { send(body: unknown): unknown } }) => Promise<unknown>): unknown }, seen: Map<string, number>): void {
  app.addHook("onRequest", async (request, reply) => {
    if (request.method !== "POST") return;
    const precheck = runnerRequestPreCheck(request.headers, seen);
    if (!precheck.ok) return reply.code(precheck.status).send({ error: { code: precheck.code, message: precheck.message } });
  });
}

/** The largest request body a runner reads. Uploads of whole projects are the large ones. */
export function runnerBodyLimitBytes(env: Record<string, string | undefined> = process.env): number {
  const configured = Number(env.NPATI_SANDBOX_RUNNER_BODY_LIMIT_BYTES);
  return Number.isSafeInteger(configured) && configured >= 1_048_576 ? configured : 512 * 1024 * 1024;
}

/**
 * Verifies a runner request: timestamp within ±30 s, a UUID nonce never seen, and an HMAC-SHA256 compared in constant
 * time with the current secret or, during a rotation, the previous one. A missing or unusable secret fails closed.
 */
export function authenticateRunnerRequest(input: RunnerAuthInput): RunnerAuthResult {
  const now = input.now ?? Date.now();
  if (!input.secret || input.secret.length < 32) {
    return { ok: false, status: 503, code: "runner_auth_not_configured", message: "Sandbox runner authentication is not configured" };
  }
  const precheck = runnerRequestPreCheck(input.headers, input.seen, now);
  if (!precheck.ok) return precheck;
  const timestamp = firstHeader(input.headers["x-npati-timestamp"]);
  const nonce = firstHeader(input.headers["x-npati-nonce"]);
  const signature = firstHeader(input.headers["x-npati-signature"]);
  const version = firstHeader(input.headers[RUNNER_SIGNATURE_VERSION_HEADER]) === "2" ? "2" : "1";
  if (version === "1" && input.requireV2) return UNAUTHORIZED;
  if (version === "2" && (!input.method || !input.path)) return UNAUTHORIZED;
  const text = signedText(version, timestamp, nonce, input.body, input.method, input.path);
  const provided = Buffer.from(signature, "hex");
  const secrets = [input.secret, input.previousSecret].filter((value): value is string => typeof value === "string" && value.length >= 32);
  const matches = secrets.some((secret) => {
    const expected = createHmac("sha256", secret).update(text).digest();
    return provided.length === expected.length && timingSafeEqual(expected, provided);
  });
  if (!matches) return UNAUTHORIZED;
  input.seen.set(nonce, now);
  for (const [key, value] of input.seen) if (now - value > 60_000) input.seen.delete(key);
  return { ok: true };
}

/** Client side of the same scheme. With a method and a path it signs version 2. */
export function signRunnerRequest(input: { secret: string; body: string; timestamp?: number; nonce?: string; method?: string; path?: string }): Record<string, string> {
  const timestamp = String(input.timestamp ?? Date.now());
  const nonce = input.nonce ?? randomUUID();
  const v2 = Boolean(input.method && input.path);
  const signature = createHmac("sha256", input.secret).update(signedText(v2 ? "2" : "1", timestamp, nonce, input.body, input.method, input.path)).digest("hex");
  return { "content-type": "application/json", "x-npati-timestamp": timestamp, "x-npati-nonce": nonce, "x-npati-signature": signature, ...(v2 ? { [RUNNER_SIGNATURE_VERSION_HEADER]: "2" } : {}) };
}

/** Server-side settings of the scheme, from the runner's environment. */
export function runnerAuthSettings(env: Record<string, string | undefined> = process.env): Pick<RunnerAuthInput, "previousSecret" | "requireV2"> {
  return { previousSecret: env.NPATI_SANDBOX_RUNNER_SECRET_PREVIOUS || undefined, requireV2: env.NPATI_SANDBOX_RUNNER_REQUIRE_SIGNATURE_V2 === "true" };
}

/** The six facts the owner asked the runner to report separately. */
export interface RunnerReadinessReport {
  docker_ready: boolean;
  egress_proxy_ready: boolean;
  network_policy_ready: boolean;
  dns_policy_ready: boolean;
  required_images_ready: boolean;
  /** Sandbox audit 2026-11-24, stage 3: present when the runner uses a microVM runtime; Docker must know that runtime. */
  microvm_runtime_ready?: boolean;
  overall_ready: boolean;
  reasons: string[];
  details: Record<string, unknown>;
  checkedAt: number;
}

export interface RunnerReadinessOptions {
  /** Docker command runner (the same helper the runner already uses). */
  docker: (args: string[], timeoutMs?: number) => Promise<{ ok: boolean; output: string }>;
  /** Enforcement probe scoped to readiness infrastructure, independent of Project run scopes. */
  enforcement: EgressEnforcement;
  /** Images a run needs; both must be present locally. */
  images?: { sandbox?: string; egressProxy?: string };
  /** Short cache so the endpoint stays cheap; the enforcement probe has its own TTL. */
  ttlMs?: number;
  now?: () => number;
  prepareEgress?: () => Promise<void>;
  /** The OCI runtime project containers use (for example io.containerd.kata.v2); unset is Docker's default. */
  ociRuntime?: string;
}

export interface RunnerReadiness {
  collect(force?: boolean): Promise<RunnerReadinessReport>;
}

const DEFAULT_READINESS_TTL_MS = 10_000;

export function createRunnerReadiness(options: RunnerReadinessOptions): RunnerReadiness {
  const ttlMs = options.ttlMs && options.ttlMs > 0 ? options.ttlMs : DEFAULT_READINESS_TTL_MS;
  const now = options.now ?? (() => Date.now());
  const images = { sandbox: options.images?.sandbox, egressProxy: options.images?.egressProxy };
  let cached: RunnerReadinessReport | undefined;

  const collect = async (force = false): Promise<RunnerReadinessReport> => {
    if (!force && cached && cached.checkedAt + ttlMs > now()) return { ...cached, details: { ...cached.details, fromCache: true } };
    const reasons: string[] = [];

    const dockerCheck = await options.docker(["version", "--format", "{{.Server.Version}}"]).catch((error: unknown) => ({ ok: false, output: error instanceof Error ? error.message : String(error) }));
    const dockerReady = dockerCheck.ok;
    if (!dockerReady) reasons.push("docker_unavailable");

    // A microVM runner that Docker cannot start would fail every sandbox; it is not ready instead.
    let microvmRuntimeReady: boolean | undefined;
    if (options.ociRuntime) {
      const runtimes = dockerReady ? await options.docker(["info", "--format", "{{json .Runtimes}}"]).catch(() => ({ ok: false, output: "" })) : { ok: false, output: "" };
      let names: string[] = [];
      try { names = runtimes.ok ? Object.keys(JSON.parse(runtimes.output) as Record<string, unknown>) : []; } catch { names = []; }
      microvmRuntimeReady = names.includes(options.ociRuntime);
      if (!microvmRuntimeReady) reasons.push(`microvm_runtime_missing:${options.ociRuntime}`);
    }

    const imageChecks: Array<{ name: string; present: boolean }> = [];
    for (const [role, name] of [["sandbox", images.sandbox], ["egressProxy", images.egressProxy]] as const) {
      if (!name) { imageChecks.push({ name: `${role}:not_configured`, present: false }); reasons.push(`required_image_not_configured:${role}`); continue; }
      const present = dockerReady ? await options.docker(["image", "inspect", name, "--format", "{{.Id}}"]).then((value) => value.ok).catch(() => false) : false;
      imageChecks.push({ name, present });
      if (!present) reasons.push(`required_image_missing:${name}`);
    }
    const requiredImagesReady = imageChecks.every((entry) => entry.present);

    // One probe, decomposed: the enforcement report already proves proxy health, direct-egress blocking
    // and DNS blocking, and it fails closed when the probe is missing or the feature is disabled.
    const report: EgressEnforcementReport = await (async () => {
      if (dockerReady && requiredImagesReady) await options.prepareEgress?.();
      return options.enforcement.verify(force);
    })().catch((error: unknown) => ({
      enforced: false, reason: "probe_unavailable" as const, details: { detail: error instanceof Error ? error.message : "Readiness setup failed" }, checkedAt: now(), fromCache: false,
    }));
    const checks = report.checks;
    const egressProxyReady = checks?.proxy?.ok === true;
    const networkPolicyReady = checks?.direct?.blocked === true;
    const dnsPolicyReady = checks?.dns?.blocked === true;
    if (!egressProxyReady) reasons.push(report.reason === "proxy_unhealthy" || report.reason === "proxy_unreachable" ? "egress_proxy_unhealthy" : `egress_proxy_unverified:${report.reason ?? "unknown"}`);
    if (!networkPolicyReady) reasons.push(report.reason === "direct_egress_open" ? "direct_egress_open" : `network_policy_unverified:${report.reason ?? "unknown"}`);
    if (!dnsPolicyReady) reasons.push(report.reason === "dns_bypass_open" ? "dns_bypass_open" : `dns_policy_unverified:${report.reason ?? "unknown"}`);

    const ready = dockerReady && requiredImagesReady && egressProxyReady && networkPolicyReady && dnsPolicyReady && microvmRuntimeReady !== false;
    const result: RunnerReadinessReport = {
      docker_ready: dockerReady,
      egress_proxy_ready: egressProxyReady,
      network_policy_ready: networkPolicyReady,
      dns_policy_ready: dnsPolicyReady,
      required_images_ready: requiredImagesReady,
      ...(microvmRuntimeReady === undefined ? {} : { microvm_runtime_ready: microvmRuntimeReady }),
      overall_ready: ready,
      reasons: [...new Set(reasons)],
      details: {
        docker: dockerCheck.ok ? dockerCheck.output : null,
        ...(options.ociRuntime ? { ociRuntime: options.ociRuntime } : {}),
        images: imageChecks,
        enforcementReason: report.reason ?? null,
        enforcementChecks: checks ?? null,
        enforcementDetails: report.details,
        enforcementCheckedAt: report.checkedAt,
        fromCache: false,
      },
      checkedAt: now(),
    };
    cached = result;
    return result;
  };

  return { collect };
}
