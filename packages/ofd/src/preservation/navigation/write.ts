import { OFDSourceError } from "../error";
import type { SourceBase } from "../model/types";
import { applySourceEdits } from "../xml/edits";
import { sourceChild } from "../xml/parse";
import { editableSourceDocument } from "../structure/documents";
import type { OFDSetOutlinesChange, OFDSourceOutlineEntry } from "./types";

/** Document children that follow `Outlines` in the standard sequence. */
const following = [
  "Permissions",
  "Actions",
  "VPreferences",
  "Bookmarks",
  "Attachments",
  "Annotations",
  "CustomTags",
  "Extensions"
];

/**
 * @param value - Attribute text.
 * @returns XML-escaped attribute value.
 */
function attribute(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/**
 * @param entry - Outline entry.
 * @returns Leaf entries below it, the reference count GB/T 33190 lets `Count` carry.
 */
function leaves(entry: OFDSourceOutlineEntry): number {
  return (entry.children ?? []).reduce(
    (total, child) => total + (child.children?.length ? leaves(child) : 1),
    0
  );
}

/**
 * Replaces the `Outlines` element of a Document with the given tree, keeping every other byte of the Document. Entries
 * jump with a click `Goto` to an XYZ destination, as Classic's OFD export writes them.
 * @param base - Current source graph.
 * @param change - Complete tree.
 * @param entries - Transaction-owned archive.
 */
export function setSourceOutlines(
  base: SourceBase,
  change: OFDSetOutlinesChange,
  entries: Map<string, Uint8Array>
): void {
  const root = editableSourceDocument(base, change.documentPath);
  const pages = new Set(
    base.pages.filter(page => page.documentPath === change.documentPath).map(page => page.id)
  );
  const prefix = root.name.includes(":") ? root.name.split(":")[0] + ":" : "";
  let count = 0;
  /**
   * @param entry - Outline entry.
   * @param depth - Nesting depth.
   * @returns Its XML.
   */
  const write = (entry: OFDSourceOutlineEntry, depth: number): string => {
    if (
      ++count > 10_000 ||
      depth > 32 ||
      !entry ||
      typeof entry.title !== "string" ||
      /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/u.test(entry.title) ||
      entry.title.length > 1000 ||
      (entry.children !== undefined && !Array.isArray(entry.children))
    ) {
      throw new OFDSourceError("Invalid outline entry.");
    }

    const target = entry.destination;

    if (
      target &&
      (!pages.has(target.pageId) || ![target.left, target.top].every(Number.isFinite))
    ) {
      throw new OFDSourceError("Invalid outline destination.");
    }

    const children = (entry.children ?? []).map(child => write(child, depth + 1)).join("");
    const actions = target
      ? `<${prefix}Actions><${prefix}Action Event="CLICK"><${prefix}Goto><${prefix}Dest Type="XYZ" PageID="${target.pageId}"` +
        ` Left="${target.left}" Top="${target.top}"/></${prefix}Goto></${prefix}Action></${prefix}Actions>`
      : "";
    return `<${prefix}OutlineElem Title="${attribute(entry.title)}"${children ? ` Count="${leaves(entry)}"` : ""}>${actions}${children}</${prefix}OutlineElem>`;
  };

  if (!Array.isArray(change.outlines)) {
    throw new OFDSourceError("Invalid outline tree.");
  }

  const content = change.outlines.map(entry => write(entry, 0)).join("");
  const value = content ? `<${prefix}Outlines>${content}</${prefix}Outlines>` : "";
  const source = base.xml.get(change.documentPath)!;
  const element = sourceChild(root, "Outlines");
  let edit: { start: number; end: number; value: string } | undefined;

  if (element) {
    if (source.text.slice(element.outerStart, element.outerEnd) !== value) {
      edit = { start: element.outerStart, end: element.outerEnd, value };
    }
  } else if (value) {
    const next = root.children.find(child => following.includes(child.localName));
    const at = next?.outerStart ?? root.closeAt;
    edit = { start: at, end: at, value };
  }
  if (edit) {
    entries.set(
      change.documentPath,
      new TextEncoder().encode(applySourceEdits(source.text, [edit]))
    );
  }
}
