import {
  copySourceBoundary,
  parseSourceBoundary,
  formatSourceBoundary,
  sameSourceBoundary
} from "../model/boundary";
import type { SourceBase } from "../model/types";
import type { OFDBox } from "../../model/types";
import { OFDSourceError } from "../error";
import { editableSourceDocument } from "../structure/documents";
import { applySourceEdits } from "../xml/edits";
import { ofdNamespace, sourceChild } from "../xml/parse";
import type { SourceEdit, SourceElement } from "../xml/types";
import { writeSourceContentBox } from "./content-box";
import { inheritsSourcePaper, readSourcePageArea } from "./read";
import type { OFDSetPageAreaChange } from "./types";

/**
 * Writes the page's PhysicalBox and records its content box apart, removing any ContentBox from the page: readers such
 * as WPS draw only inside ContentBox, which would hide margins, headers and footers.
 * @param base - Current private archive graph.
 * @param change - Complete validated page geometry intent.
 * @param entries - Transaction-owned archive entries.
 */
export function setSourcePageArea(
  base: SourceBase,
  change: OFDSetPageAreaChange,
  entries: Map<string, Uint8Array>
): void {
  const page = base.pages.find(page => page.path === change.pagePath);
  if (!page) {
    throw new OFDSourceError("Unknown physical page.");
  }

  editableSourceDocument(base, page.documentPath);
  const physical = copySourceBoundary(change.physicalBox);
  const content = copySourceBoundary(change.contentBox);

  if (
    physical.width <= 0 ||
    physical.height <= 0 ||
    content.width <= 0 ||
    content.height <= 0 ||
    content.x < physical.x ||
    content.y < physical.y ||
    content.x + content.width > physical.x + physical.width + 1e-8 ||
    content.y + content.height > physical.y + physical.height + 1e-8
  ) {
    throw new OFDSourceError("Page content must fit inside positive paper dimensions.");
  }
  // An assignment of the page's current geometry changes nothing, not even where the content box is kept.
  const current = readSourcePageArea(base, page.path);

  if (
    current &&
    sameSourceBoundary(current.physicalBox, physical) &&
    current.contentBox &&
    sameSourceBoundary(current.contentBox, content)
  ) {
    return;
  }

  const xml = base.xml.get(page.path)!;
  const root = xml.root;
  const area = sourceChild(root, "Area");
  const prefix = root.name.includes(":") ? root.name.split(":")[0] + ":" : "";
  const edits: SourceEdit[] = [];
  const box = `<${prefix}PhysicalBox>${[physical.x, physical.y, physical.width, physical.height].join(" ")}</${prefix}PhysicalBox>`;

  if (!area) {
    // A page keeps inheriting a plain paper box equal to its own (GB/T 42133 6.2.3 b); its content box is recorded apart.
    if (!inheritsSourcePaper(base, page.path, physical)) {
      edits.push(pageAreaInsertion(root, `<${prefix}Area>${box}</${prefix}Area>`));
    }
  } else if (dropsArea(base, page.path, area, physical)) {
    edits.push({ start: area.outerStart, end: area.outerEnd, value: "" });
  } else if (area.selfClosing) {
    edits.push({ start: area.insertAt, end: area.outerEnd, value: `>${box}</${area.name}>` });
  } else {
    const node = sourceChild(area, "PhysicalBox");

    if (node) {
      if (node.children.length || node.textRanges.length !== 1) {
        throw new OFDSourceError("Extended page geometry requires a dedicated adapter.");
      }
      const before = parseSourceBoundary(node.text.trim());
      if (!sameSourceBoundary(before, physical)) {
        edits.push({
          start: node.contentAt,
          end: node.closeAt,
          value: formatSourceBoundary(node.text, before, physical)
        });
      }
    } else {
      const position = followingPageAreaChild(area, "PhysicalBox")?.outerStart ?? area.closeAt;
      edits.push({ start: position, end: position, value: box });
    }

    const content = sourceChild(area, "ContentBox");

    if (content) {
      edits.push({ start: content.outerStart, end: content.outerEnd, value: "" });
    }
  }

  writeSourceContentBox(base, page.documentPath, page.id, content, entries);

  if (edits.length) {
    entries.set(page.path, new TextEncoder().encode(applySourceEdits(xml.text, edits)));
  }
}

/**
 * Finds the next known child while retaining the standard area sequence.
 * @param area - Existing page-area node.
 * @param name - Newly inserted standard rectangle.
 * @returns Following standard node, when present.
 */
function followingPageAreaChild(area: SourceElement, name: string): SourceElement | undefined {
  const order = ["PhysicalBox", "ApplicationBox", "ContentBox", "BleedBox"];
  return area.children.find(
    child =>
      child.namespace === ofdNamespace && order.indexOf(child.localName) > order.indexOf(name)
  );
}

/**
 * Places a new Area in a page that has none.
 * @param root - Page root.
 * @param value - Serialized standard Area in the page's namespace.
 * @returns Edit that inserts the area at the position required by the native page sequence.
 */
export function pageAreaInsertion(root: SourceElement, value: string): SourceEdit {
  if (root.selfClosing) return { start: root.insertAt, end: root.outerEnd, value: `>${value}</${root.name}>` };
  // Template and PageRes precede Area, while Content and Actions follow it.
  const position = root.children.find(child => child.namespace === ofdNamespace
    && ["Content", "Actions"].includes(child.localName))?.outerStart ?? root.closeAt;
  return { start: position, end: position, value };
}

/**
 * Decides whether changing the paper back to the plain inherited one drops the page's own area (GB/T 42133 6.2.3 b),
 * such as the copy a page inserted after a landscape page took. An area whose paper stays, or that holds more than a
 * paper box and a content box, is kept as the file has it.
 * @param base - Current source graph.
 * @param pagePath - Page entry.
 * @param area - Its own `Area`.
 * @param physical - New paper.
 * @returns Whether the area is removed instead of rewritten.
 */
function dropsArea(
  base: SourceBase,
  pagePath: string,
  area: SourceElement,
  physical: OFDBox
): boolean {
  const node = sourceChild(area, "PhysicalBox");
  if (!node || node.children.length || node.textRanges.length !== 1 || area.attributes.size) {
    return false;
  }
  if (
    !area.children.every(
      child =>
        child.namespace === ofdNamespace && ["PhysicalBox", "ContentBox"].includes(child.localName)
    )
  ) {
    return false;
  }
  return (
    !sameSourceBoundary(parseSourceBoundary(node.text.trim()), physical) &&
    inheritsSourcePaper(base, pagePath, physical)
  );
}
