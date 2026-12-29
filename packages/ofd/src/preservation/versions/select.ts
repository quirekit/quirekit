import { resolveSourceLocation } from "../archive";
import { readPartReferences } from "../archive-check/references";
import { OFDSourceError } from "../error";
import { sourceChild } from "../xml/parse";
import type { SourceElement, SourceXml } from "../xml/types";
import { readSourceVersions } from "./read";
import type { OFDSourceVersion } from "./types";

/**
 * Resolve a view without patching OFD.xml. A damaged auxiliary history must not prevent
 * read-only access to a direct main entry, but can never authorize an explicit selection.
 * @param bodies - Original entry order.
 * @param entries - Complete unmodified ZIP inventory.
 * @param versionId - Optional Version ID from this OFD.xml.
 * @returns One effective document per body and the evidence for each selection.
 */
export function selectSourceDocuments(bodies: readonly SourceElement[], entries: ReadonlyMap<string, Uint8Array>, versionId?: string) {
  const selectedVersions: OFDSourceVersion[] = [];
  let versions: readonly OFDSourceVersion[] = Object.freeze([]), versionIssue: string | undefined;
  try {
    versions = readSourceVersions(bodies, entries);
  } catch (error) {
    if (!(error instanceof OFDSourceError) || versionId !== undefined || bodies.some(body => !sourceChild(body, "DocRoot"))) throw error;
    versionIssue = error.message;
  }
  const requested = versions.find(item => item.id === versionId);
  if (versionId !== undefined && !requested) throw new OFDSourceError("Unknown OFD versionId: " + versionId);

  const paths = bodies.map((body, bodyIndex) => {
    const direct = sourceChild(body, "DocRoot")?.text.trim();
    const choices = versions.filter(item => item.bodyIndex === bodyIndex);
    const defaults = choices.filter(item => item.current);
    if (defaults.length > 1) versionIssue = "多个版本同时声明为默认版本。";
    const selected = requested?.bodyIndex === bodyIndex ? requested
      : defaults.length === 1 ? defaults[0] : !direct && choices.length === 1 ? choices[0] : undefined;
    if (selected) {
      selectedVersions.push(selected);
      return selected.documentPath;
    }
    if (direct) return resolveSourceLocation("OFD.xml", direct);
    if (choices.length) throw new OFDSourceError("没有唯一的默认版本，请用 versionId 指定要读取的版本。");
    throw new OFDSourceError("DocBody is missing DocRoot.");
  });
  return { paths, versions, selectedVersions: Object.freeze(selectedVersions), versionIssue };
}

/**
 * Check known references against the selected FileList before exposing the view. A file
 * present elsewhere in the retained ZIP cannot fulfill a missing version dependency.
 * @param selected - Selected versions, one per versioned body at most.
 * @param entries - Original package inventory.
 * @param xml - Document and page trees already parsed by the reader.
 */
export function checkVersionReferences(selected: readonly OFDSourceVersion[], entries: ReadonlyMap<string, Uint8Array>,
  xml: ReadonlyMap<string, SourceXml>): void {
  for (const version of selected) {
    const listed = new Set(version.files.map(file => file.path));
    const pending = new Set([version.documentPath]);
    for (const path of pending) {
      for (const edge of readPartReferences({ entries, xml }, path).references) {
        if (!edge.target || !listed.has(edge.target)) {
          throw new OFDSourceError(`版本 ${version.id} 清单缺少引用：${path} → ${edge.location}`);
        }
        if (edge.part && edge.part !== "opaque") pending.add(edge.target);
      }
    }
  }
}
