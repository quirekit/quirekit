import { OFDSourceError } from "../error";
import type { SourceBase } from "../model/types";
import { sourceChild } from "../xml/parse";
import type { OFDDocumentPermissions } from "./types";

/** Children of `CT_Permission` in the standard sequence. */
export const permissionSequence = [
  "Edit",
  "Annot",
  "Export",
  "Signature",
  "Watermark",
  "PrintScreen",
  "Print",
  "ValidPeriod"
];
/** Document children that follow `Permissions` in the standard sequence. */
export const afterPermissions = [
  "Actions",
  "VPreferences",
  "Bookmarks",
  "Attachments",
  "Annotations",
  "CustomTags",
  "Extensions"
];

/**
 * @param value - Boolean text, if present.
 * @returns Declared value, true when absent.
 */
const allowed = (value: string | undefined) =>
  value === undefined || value === "true" || value === "1";

/**
 * Reads the declared document permissions.
 * @param base - Current source graph.
 * @param documentPath - Document entry.
 * @returns Every permission of GB/T 33190 table 8; absent ones are allowed.
 */
export function readSourcePermissions(
  base: SourceBase,
  documentPath: string
): OFDDocumentPermissions {
  const root = base.xml.get(documentPath)?.root;
  if (!root || !base.documents.has(documentPath)) {
    throw new OFDSourceError(`Unknown OFD document: ${documentPath}`);
  }

  const permissions = sourceChild(root, "Permissions");
  const flag = (name: string) =>
    allowed(permissions && sourceChild(permissions, name)?.text.trim());
  const print = permissions && sourceChild(permissions, "Print");
  const period = permissions && sourceChild(permissions, "ValidPeriod");
  const copies = Number(print?.attributes.get("Copies")?.value);
  const from = period?.attributes.get("StartDate")?.value;
  const until = period?.attributes.get("EndDate")?.value;
  return Object.freeze({
    edit: flag("Edit"),
    annot: flag("Annot"),
    export: flag("Export"),
    signature: flag("Signature"),
    watermark: flag("Watermark"),
    printScreen: flag("PrintScreen"),
    print: allowed(print?.attributes.get("Printable")?.value),
    ...(Number.isSafeInteger(copies) && copies >= 0 ? { printCopies: copies } : {}),
    validPeriod: !!period,
    ...(from ? { validFrom: from } : {}),
    ...(until ? { validUntil: until } : {})
  });
}
