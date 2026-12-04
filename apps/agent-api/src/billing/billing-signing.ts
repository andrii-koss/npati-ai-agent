import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Verifies billing events from the main backend. Mirror of
 * npati-clone/backend/src/services/agent-billing/agent-billing.signing.ts:
 * `x-npati-billing-signature: t=<unix seconds>,v1=<hex HMAC-SHA256 of "<t>.<raw body>">`, at most 5 minutes old.
 */
export const BILLING_SIGNATURE_HEADER = "x-npati-billing-signature";
export const BILLING_SIGNATURE_TOLERANCE_SECONDS = 300;

export function signBillingBody(body: string, secret: string, nowSeconds = Math.floor(Date.now() / 1000)): string {
  return `t=${nowSeconds},v1=${createHmac("sha256", secret).update(`${nowSeconds}.${body}`).digest("hex")}`;
}

export function verifyBillingSignature(
  body: string,
  header: string | undefined,
  secret: string | undefined,
  nowSeconds = Math.floor(Date.now() / 1000),
): boolean {
  if (!header || !secret) return false;
  const parts = Object.fromEntries(header.split(",").map((part) => {
    const index = part.indexOf("=");
    return [part.slice(0, index).trim(), part.slice(index + 1).trim()];
  }));
  const timestamp = Number(parts.t);
  if (!Number.isInteger(timestamp) || Math.abs(nowSeconds - timestamp) > BILLING_SIGNATURE_TOLERANCE_SECONDS) return false;
  const expected = createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
  const received = String(parts.v1 ?? "");
  return received.length === expected.length && timingSafeEqual(Buffer.from(received), Buffer.from(expected));
}
