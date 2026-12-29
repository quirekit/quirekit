import { resolveSourceLocation } from "../archive";
import { readArchiveReachability } from "../archive-check/reachability";
import { readPartReferences } from "../archive-check/references";
import { OFDSourceError } from "../error";
import { parseSourceXml, sourceChild, sourceChildren } from "../xml/parse";
import { readSourceVersions } from "./read";
import { checkVersionReferences } from "./select";
import type { OFDSourceVersion } from "./types";

/**
 * Bound repeated checks of shared members before building any per-version projections.
 * These are implementation limits on verification, independent of single-view reading.
 * @param versions - Catalog whose file locations have already been resolved.
 * @param entries - Actual uncompressed members.
 */
export function requireVersionBudget(versions: readonly OFDSourceVersion[], entries: ReadonlyMap<string, Uint8Array>): void {
  if (versions.length > 256) throw new OFDSourceError("超出本次可完整核验的 256 个版本。");
  let total = 0;
  for (const version of versions) {
    for (const file of version.files) {
      total += entries.get(file.path)!.length;
      if (total > 512 * 1024 * 1024) throw new OFDSourceError("历史版本超出单次完整核验容量。");
    }
  }
}

/**
 * Partition document-local checks by actual FileList membership. Two revisions can
 * share both a directory and a resource, yet reuse IDs on different physical pages.
 * The package validators still inspect every original XML part and the original entry.
 * @param entries - Complete package inventory after the validator's own ZIP admission.
 * @returns Main and historical document scopes, or undefined for unversioned files.
 */
export function versionValidationScopes(entries: ReadonlyMap<string, Uint8Array>) {
  const bytes = entries.get("OFD.xml");
  if (!bytes) return undefined;
  const entry = parseSourceXml(bytes, "OFD.xml");
  const bodies = sourceChildren(entry.root, "DocBody"), versions = readSourceVersions(bodies, entries);
  if (!versions.length) return undefined;

  requireVersionBudget(versions, entries);
  const xml = new Map([["OFD.xml", entry]]);
  checkVersionReferences(versions, entries, xml);
  const listed = new Set(versions.flatMap(version => version.files.map(file => file.path)));
  // Remove only historical files with no independent main-entry edge. This
  // preserves resources shared with the main document and all unlisted evidence.
  const graph = readArchiveReachability(entries, path => {
    const part = readPartReferences({ entries, xml }, path);
    return path === "OFD.xml" ? { ...part, references: part.references.filter(edge => edge.part !== "DocVersion") } : part;
  });
  const main = new Set(entries.keys());
  for (const path of graph.disconnected) if (listed.has(path)) main.delete(path);
  const direct = sourceChild(bodies[0]!, "DocRoot")?.text.trim();
  const documentPath = direct ? resolveSourceLocation("OFD.xml", direct) : undefined;
  return [
    { paths: main, documentPath },
    ...versions.map(version => ({
      paths: new Set(version.files.map(file => file.path)),
      documentPath: version.documentPath
    }))
  ];
}
