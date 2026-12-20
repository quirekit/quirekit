import { readArchivePageAreaDocuments } from "../archive-check/page-area/read";
import { archivePageAreaGaps, mostUsedArchivePageArea } from "../archive-check/page-area/selection";
import type { ArchivePageArea } from "../archive-check/page-area/types";
import type { SourceBase } from "../model/types";
import { pageAreaInsertion } from "../page/write";
import { sourceChildren } from "../xml/parse";
import type { SourceEdit, SourceElement } from "../xml/types";
import type { OFDArchiveStructureBlocker, OFDArchiveStructureChange } from "./types";

/**
 * Plans a simultaneous default change and its compensating page overrides in original coordinates.
 * @param base - Source graph before any archive modifications.
 * @returns Lexical edits, report evidence and original effective areas for verification.
 */
export function planArchivePageAreas(base: SourceBase) {
  const edits = new Map<string, SourceEdit[]>();
  const effectiveAreas = new Map<string, string>();
  const changes: OFDArchiveStructureChange[] = [];
  const blockers: OFDArchiveStructureBlocker[] = [];
  for (const document of readArchivePageAreaDocuments(base)) {
    const { declared } = document;
    const [common, duplicate] = sourceChildren(base.xml.get(document.path)!.root, "CommonData");
    const max = common && sourceChildren(common, "MaxUnitID");
    // A missing default is recoverable only when no physical page needs that value to resolve
    // its area. Never replace a malformed declaration or infer any box from the drawing extents.
    const anchor = !declared && common && !duplicate && !sourceChildren(common, "PageArea").length
      && max?.length === 1 && document.pages.every(page => page.own && page.template !== undefined)
      ? max[0] : undefined;
    const selected = mostUsedArchivePageArea(document, !!anchor);
    if (!selected) {
      for (const { path, note } of archivePageAreaGaps(document)) blockers.push({ clause: "6.2.3 a", path, message: note });
      continue;
    }
    if (anchor) {
      const value = serializeArea(selected, anchor.parent!, "PageArea");
      record(document.path, { start: anchor.outerEnd, end: anchor.outerEnd, value }, "6.2.3 a",
        "根据每页明确声明的区域补齐文档默认设置。");
    } else if (declared && selected.key !== declared.key) {
      const { element } = declared;
      const value = serializeArea(selected, element.parent!, "PageArea");
      record(document.path, { start: element.outerStart, end: element.outerEnd, value }, "6.2.3 a",
        "将使用最多的完整页面设置写入文档默认区域。");
    }
    for (const { effective, path, own, root, template } of document.pages) {
      const original = effective!;
      effectiveAreas.set(path, original.key);
      const inherited = template === null ? selected : template;
      // Pages that used the old document default need their exact old boxes before the new default can take effect.
      if (own === null && inherited?.key !== original.key) {
        record(path, pageAreaInsertion(root, serializeArea(original, root, "Area")), "6.2.3 a",
          "显式写入原先继承的完整页面设置，保留此页区域。");
      } else if (own && own.key === selected.key && inherited?.key === original.key) {
        record(path, { start: own.element.outerStart, end: own.element.outerEnd, value: "" }, "6.2.3 b",
          "省略能够等效继承的重复页面设置。");
      }
    }
  }
  return { edits, changes, blockers, effectiveAreas };

  /**
   * @param path - Document root or physical page receiving one area edit.
   * @param edit - Replacement in original XML coordinates.
   * @param clause - Reason for the adjustment.
   * @param message - Description for the archive report.
   */
  function record(path: string, edit: SourceEdit, clause: string, message: string): void {
    edits.set(path, [edit]);
    changes.push({ path, clause, message });
  }
}

/**
 * Checks the actual resulting XML against the effective settings that the original established.
 * @param candidate - Independently reopened, ordinary candidate graph.
 * @param expected - Original settings by page path.
 * @returns Located differences that prevent an archival declaration.
 */
export function verifyArchivePageAreaPreservation(candidate: SourceBase, expected: ReadonlyMap<string, string>): OFDArchiveStructureBlocker[] {
  const after = new Map<string, string | undefined>();
  for (const document of readArchivePageAreaDocuments(candidate)) {
    for (const page of document.pages) after.set(page.path, page.effective?.key);
  }
  const blockers: OFDArchiveStructureBlocker[] = [];
  for (const [path, key] of expected) {
    if (after.get(path) !== key) blockers.push({ clause: "6.2.3 a、b", path, message: "改写后无法证明页面区域与原文件等价。" });
  }
  return blockers;
}

/**
 * Copies validated numeric data into the destination namespace and standard box order.
 * @param area - Source area with only standard boxes.
 * @param parent - CommonData or Page in the destination.
 * @param name - Standard local name at the destination.
 * @returns Standard area markup with the original numeric tokens.
 */
export function serializeArea(area: ArchivePageArea, parent: SourceElement, name: "Area" | "PageArea"): string {
  const prefix = parent.name.slice(0, parent.name.length - parent.localName.length);
  const boxes = area.element.children.map(box => `<${prefix}${box.localName}>${box.text.trim()}</${prefix}${box.localName}>`).join("");
  return `<${prefix}${name}>${boxes}</${prefix}${name}>`;
}
