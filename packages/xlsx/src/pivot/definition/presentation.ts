import type { Element } from "@xmldom/xmldom";
import { workbookPivotAxisFieldRef, workbookPivotValuesAxis, type WorkbookPivotLayout,
  type WorkbookPivotReportPresentation, type WorkbookPivotResultCaption } from "@quirekit/workbook";
import { child, readIndex } from "../../opc/xml";
import { decodeXlsxText, encodeXlsxText } from "../../worksheet/text";
import type { XlsxPivotCache } from "../types";
import { pivotMembers } from "../xml";
import { readXlsxPivotFlag } from "./extension";

/** @param root - Native definition. @param flag - Enable switch. @param caption - Replacement attribute.
 * @param fallback - Default switch. @returns An independent non-default replacement setting. */
function readCaption(root: Element, flag: string, caption: string, fallback: boolean): WorkbookPivotResultCaption | undefined {
  const enabled = readXlsxPivotFlag(root, flag) ?? fallback;
  const text = decodeXlsxText(root.getAttribute(caption) ?? "");
  if (enabled !== fallback || text) return { enabled, text };
}

/** @param root - Native definition. @param layout - Native fields and measure positions.
 * @param cache - Source field and derived group identities. @param blankFields - Fields flagged for blank rows.
 * @returns Report settings in stable workbook field coordinates. */
export function readXlsxPivotPresentation(root: Element, layout: WorkbookPivotLayout, cache: XlsxPivotCache,
  blankFields: ReadonlySet<number>): WorkbookPivotReportPresentation | undefined {
  const empty = readCaption(root, "showMissing", "missingCaption", true);
  const error = readCaption(root, "showError", "errorCaption", false);
  let blankRows: WorkbookPivotReportPresentation["blankRows"];
  if (blankFields.size) {
    const ordinaryFields = cache.shared.map((_, field) => field).filter(field => !cache.calculatedFields.has(field));
    const { rowFields } = layout;
    const placement = workbookPivotValuesAxis(layout);
    const leafWidth = rowFields.length + Number(layout.values.length > 1 && placement.axis === "row" && placement.position < rowFields.length);
    // WPS stamps every ordinary field, while an individual Excel setting can add a separator after a leaf row.
    const hasLeafSeparator = pivotMembers(child(root, "rowItems"), "i").some(item => item.getAttribute("t") === "blank"
      && (readIndex(item, "r") ?? 0) + pivotMembers(item, "x").length >= leafWidth);
    if (blankFields.size === ordinaryFields.length && !hasLeafSeparator) blankRows = true;
    else {
      const selected = rowFields.filter(field => blankFields.has(field));
      blankRows = selected.map(field => workbookPivotAxisFieldRef(field, cache.dateFields.get(field), cache.memberFields.get(field)));
    }
  }
  if (blankRows || empty || error) return { blankRows, empty, error };
}

/** @param caption - Authored literal. @returns SpreadsheetML attribute text without XML whitespace normalization. */
function captionValue(caption: WorkbookPivotResultCaption | undefined): string | undefined {
  return caption?.text ? encodeXlsxText(caption.text).replace(/[\t\n]/gu, value => value === "\t" ? "_x0009_" : "_x000A_") : undefined;
}

/** @param presentation - Validated report settings. @returns Standard native result display attributes. */
export function xlsxPivotPresentationAttributes(presentation: WorkbookPivotReportPresentation | undefined) {
  return { showMissing: presentation?.empty?.enabled === false ? false : undefined, missingCaption: captionValue(presentation?.empty),
    showError: presentation?.error?.enabled || undefined, errorCaption: captionValue(presentation?.error) };
}
