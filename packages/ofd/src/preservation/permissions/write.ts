import { OFDSourceError } from "../error";
import { readSourceBase } from "../model/read";
import type { SourceBase } from "../model/types";
import { editableSourceDocument } from "../structure/documents";
import { applySourceEdits } from "../xml/edits";
import { sourceChild } from "../xml/parse";
import type { SourceEdit, SourceElement } from "../xml/types";
import { afterPermissions, permissionSequence } from "./read";
import type { OFDRestrictEditingChange } from "./types";

/**
 * @param element - Source element.
 * @returns Its namespace prefix with colon, or empty.
 */
const prefix = (element: SourceElement) =>
  element.name.includes(":") ? `${element.name.split(":")[0]}:` : "";

/**
 * Sets permission flags in place: existing flag elements change their text, missing ones are inserted in the
 * standard sequence, and a document without permissions gets a `Permissions` element after its outlines.
 * @param root - Document root.
 * @param flags - Flag values by element name.
 * @returns Original-coordinate edits.
 */
function permissionEdits(
  root: SourceElement,
  flags: Readonly<Record<string, string>>
): SourceEdit[] {
  const permissions = sourceChild(root, "Permissions");
  const p = prefix(root);

  if (!permissions || permissions.selfClosing) {
    const content = permissionSequence
      .filter(name => flags[name] !== undefined)
      .map(name => `<${p}${name}>${flags[name]}</${p}${name}>`)
      .join("");

    if (permissions) {
      return [
        {
          start: permissions.outerStart,
          end: permissions.outerEnd,
          value: `<${p}Permissions>${content}</${p}Permissions>`
        }
      ];
    }

    const next = root.children.find(child => afterPermissions.includes(child.localName));
    const at = next?.outerStart ?? root.closeAt;
    return [{ start: at, end: at, value: `<${p}Permissions>${content}</${p}Permissions>` }];
  }

  const edits: SourceEdit[] = [];
  const inserts = new Map<number, string>();

  for (const name of permissionSequence.filter(entry => flags[entry] !== undefined)) {
    const existing = sourceChild(permissions, name);
    const value = flags[name]!;

    if (existing) {
      if (existing.text.trim() !== value) {
        edits.push({ start: existing.contentAt, end: existing.closeAt, value });
      }
      continue;
    }

    const next = permissions.children.find(
      child => permissionSequence.indexOf(child.localName) > permissionSequence.indexOf(name)
    );
    const at = next?.outerStart ?? permissions.closeAt;
    inserts.set(
      at,
      (inserts.get(at) ?? "") +
        `<${prefix(permissions)}${name}>${value}</${prefix(permissions)}${name}>`
    );
  }
  for (const [at, value] of inserts) {
    edits.push({ start: at, end: at, value });
  }
  return edits;
}

/**
 * Declares a document read-only through `Edit=false` and the requested annotation and other permission flags.
 * @param base - Current source graph. @param change - Restriction. @param entries - Transaction-owned archive.
 */
export function restrictSourceEditing(base: SourceBase, change: OFDRestrictEditingChange, entries: Map<string, Uint8Array>): void {
  if (typeof change.annotations !== "boolean") throw new OFDSourceError("Invalid editing restriction.");
  const root = editableSourceDocument(base, change.documentPath), xml = base.xml.get(change.documentPath)!;
  const flags: Record<string, string> = { Edit: "false", Annot: String(change.annotations) };
  for (const permission of change.additionalDenials ?? []) {
    if (permission !== "Export" && permission !== "Signature" && permission !== "Watermark") {
      throw new OFDSourceError("Invalid permission denial.");
    }
    flags[permission] = "false";
  }
  const edits = permissionEdits(root, flags);
  if (edits.length) entries.set(change.documentPath, new TextEncoder().encode(applySourceEdits(xml.text, edits)));
}

/**
 * Prepares a working revision whose documents declare `Edit=true` again, keeping every other byte; other restrictions,
 * such as signatures, archives or validity periods, still apply and are reported.
 * @param base - Restricted source graph.
 * @returns Validated editable source graph.
 */
export function createEditReleasedSourceBase(base: SourceBase): SourceBase {
  const entries = new Map(base.entries);

  for (const documentPath of base.documents.keys()) {
    const xml = base.xml.get(documentPath)!;
    const permissions = sourceChild(xml.root, "Permissions");
    const edit = permissions && sourceChild(permissions, "Edit");

    if (!edit || ["true", "1"].includes(edit.text.trim())) {
      continue;
    }

    entries.set(
      documentPath,
      new TextEncoder().encode(
        applySourceEdits(xml.text, [{ start: edit.contentAt, end: edit.closeAt, value: "true" }])
      )
    );
  }

  const working = readSourceBase(base.original, entries, base);
  const restrictions = new Set([...working.documents.values()].flat());

  if (restrictions.size) {
    throw new OFDSourceError([...restrictions].join(" "));
  }
  return working;
}
