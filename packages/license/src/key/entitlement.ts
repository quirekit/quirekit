import { ipv4BlockPrefix, isIpv4, privateBlockPrefix } from "./address";
import type { QuireKitLicenseContext, QuireKitLicenseReason, QuireKitProduct } from "../types";

/** Product lines each license also covers wherever they are used. */
const includedProducts: Readonly<Record<QuireKitProduct, readonly QuireKitProduct[]>> = {
  "classic-pro": ["classic", "docx"],
  classic: ["docx"],
  export: [],
  md: ["export"],
  docx: [],
  ofd: ["export"],
  sheets: ["export"],
  pptx: [],
  pdf: [],
  whiteboard: []
};

/** Product lines each license covers only inside its own operations, declared with `runAsQuireKitProduct`. */
const internalProducts: Readonly<Partial<Record<QuireKitProduct, readonly QuireKitProduct[]>>> = {
  md: ["docx"],
  ofd: ["docx"],
  sheets: ["docx"]
};

/** Entitlement facts of a verified key or certificate chain. */
export interface Entitlement {
  /** Covered product lines. */ readonly products: readonly (QuireKitProduct | "*")[];
  /** Optional host names. */ readonly domains?: readonly string[] | undefined;
  /** Last covered release date, when the entitlement has a release cutoff. */ readonly updatesUntil?: string;
}

/**
 * Checks product, domain and update-window entitlement of a verified payload.
 * @param entitlement - Verified entitlement facts.
 * @param context - Product and environment facts.
 * @returns Why the entitlement does not apply, or undefined when it does.
 */
export function entitlementFailure(entitlement: Entitlement, context: QuireKitLicenseContext): QuireKitLicenseReason | undefined {
  if (!coversProduct(entitlement.products, context.product, context.callers)) return "product";
  // A domain-bound key never applies where the host is unknown (Node, SSR, workers without a
  // location), so a key copied from a public site cannot license headless or server use.
  const { domains } = entitlement;
  if (domains && (context.hostname === undefined || !domains.some((domain) => hostMatches(domain, context.hostname!)))) return "domain";
  if (entitlement.updatesUntil !== undefined && context.releaseDate !== undefined && context.releaseDate > entitlement.updatesUntil) return "updates-expired";
  return undefined;
}

/**
 * Reports whether licensed products cover one product, directly, through inclusion, or as a
 * component used inside a covered caller's operation.
 * @param licensed - Products named by the key.
 * @param product - Product being checked.
 * @param callers - Product lines whose operations are running the check.
 * @returns Whether the product is covered.
 */
export function coversProduct(licensed: readonly (QuireKitProduct | "*")[], product: QuireKitProduct, callers: readonly QuireKitProduct[] = []): boolean {
  if (licensed.some((item) => item === "*" || item === product || includedProducts[item].includes(product))) return true;
  return callers.some((caller) => internalProducts[caller]?.includes(product) === true && coversProduct(licensed, caller));
}

/**
 * Matches a licensed domain pattern against a host name.
 * @param pattern - `example.com`, `*.example.com`, an IPv4 address a `/24` block such as `192.168.10.*` or a private range such as `192.168.*.*`.
 * @param hostname - Current host name.
 * @returns Whether the host is covered; a wildcard also covers the bare domain.
 */
export function hostMatches(pattern: string, hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/u, ""), domain = pattern.toLowerCase().replace(/\.$/u, "");
  const block = ipv4BlockPrefix(domain) ?? privateBlockPrefix(domain);
  if (block !== undefined) return isIpv4(host) && host.startsWith(block);
  if (!domain.startsWith("*.")) return host === domain;
  const base = domain.slice(2);
  return host === base || host.endsWith(`.${base}`);
}
