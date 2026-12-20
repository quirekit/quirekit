import { checkLicenseExpiry } from "../key/term";
import { verifyLicenseScope } from "../key/verify";
import type { QuireKitLicenseCheck, QuireKitOemDeclaration, QuireKitProduct } from "../types";
import { runningQuireKitCallers } from "./callers";
import { currentLocation, isDevelopmentLocation, releaseDate } from "./environment";
import { watchLicenseExpiry } from "./expiry";
import { reportEvaluation } from "./notice";

/** Page-wide license state shared by every copy of this package loaded on the page; it holds no verification results. */
interface LicenseState {
  /** Key set by the host. */ key: string | undefined;
  /** License-change listeners. */ readonly listeners: Set<() => void>;
  /** Latest release date declared for each product line. */ readonly releaseDates: Map<QuireKitProduct, string>;
  /** OEM certificate and product name declared by the host product; absent unless a vendor ships one. */ oem?: QuireKitOemDeclaration | undefined;
  /** Pending notification for the current key's verified deadline. Checks still use their own verified result. */ expiry?: LicenseExpiry;
}

/** A verified deadline and the optional timer shared by its observers. */
interface LicenseExpiry {
  /** Key this notification belongs to, including when an older package copy sets the next key. */ readonly key: string;
  /** First unlicensed instant. */ readonly at: number;
  /** Cancels the deadline watcher while nobody is listening. */ stop?: () => void;
}

const stateKey = Symbol.for("quirekit.license.state.v1");

/**
 * Returns the page-wide state, creating it once; duplicated installs share one key.
 * @returns Shared mutable state.
 */
function state(): LicenseState {
  const scope = globalThis as unknown as Record<symbol, LicenseState | undefined>;
  return scope[stateKey] ??= { key: undefined, listeners: new Set(), releaseDates: new Map() };
}

/**
 * Static verification results of this copy only, keyed by product, key and environment. Keeping them
 * out of the shared state means rewriting a global object cannot fake a licensed result.
 */
const checks = new Map<string, Promise<QuireKitLicenseCheck>>();

/**
 * Sets or clears the license key for every QuireKit commercial component on the page.
 * @param key - Issued key, or null to clear.
 */
export function setQuireKitLicense(key: string | null): void {
  const shared = state(), next = key?.trim() || undefined;
  if (next === shared.key) return;
  cancelExpiryWatcher(shared);
  shared.key = next;
  for (const listener of shared.listeners) listener();
}

/**
 * Declares the OEM certificate a vendor product ships, so sub-licenses its customers configure
 * with `setQuireKitLicense` verify against it. Vendors call this in their product code.
 * @param certificate - Certificate issued by QuireKit, or null to clear.
 * @param options - Vendor product name, as written in the certificate.
 */
export function setQuireKitOemCertificate(certificate: string | null, options?: { readonly application: string }): void {
  const shared = state();
  const next = certificate?.trim() ? { certificate: certificate.trim(), application: options?.application ?? "" } : undefined;
  if (next?.certificate === shared.oem?.certificate && next?.application === shared.oem?.application) return;
  shared.oem = next;
  for (const listener of shared.listeners) listener();
}

/**
 * Records the release date of a package belonging to a product line; the newest date of
 * a product line is the one its key's update window must cover.
 * @param product - Product line.
 * @param date - Release date, `YYYY-MM-DD`.
 */
export function recordReleaseDate(product: QuireKitProduct, date: string): void {
  const shared = state(), current = shared.releaseDates.get(product);
  if (current !== undefined && current >= date) return;
  shared.releaseDates.set(product, date);
}

/**
 * Checks one product line, reusing verified scope and applying the time limit on every call.
 * @param product - Product line requesting the check.
 * @returns Licensed, evaluation or invalid result.
 */
export async function checkQuireKitLicense(product: QuireKitProduct): Promise<QuireKitLicenseCheck> {
  const shared = state(), release = shared.releaseDates.get(product) ?? releaseDate();
  // Read before the first await: the caller's operation may end while verification runs.
  const { key, oem } = shared, callers = runningQuireKitCallers();
  if (shared.expiry && shared.expiry.key !== key) cancelExpiryWatcher(shared);
  const location = currentLocation(), development = isDevelopmentLocation(location);
  if (development) return { status: "licensed" };

  const cacheKey = JSON.stringify([product, callers, key, release, location?.hostname, oem?.certificate, oem?.application]);
  let check = checks.get(cacheKey);
  if (check === undefined) {
    check = verifyLicenseScope(key, {
      product, callers, hostname: location?.hostname, releaseDate: release, certificate: oem?.certificate, application: oem?.application
    });
    checks.set(cacheKey, check);
  }
  const result = checkLicenseExpiry(await check);
  if (result.status !== "licensed") reportEvaluation(product, result);
  if (result.status === "licensed" && result.expiresAt !== undefined && key !== undefined && shared.key === key) {
    shared.expiry ??= { key, at: result.expiresAt };
    startExpiryWatcher(shared);
  }
  return result;
}

/**
 * Clears a previous key's watcher and remembered deadline.
 * @param shared - The current page-wide license state.
 */
function cancelExpiryWatcher(shared: LicenseState): void {
  shared.expiry?.stop?.();
  delete shared.expiry;
}

/**
 * Starts one page-wide watcher when a verified deadline and a listener are both present.
 * @param shared - The current page-wide license state.
 */
function startExpiryWatcher(shared: LicenseState): void {
  const expiry = shared.expiry;
  if (!expiry || expiry.key !== shared.key || expiry.stop || shared.listeners.size === 0) return;
  expiry.stop = watchLicenseExpiry(expiry.at, () => {
    if (shared.expiry !== expiry) return;
    delete shared.expiry;
    if (shared.key !== expiry.key) return;
    for (const listener of shared.listeners) listener();
  });
}

/**
 * Subscribes to license changes so mounted notices can recheck.
 * @param listener - Called when the key or OEM declaration changes, or a verified key reaches its deadline.
 * @returns Unsubscribe function.
 */
export function subscribeQuireKitLicense(listener: () => void): () => void {
  const shared = state();
  shared.listeners.add(listener);
  startExpiryWatcher(shared);
  return () => {
    shared.listeners.delete(listener);
    if (shared.listeners.size === 0 && shared.expiry) {
      shared.expiry.stop?.();
      delete shared.expiry.stop;
    }
  };
}
