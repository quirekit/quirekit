import { OFDSourceError } from "../error";

/**
 * Finds the member a reference names, tolerating a producer that wrote the path in a different letter case than the
 * archive member, as long as exactly one member matches.
 * @param entries - Archive members.
 * @param path - Normalized package entry path.
 * @returns The existing member path, or undefined when none or several match.
 */
export function findSourceEntryPath(
  entries: ReadonlyMap<string, unknown>,
  path: string
): string | undefined {
  if (entries.has(path)) {
    return path;
  }

  const lower = path.toLowerCase();
  const matches = [...entries.keys()].filter(entry => entry.toLowerCase() === lower);
  return matches.length === 1 ? matches[0] : undefined;
}

/**
 * Finds a resource stored outside the folder its reference names: the only member of the same document folder with
 * the same file name, ignoring letter case.
 * @param entries - Package members.
 * @param path - Normalized entry path the reference resolves to.
 * @returns The member path, or undefined when none or several match.
 */
export function findMisplacedSourceEntry(
  entries: ReadonlyMap<string, unknown>,
  path: string
): string | undefined {
  const slash = path.indexOf("/");
  const name = path.slice(path.lastIndexOf("/") + 1).toLowerCase();

  if (slash < 0 || !name) {
    return undefined;
  }

  const folder = path.slice(0, slash + 1);
  const matches = [...entries.keys()].filter(
    entry =>
      entry.startsWith(folder) && entry.slice(entry.lastIndexOf("/") + 1).toLowerCase() === name
  );
  return matches.length === 1 ? matches[0] : undefined;
}

/**
 * Resolves an OFD package location, accepting absolute paths and bounded dot segments.
 * @param owner - Path of the XML declaring the location.
 * @param location - Decoded ST_Loc value.
 * @returns A normalized package entry path.
 */
export function resolveSourceLocation(owner: string, location: string): string {
  if (!location || /[\\\u0000?#]/u.test(location) || /^[a-z][a-z\d+.-]*:/iu.test(location)) {
    throw new OFDSourceError(`Invalid OFD reference path: ${location}`);
  }

  const parts = location.startsWith("/") ? [] : owner.split("/").slice(0, -1);

  for (const part of location.split("/")) {
    if (!part || part === ".") {
      continue;
    }
    if (part === "..") {
      if (!parts.length) {
        throw new OFDSourceError(`OFD reference path escapes the package: ${location}`);
      }
      parts.pop();
    } else {
      parts.push(part);
    }
  }

  const resolved = parts.join("/");

  if (!safeEntryPath(resolved)) {
    throw new OFDSourceError(`Invalid OFD reference path: ${location}`);
  }
  return resolved;
}

/**
 * Tests whether a ZIP entry names one unambiguous package member.
 * @param path - Entry name without its optional directory slash.
 * @returns Whether the path is safe and normalized.
 */
export function safeEntryPath(path: string): boolean {
  return (
    path.length > 0 &&
    !/[\\\u0000]/u.test(path) &&
    !path.startsWith("/") &&
    path.split("/").every(part => part !== "" && part !== "." && part !== "..")
  );
}
