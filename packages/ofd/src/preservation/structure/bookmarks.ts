import { OFDSourceError } from "../error";
import type { SourceBase } from "../model/types";
import { applySourceEdits } from "../xml/edits";
import { sourceChild, sourceChildren } from "../xml/parse";
import { editableSourceDocument } from "./documents";
import type { SourceEdit, SourceElement } from "../xml/types";
import {
  releaseRemovedBookmarkJumps,
  retargetSourceBookmarkLinks,
  type SourceBookmarkTarget
} from "./bookmark-links";
import type { OFDBookmarkDestination, OFDUpdateBookmarksChange } from "./types";

/** Document children that follow `Bookmarks` in the standard sequence. */
const following = ["Attachments", "Annotations", "CustomTags", "Extensions"];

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
 * Inserts, moves or removes named document bookmarks, keeping every other bookmark byte-for-byte, and moves the listed
 * link jumps with them.
 * @param base - Current source graph.
 * @param change - Named upserts and removals.
 * @param entries - Transaction-owned archive.
 */
export function updateSourceBookmarks(
  base: SourceBase,
  change: OFDUpdateBookmarksChange,
  entries: Map<string, Uint8Array>
): void {
  const root = editableSourceDocument(base, change.documentPath);
  const pages = new Set(
    base.pages.filter(page => page.documentPath === change.documentPath).map(page => page.id)
  );
  const names = new Set<string>();

  for (const bookmark of change.upsert) {
    if (
      !bookmark ||
      typeof bookmark.name !== "string" ||
      !/^[^\u0000-\u001F]{1,200}$/u.test(bookmark.name) ||
      names.has(bookmark.name) ||
      !pages.has(bookmark.pageId) ||
      ![bookmark.left, bookmark.top].every(Number.isFinite)
    ) {
      throw new OFDSourceError("Invalid bookmark destination.");
    }
    names.add(bookmark.name);
  }
  if (!Array.isArray(change.remove) || change.remove.some(name => typeof name !== "string")) {
    throw new OFDSourceError("Invalid bookmark removal.");
  }
  // Anchors kept out of the list only retarget jumps; a list entry of the same name goes.
  const anchors = new Map<string, OFDBookmarkDestination>();

  for (const target of change.targets ?? []) {
    if (
      !target ||
      typeof target.name !== "string" ||
      names.has(target.name) ||
      anchors.has(target.name) ||
      !pages.has(target.pageId) ||
      ![target.left, target.top].every(Number.isFinite)
    ) {
      throw new OFDSourceError("Invalid bookmark destination.");
    }
    anchors.set(target.name, target);
  }

  const source = base.xml.get(change.documentPath)!;
  const element = sourceChild(root, "Bookmarks");
  const prefix = root.name.includes(":") ? root.name.split(":")[0] + ":" : "";
  const kept = element
    ? sourceChildren(element, "Bookmark")
        .filter(node => {
          const name = node.attributes.get("Name")?.value;
          return (
            name !== undefined &&
            !names.has(name) &&
            !anchors.has(name) &&
            !change.remove.includes(name)
          );
        })
        .map(node => source.text.slice(node.outerStart, node.outerEnd))
    : [];
  // Destinations before and after the change decide which link jumps move with their bookmark.
  const previous = new Map<string, SourceElement>();
  const after = new Map<string, SourceBookmarkTarget>();

  for (const node of element ? sourceChildren(element, "Bookmark") : []) {
    const name = node.attributes.get("Name")?.value;
    const dest = sourceChild(node, "Dest");

    if (name === undefined || !dest) {
      continue;
    }

    previous.set(name, dest);

    if (!names.has(name) && !anchors.has(name) && !change.remove.includes(name)) {
      after.set(name, dest);
    }
  }
  for (const bookmark of [...change.upsert, ...anchors.values()]) {
    after.set(bookmark.name, bookmark);
  }

  const edits = new Map<string, SourceEdit[]>();

  if (change.links) {
    retargetSourceBookmarkLinks(base, change.documentPath, change.links, previous, after, edits);
  }

  releaseRemovedBookmarkJumps(
    base,
    change.documentPath,
    new Map(
      [...previous].filter(
        ([name]) => change.remove.includes(name) && !names.has(name) && !anchors.has(name)
      )
    ),
    edits
  );
  const written = change.upsert.map(
    bookmark =>
      `<${prefix}Bookmark Name="${attribute(bookmark.name)}"><${prefix}Dest Type="XYZ" PageID="${bookmark.pageId}"` +
      ` Left="${bookmark.left}" Top="${bookmark.top}"/></${prefix}Bookmark>`
  );
  const content = [...kept, ...written];
  const value = content.length
    ? `<${prefix}Bookmarks>${content.join("")}</${prefix}Bookmarks>`
    : "";
  const documentEdits = edits.get(change.documentPath) ?? [];

  if (element) {
    if (source.text.slice(element.outerStart, element.outerEnd) !== value) {
      documentEdits.push({ start: element.outerStart, end: element.outerEnd, value });
    }
  } else if (value) {
    const next = root.children.find(child => following.includes(child.localName));
    const at = next?.outerStart ?? root.closeAt;
    documentEdits.push({ start: at, end: at, value });
  }
  if (documentEdits.length) {
    edits.set(change.documentPath, documentEdits);
  }
  for (const [path, list] of edits) {
    entries.set(path, new TextEncoder().encode(applySourceEdits(base.xml.get(path)!.text, list)));
  }
}
