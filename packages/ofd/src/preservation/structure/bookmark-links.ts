import { OFDSourceError } from "../error";
import type { SourceBase } from "../model/types";
import { sourceChild, sourceChildren } from "../xml/parse";
import type { SourceEdit, SourceElement } from "../xml/types";
import { sourceDestinationValue } from "./destination";
import type { OFDBookmarkLink } from "./types";

/** A bookmark destination either written by this change or retained from the Document. */
export type SourceBookmarkTarget =
  | { readonly pageId: string; readonly left: number; readonly top: number }
  | SourceElement;

/**
 * @param dest - Dest element.
 * @param name - Coordinate or identity name.
 * @returns Its value in either written form.
 */
function destinationValue(dest: SourceElement, name: string): string | undefined {
  return name === "Type" || name === "PageID"
    ? dest.attributes.get(name)?.value.trim()
    : sourceDestinationValue(dest, name);
}

/** Attributes that identify a destination; other attributes do not distinguish jump targets. */
const destinationAttributes = ["Type", "PageID", "Left", "Top", "Right", "Bottom", "Zoom"];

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
 * Writes each listed drawing's click jump to a bookmark as an explicit destination. A jump is rewritten when it names
 * the bookmark or points at the bookmark's destination before the change, so links already written as destinations
 * follow the bookmark when it moves; jumps elsewhere stay as they are.
 * @param base - Graph before the bookmark change.
 * @param documentPath - Owning Document.
 * @param links - Candidate drawings and the bookmark each links to.
 * @param previous - Destinations of the Document's bookmarks before the change, by name.
 * @param next - Destinations after the change, by name; absent names keep their jumps.
 * @param pages - Edits per package entry, applied by the caller.
 */
export function retargetSourceBookmarkLinks(
  base: SourceBase,
  documentPath: string,
  links: readonly OFDBookmarkLink[],
  previous: ReadonlyMap<string, SourceElement>,
  next: ReadonlyMap<string, SourceBookmarkTarget>,
  pages: Map<string, SourceEdit[]>
): void {
  if (!Array.isArray(links) || links.length > 100_000) {
    throw new OFDSourceError("Invalid bookmark links.");
  }
  const rewritten = new Set<SourceElement>();
  for (const link of links) {
    const entry = typeof link?.key === "string" ? base.objects.get(link.key) : undefined;

    if (
      !entry ||
      typeof link.bookmark !== "string" ||
      !["TextObject", "ImageObject"].includes(entry.object.kind) ||
      entry.object.documentPath !== documentPath
    ) {
      throw new OFDSourceError(
        "Bookmark links require text or image drawings of the same Document."
      );
    }

    const target = next.get(link.bookmark);
    const before = previous.get(link.bookmark);

    if (!target) {
      continue;
    }

    const actions = sourceChild(entry.element, "Actions");

    for (const action of actions ? sourceChildren(actions, "Action") : []) {
      const jump = sourceChild(action, "Goto");
      const current = jump?.children[0];

      if (action.attributes.get("Event")?.value !== "CLICK" || !current || rewritten.has(current)) {
        continue;
      }

      const named =
        current.localName === "Bookmark" && current.attributes.get("Name")?.value === link.bookmark;

      if (!named && !(current.localName === "Dest" && before && sameDestination(current, before))) {
        continue;
      }

      const prefix = current.name.includes(":") ? current.name.split(":")[0] + ":" : "";
      const value = destinationXml(prefix, target);
      const text = base.xml.get(entry.object.pagePath)!.text;
      rewritten.add(current);

      if (text.slice(current.outerStart, current.outerEnd) === value) {
        continue;
      }

      const edits = pages.get(entry.object.pagePath) ?? [];
      edits.push({ start: current.outerStart, end: current.outerEnd, value });
      pages.set(entry.object.pagePath, edits);
    }
  }
}

/**
 * Keeps jumps to removed bookmarks working: a `Goto` that names a removed bookmark, in the Document (its open
 * actions and outline) or on one of its pages, is written as the destination the bookmark had, instead of being
 * left pointing at nothing.
 * @param base - Graph before the bookmark change.
 * @param documentPath - Owning Document.
 * @param removed - Destinations of the bookmarks the change removes, by name.
 * @param pages - Edits per package entry, applied by the caller.
 */
export function releaseRemovedBookmarkJumps(
  base: SourceBase,
  documentPath: string,
  removed: ReadonlyMap<string, SourceElement>,
  pages: Map<string, SourceEdit[]>
): void {
  if (!removed.size) {
    return;
  }
  const paths = [
    documentPath,
    ...base.pages.filter(page => page.documentPath === documentPath).map(page => page.path)
  ];
  for (const path of paths) {
    const xml = base.xml.get(path);
    if (!xml) {
      continue;
    }

    const visit = (node: SourceElement): void => {
      const bookmark = node.localName === "Goto" ? sourceChild(node, "Bookmark") : undefined;
      const target = bookmark && removed.get(bookmark.attributes.get("Name")?.value ?? "");

      if (bookmark && target) {
        const prefix = bookmark.name.includes(":") ? bookmark.name.split(":")[0] + ":" : "";
        const edits = pages.get(path) ?? [];
        edits.push({
          start: bookmark.outerStart,
          end: bookmark.outerEnd,
          value: destinationXml(prefix, target)
        });
        pages.set(path, edits);
        return;
      }

      node.children.forEach(visit);
    };
    visit(xml.root);
  }
}

/**
 * Compares two destinations by the attributes that decide where a jump lands.
 * @param left - One Dest element.
 * @param right - Another Dest element.
 * @returns Whether both land at the same place.
 */
function sameDestination(left: SourceElement, right: SourceElement): boolean {
  return destinationAttributes.every(name => {
    const a = destinationValue(left, name);
    const b = destinationValue(right, name);
    return a === b || (a !== undefined && b !== undefined && a !== "" && Number(a) === Number(b));
  });
}

/**
 * Serializes a destination in the namespace prefix of the page that holds the jump.
 * @param prefix - Page namespace prefix including its colon, or empty.
 * @param target - Destination to write.
 * @returns Dest element XML.
 */
function destinationXml(prefix: string, target: SourceBookmarkTarget): string {
  if ("pageId" in target) {
    return `<${prefix}Dest Type="XYZ" PageID="${target.pageId}" Left="${target.left}" Top="${target.top}"/>`;
  }
  const attributes = destinationAttributes.flatMap(name => {
    const value = destinationValue(target, name);
    return value === undefined ? [] : [` ${name}="${attribute(value)}"`];
  });
  return `<${prefix}Dest${attributes.join("")}/>`;
}
