import type { IncomingHttpHeaders } from "node:http";

/**
 * Where and on what a landing visit happened, for the Agent GA4 stream. GA4 Measurement Protocol events come from the
 * server, so Google sees neither the visitor's IP nor the browser: without these fields the Realtime map, countries,
 * cities and devices stay "(not set)". Location comes from Cloudflare's own geo headers, so no IP address leaves here.
 */
export interface VisitLocation { countryId: string; regionId?: string; city?: string }
export interface VisitDevice {
  category: "mobile" | "tablet" | "desktop";
  operatingSystem?: string;
  operatingSystemVersion?: string;
  browser?: string;
  browserVersion?: string;
  language?: string;
  screenResolution?: string;
}

const header = (headers: IncomingHttpHeaders, name: string) => {
  const value = headers[name];
  return (Array.isArray(value) ? value[0] : value)?.trim() || undefined;
};

// Node reads header bytes as latin1; Cloudflare sends city names as UTF-8 ("Kyïv", "Zürich").
function utf8(value: string) {
  if (!/[\u0080-ÿ]/.test(value)) return value;
  const decoded = Buffer.from(value, "latin1").toString("utf8");
  return decoded.includes("�") ? value : decoded;
}

// EU member states plus Iceland, Liechtenstein and Norway (GDPR applies across the EEA), and the United Kingdom.
const CONSENT_FIRST = new Set([
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT",
  "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE", "IS", "LI", "NO", "GB",
]);

/**
 * Whether the visitor must accept analytics before anything is sent: yes in the EEA and the UK, and also when
 * Cloudflare cannot place the visitor (XX, Tor). Without a Cloudflare country header at all (local runs) it is no.
 */
export function analyticsConsentRequired(headers: IncomingHttpHeaders) {
  const country = header(headers, "cf-ipcountry")?.toUpperCase();
  if (!country) return false;
  return CONSENT_FIRST.has(country) || !/^[A-Z]{2}$/.test(country) || country === "XX" || country === "T1";
}

/** Cloudflare `cf-ipcountry` always; `cf-region-code` and `cf-ipcity` once "Add visitor location headers" is on. */
export function visitLocation(headers: IncomingHttpHeaders): VisitLocation | undefined {
  const country = header(headers, "cf-ipcountry")?.toUpperCase();
  // XX: unknown, T1: Tor. Neither is a place.
  if (!country || !/^[A-Z]{2}$/.test(country) || country === "XX" || country === "T1") return undefined;
  const region = header(headers, "cf-region-code")?.toUpperCase();
  const city = header(headers, "cf-ipcity");
  const cityName = city ? utf8(city).slice(0, 100) : undefined;
  return {
    countryId: country,
    ...(region && /^[A-Z0-9]{1,3}$/.test(region) ? { regionId: `${country}-${region}` } : {}),
    ...(cityName && /^[\p{L}\p{M}\p{N} .,'()-]+$/u.test(cityName) ? { city: cityName } : {}),
  };
}

const version = (value: string | undefined) => value?.replace(/_/g, ".").match(/^\d+(?:\.\d+){0,2}/)?.[0];
const windowsVersions: Record<string, string> = { "10.0": "10", "6.3": "8.1", "6.2": "8", "6.1": "7" };

function operatingSystem(ua: string): Pick<VisitDevice, "operatingSystem" | "operatingSystemVersion"> {
  let match: RegExpMatchArray | null;
  if ((match = ua.match(/(?:iPhone|CPU) OS (\d+[_\d]*)/))) return { operatingSystem: "iOS", operatingSystemVersion: version(match[1]) };
  if (/iPad/.test(ua)) return { operatingSystem: "iPadOS" };
  if ((match = ua.match(/Android (\d+(?:\.\d+)*)/))) return { operatingSystem: "Android", operatingSystemVersion: version(match[1]) };
  if ((match = ua.match(/Windows NT (\d+\.\d+)/))) return { operatingSystem: "Windows", operatingSystemVersion: windowsVersions[match[1] ?? ""] };
  if ((match = ua.match(/Mac OS X (\d+[_.\d]*)/))) return { operatingSystem: "macOS", operatingSystemVersion: version(match[1]) };
  if (/CrOS/.test(ua)) return { operatingSystem: "ChromeOS" };
  if (/Linux/.test(ua)) return { operatingSystem: "Linux" };
  return {};
}

const browsers: Array<[string, RegExp]> = [
  ["Edge", /Edg(?:e|A|iOS)?\/(\d[\d.]*)/],
  ["Opera", /(?:OPR|OPiOS)\/(\d[\d.]*)/],
  ["Samsung Internet", /SamsungBrowser\/(\d[\d.]*)/],
  ["Firefox", /(?:Firefox|FxiOS)\/(\d[\d.]*)/],
  ["Chrome", /(?:Chrome|CriOS)\/(\d[\d.]*)/],
  ["Safari", /Version\/(\d[\d.]*).*Safari\//],
];

export function visitDevice(userAgent: string | undefined, browserHints: { language?: string; screen?: string } = {}): VisitDevice | undefined {
  const ua = userAgent?.slice(0, 512) ?? "";
  if (!ua && !browserHints.language && !browserHints.screen) return undefined;
  const category = /iPad|Tablet/i.test(ua) || (/Android/.test(ua) && !/Mobile/.test(ua)) ? "tablet"
    : /Mobi|iPhone|iPod/.test(ua) ? "mobile" : "desktop";
  const browser = browsers.find(([, pattern]) => pattern.test(ua));
  return {
    category,
    ...operatingSystem(ua),
    ...(browser ? { browser: browser[0], browserVersion: ua.match(browser[1])?.[1]?.slice(0, 20) } : {}),
    ...(browserHints.language ? { language: browserHints.language } : {}),
    ...(browserHints.screen ? { screenResolution: browserHints.screen } : {}),
  };
}

/** Drops keys whose value is undefined so the JSON sent upstream carries only what is known. */
export function compact<T extends object>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined)) as T;
}
