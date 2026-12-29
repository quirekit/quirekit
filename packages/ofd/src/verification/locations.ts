import { resolveSourceLocation } from "../preservation/archive/locations";
import { resolveOFDPackageLocation, resolveOFDPackageResourceLocation } from "./path";
import type { OFDPackageVerificationIssue } from "./types";

/**
 * Resolves and requires one location relative to an XML entry.
 *
 * @param ownerPath - XML entry declaring the location.
 * @param location - Relative OFD location text.
 * @param entries - Unpacked package entries.
 * @param issues - Mutable issue sink.
 * @param label - Human-readable reference label.
 * @returns Resolved existing package path, if valid.
 */
export function requireOFDPackageLocation(
  ownerPath: string,
  location: string,
  entries: ReadonlyMap<string, Uint8Array>,
  issues: OFDPackageVerificationIssue[],
  label: string
): string | undefined {
  const path = resolveOFDPackageLocation(ownerPath, location) ?? sharedLocation(ownerPath, location, entries);
  return requireResolvedLocation(ownerPath, location, path, entries, issues, label);
}

/**
 * Resolves and requires one resource location through an optional `BaseLoc`.
 *
 * @param ownerPath - Resource XML entry declaring the location.
 * @param baseLocation - Optional resource `BaseLoc`.
 * @param location - Relative resource location text.
 * @param entries - Unpacked package entries.
 * @param issues - Mutable issue sink.
 * @param label - Human-readable reference label.
 * @returns Resolved existing package path, if valid.
 */
export function requireOFDPackageResourceLocation(
  ownerPath: string,
  baseLocation: string | undefined,
  location: string,
  entries: ReadonlyMap<string, Uint8Array>,
  issues: OFDPackageVerificationIssue[],
  label: string
): string | undefined {
  const path = resolveOFDPackageResourceLocation(ownerPath, baseLocation, location)
    ?? sharedLocation(ownerPath, location, entries, baseLocation);
  return requireResolvedLocation(ownerPath, location, path, entries, issues, label);
}

/**
 * A shared version page or resource may live outside its document's directory.
 * Resolve ST_Loc only against admitted entries (the FileList for a version).
 * ZIP entry names themselves still have to be canonical relative paths.
 * @param ownerPath - XML member that declares the location.
 * @param location - ST_Loc as written in the XML.
 * @param entries - Members admitted in this verification scope.
 * @param base - Optional resource directory.
 * @returns Exact in-scope path, or undefined on escape, external or missing locations.
 */
function sharedLocation(ownerPath: string, location: string, entries: ReadonlyMap<string, Uint8Array>,
  base?: string): string | undefined {
  if (!location || location.includes("//") || base?.includes("//")) return undefined;
  try {
    const owner = base ? resolveSourceLocation(ownerPath, base + "/__asset__") : ownerPath;
    const path = resolveSourceLocation(owner, location);
    return entries.has(path) ? path : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Emits a location failure unless a resolved path names an existing entry.
 *
 * @param ownerPath - XML entry declaring the location.
 * @param location - Original untrusted location text.
 * @param path - Resolved normalized package path.
 * @param entries - Unpacked package entries.
 * @param issues - Mutable issue sink.
 * @param label - Human-readable reference label.
 * @returns Existing normalized package path, if valid.
 */
function requireResolvedLocation(
  ownerPath: string,
  location: string,
  path: string | undefined,
  entries: ReadonlyMap<string, Uint8Array>,
  issues: OFDPackageVerificationIssue[],
  label: string
): string | undefined {
  if (!path) {
    issues.push({
      code: "location-invalid",
      message: `${label} location "${location}" in "${ownerPath}" is unsafe.`,
      entryPath: ownerPath,
      location
    });
    return undefined;
  }
  if (!entries.has(path)) {
    issues.push({
      code: "location-missing",
      message: `${label} location "${location}" in "${ownerPath}" does not resolve to an archive entry.`,
      entryPath: ownerPath,
      location: path
    });
    return undefined;
  }
  return path;
}
