import type { ArchivePart, ArchiveReachability, ArchiveReference } from "./types";

/** Part roots whose contents can add page, template or annotation drawings. */
const graphicParts = new Set(["Document", "Page", "Res", "Annotations", "PageAnnot", "DocVersion"]);

/**
 * Walks actual member paths so a compatible spelling does not create a false disconnected file.
 * @param entries - Package members.
 * @param readPart - Lexically indexed standard part.
 * @returns Traceable connected members and the evidence that limits the classification.
 */
export function readArchiveReachability(entries: ReadonlyMap<string, Uint8Array>, readPart: (path: string) => ArchivePart): ArchiveReachability {
  const related = new Set(["OFD.xml"]), inspected = new Set<string>();
  const structural = new Set(["OFD.xml"]);
  const uncertain = new Set<string>(), unreadableGraphics = new Set<string>();
  const queue = [...readPart("OFD.xml").references];
  // GM/T 0099 defines standalone security entries. The integrity manifest's file list asserts membership but cannot
  // make an unrelated file reachable. Its own signature value is still part of the evidence.
  for (const [name, part] of [["OFDEntries.xml", "DocEntries"], ["Encryptions.xml", "opaque"]] as const) {
    if (entries.has(name)) queue.push({ path: "OFD.xml", kind: "密码应用入口", location: name, target: name, part });
  }
  for (let index = 0; index < queue.length; index++) {
    const edge = queue[index]!;
    if (edge.target) related.add(edge.target);
    if (!edge.part) continue;
    const location = edge.target ?? `${edge.path}：${edge.location}`;
    if (!edge.target || edge.part === "opaque") {
      unverified(edge, location);
      continue;
    }
    if (edge.part === "auto" && !/\.xml$/iu.test(edge.target)) continue;
    const key = `${edge.target}\u0000${edge.part}`;
    if (inspected.has(key)) continue;
    inspected.add(key);
    const part = readPart(edge.target);
    if (!part.root || (edge.part !== "auto" && part.root.localName !== edge.part)) {
      unverified(edge, location);
      continue;
    }
    structural.add(edge.target);
    for (const reference of part.references) queue.push(reference);
  }
  // ZIP directory records have no file payload and the OFD format does not reference them.
  const disconnected = [...entries.keys()].filter(path => !path.endsWith("/") && !related.has(path)).sort();
  return { structural, disconnected, uncertain: [...uncertain].sort(), unreadableGraphics: [...unreadableGraphics].sort() };

  /** @param edge - Unresolved semantic edge. @param location - Evidence location. */
  function unverified(edge: ArchiveReference, location: string): void {
    uncertain.add(location);
    if (graphicParts.has(edge.part ?? "")) unreadableGraphics.add(location);
  }
}
