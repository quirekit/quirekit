import { readRelationships } from "../opc/relationships";
import { parsePart } from "../opc/xml";

/** @param path - OPC relationships part. @returns The originating owner's normalized archive path. */
function relationshipOwner(path: string): string | undefined {
  if (path === "_rels/.rels") return "";
  const match = /^(.*\/)?_rels\/([^/]+)\.rels$/u.exec(path);
  return match ? (match[1] ?? "") + match[2] : undefined;
}

/** @param parts - Retained archive. @param ignored - Relationship part removed by the caller.
 * @returns Every remaining internal relationship target, or undefined if the archive cannot be analyzed safely. */
export function retainedXlsxRelationshipTargets(parts: Readonly<Record<string, Uint8Array>>, ignored?: string): ReadonlySet<string> | undefined {
  const result = new Set<string>();
  try {
    for (const path in parts) {
      if (path === ignored || !path.endsWith(".rels")) continue;
      const owner = relationshipOwner(path);
      if (owner === undefined) continue;
      for (const { path: target } of readRelationships(parsePart(parts[path], path), owner).values()) {
        if (target !== null) result.add(target);
      }
    }
  } catch { return undefined; }
  return result;
}
