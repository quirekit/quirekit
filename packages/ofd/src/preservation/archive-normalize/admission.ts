import type { ArchivePart } from "../archive-check/types";
import type { SourceBase } from "../model/types";
import { readSourcePermissions, permissionSequence } from "../permissions/read";
import { ofdNamespace, sourceChildren } from "../xml/parse";
import type { OFDArchiveStructureBlocker } from "./types";

const securityEnvelopes = new Map([
  ["ofdentries.xml", { clause: "GM/T 0099-2020 D.2", message: "文件有包完整性签名入口，须保留原件和保护数据。" }],
  ["encryptions.xml", { clause: "6.16", message: "文件有加密入口，须先解密。" }]
]);

/**
 * Capture image errors before projection. A new stamp or extension could otherwise create
 * a member at the missing address. Digest lists must never import another root's resources.
 * @param base - Original single document.
 * @param parts - Original XML declarations.
 * @returns Missing exact bindings from document, physical page and template resource lists.
 */
export function originalImageBlockers(base: SourceBase, parts: ReadonlyMap<string, ArchivePart>): OFDArchiveStructureBlocker[] {
  const sites = new Set(base.documents.keys()), resources = new Set<string>();
  for (const path of sites) {
    for (const ref of parts.get(path)?.references ?? []) {
      if (ref.target && ref.part === "Page") sites.add(ref.target);
      if (ref.target && ref.part === "Res") resources.add(ref.target);
    }
  }
  const issues: OFDArchiveStructureBlocker[] = [];
  for (const path of resources) {
    for (const ref of parts.get(path)?.references ?? []) {
      if (ref.imageIssue) issues.push({ clause: "6.1", path, message: ref.imageIssue });
    }
  }
  return issues;
}

/**
 * Finds security envelopes explicitly rooted at the ZIP level before reading potentially encrypted XML parts.
 * @param entries - Independently owned source members.
 * @returns Reasons the source ZIP must remain intact.
 */
export function archiveEnvelopeBlockers(entries: ReadonlyMap<string, Uint8Array>): OFDArchiveStructureBlocker[] {
  const blockers: OFDArchiveStructureBlocker[] = [];
  for (const path of entries.keys()) {
    const security = securityEnvelopes.get(path.toLowerCase());
    if (security) blockers.push({ path, ...security });
  }
  return blockers;
}

/**
 * Checks that the input can be independently rewritten without invalidating security evidence or overriding export policy.
 * @param base - Independently opened source graph.
 * @param parts - Standard lexical parts from the source.
 * @param projecting - A strict converter will validate the complete archive against the 2016 schemas before release.
 * @returns Reasons to leave all source entry payloads unchanged.
 */
export function archiveAdmissionBlockers(base: SourceBase, parts: ReadonlyMap<string, ArchivePart>, projecting = false): OFDArchiveStructureBlocker[] {
  const blockers: OFDArchiveStructureBlocker[] = [];
  const root = base.xml.get("OFD.xml")!.root;
  if (base.signatureStatus !== "absent") {
    blockers.push({ clause: "6.13", path: "OFD.xml", message: "文件有签名记录，须按归档规则保留或去技术化。" });
  }
  for (const [path, part] of parts) {
    switch (part.root?.localName) {
      case "Signature":
      case "Signatures":
        if (base.signatureStatus === "absent") blockers.push({ clause: "6.13", path, message: "包内存在独立签名数据，须核对保护范围。" });
        break;
      case "DocEntries":
        blockers.push({ clause: "GM/T 0099-2020 D.2", path, message: "包内存在完整性签名清单，须保留原件和保护数据。" });
        break;
      case "Encryptions":
        blockers.push({ clause: "6.16", path, message: "包内存在加密清单，须先解密。" });
        break;
    }
  }

  const bodies = sourceChildren(root, "DocBody");
  if (bodies.length !== 1) {
    blockers.push({ clause: "6.2.1 c", path: "OFD.xml", message: "多文档文件须先拆解或合并。" });
  }
  if (bodies.some(body => sourceChildren(body, "Versions").length)) {
    blockers.push({ clause: "6.2.1 d、6.14", path: "OFD.xml", message: "文件有多版本信息，须验证版本和引用内容的完整保留。" });
  }
  const version = root.attributes.get("Version")?.value;
  const compatible = projecting && root.namespace === ofdNamespace && (version === "1.1" || version === "1.2");
  if ((!compatible && version !== "1.0") || (base.documentType !== "OFD" && base.documentType !== "OFD-A")) {
    blockers.push({ clause: "GB/T 33190-2016 7.4", path: "OFD.xml", message: "无法确认入口文件的版本或文档类型。" });
  }

  for (const documentPath of base.documents.keys()) {
    const document = base.xml.get(documentPath)!.root;
    const permissions = sourceChildren(document, "Permissions");
    const flags = permissions[0]?.children ?? [];
    const allowedNames = flags.every(flag => flag.namespace === ofdNamespace && permissionSequence.includes(flag.localName));
    const uniqueNames = new Set(flags.map(flag => flag.localName)).size === flags.length;
    const exportElement = permissions[0] && sourceChildren(permissions[0], "Export")[0];
    const policy = permissions.length <= 1 && uniqueNames ? readSourcePermissions(base, documentPath) : undefined;
    // The permission reader fails closed on malformed values. Only a unique, explicit
    // false value establishes that the producer actually prohibited export.
    let message: string | undefined;
    if (!policy || exportElement?.children.length || permissions[0]?.text.trim()
      || (!policy.export && !["false", "0"].includes(exportElement?.text.trim() ?? ""))) {
      message = "原件权限声明重复或无效，归档前请核对原件。";
    } else if (!policy.export) {
      message = "原件已禁止导出，无法生成归档副本。";
    } else if (!allowedNames) {
      message = "原件包含未识别的权限项，归档前须核实其限制。";
    } else if (policy.validPeriod) {
      message = "原件设置了权限有效期，归档前须核实授权范围。";
    }
    if (message) blockers.push({ clause: "6.2.2 a", path: documentPath, message });
  }
  return blockers;
}
