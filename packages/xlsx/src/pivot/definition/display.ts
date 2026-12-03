import type { Element } from "@xmldom/xmldom";
import { workbookPivotDisplayNumberFormat, type WorkbookPivotDisplay, type WorkbookPivotMeasure } from "@quirekit/workbook";
import { hasKnownAttributes, hasKnownChildren } from "../../opc/shape";
import { child, readIndex } from "../../opc/xml";
import { pivotAttributes, pivotChild } from "../xml";
import type { XlsxPivotCache } from "../types";

const fieldDisplayNamespace = "http://schemas.microsoft.com/office/spreadsheetml/2009/9/main";
const fieldDisplayUri = "{E15A36E0-9728-4E99-A89B-3F7291B0FE68}";

/** @param node - Native summary field. @returns Recognized worksheet value calculation, if relative. */
export function readXlsxPivotDisplay(node: Element): WorkbookPivotDisplay | undefined {
  const showAs = node.getAttribute("showDataAs") || undefined;
  const extensions = child(node, "extLst");
  const base = node.getAttribute("baseField");
  const item = node.getAttribute("baseItem");
  const numberFormat = node.getAttribute("numFmtId");
  /** @returns Error used for source files with an unsupported native display contract. */
  function unsupported(): Error { return new Error("数据透视表含未支持的值显示方式、基准字段或数值格式。"); }
  if (item && item !== "0" || !hasKnownChildren(node, ["extLst"])) throw unsupported();

  let display: WorkbookPivotDisplay | undefined;
  if (extensions) {
    const extension = child(extensions, "ext");
    const field = extension && child(extension, "dataField");
    if (showAs || !extension || !field || extension.getAttribute("uri")?.toUpperCase() !== fieldDisplayUri
      || !hasKnownAttributes(extensions, []) || !hasKnownChildren(extensions, ["ext"])
      || !hasKnownAttributes(extension, ["uri"])
      || !hasKnownChildren(extension, ["dataField"], extension.namespaceURI, { dataField: fieldDisplayNamespace })
      || !hasKnownAttributes(field, ["pivotShowAs"]) || !hasKnownChildren(field, [])) throw unsupported();
    const mode = field.getAttribute("pivotShowAs");
    if (mode === "percentOfParent") {
      const baseField = readIndex(node, "baseField");
      if (baseField === undefined) throw unsupported();
      display = { mode, baseField };
    } else if (mode === "percentOfParentRow" || mode === "percentOfParentCol") display = { mode };
    else throw unsupported();
  } else {
    switch (showAs) {
      case undefined:
      case "normal": break;
      case "percentOfRow":
      case "percentOfCol":
      case "percentOfTotal":
      case "index": display = { mode: showAs }; break;
      default: throw unsupported();
    }
  }
  if (display?.mode !== "percentOfParent" && base && base !== "0" && base !== "-1") throw unsupported();
  if (numberFormat && numberFormat !== "0" && !(numberFormat === "10" && workbookPivotDisplayNumberFormat(display))) throw unsupported();
  return display;
}

/** @param node - Native data field. @param display - Validated mode with its expanded axis identity. */
export function writeXlsxPivotDisplay(node: Element, display: WorkbookPivotDisplay | undefined): void {
  if (!display) return;
  const { mode } = display;
  // WPS carries the explicit default base through refresh for modes without a selectable base.
  pivotAttributes(node, { baseField: mode === "percentOfParent" ? display.baseField : 0, baseItem: 0,
    numFmtId: workbookPivotDisplayNumberFormat(display) ? 10 : undefined });
  if (mode === "percentOfParent" || mode === "percentOfParentRow" || mode === "percentOfParentCol") {
    const extensions = pivotChild(node, "extLst");
    const extension = pivotChild(extensions, "ext", { uri: fieldDisplayUri });
    const field = node.ownerDocument!.createElementNS(fieldDisplayNamespace, "x14:dataField");
    pivotAttributes(field, { pivotShowAs: mode });
    extension.appendChild(field);
  } else pivotAttributes(node, { showDataAs: mode });
}

/** @param measure - Imported value entry. @param axes - Native field indices in their original group order.
 * @param input - Origin of any synthetic group fields.
 * @returns Measure with a base field in the source column space. */
export function collapseXlsxPivotDisplay(measure: WorkbookPivotMeasure, axes: readonly (readonly number[])[], input: XlsxPivotCache): WorkbookPivotMeasure {
  const display = measure.display;
  if (display?.mode !== "percentOfParent") return measure;
  /** @param field - Native grouping field. @returns The original source column. */
  function source(field: number): number {
    return input.dateFields.get(field)?.sourceField ?? input.memberFields.get(field)?.sourceField ?? field;
  }
  const baseField = source(display.baseField);
  const axis = axes.find(axis => axis.includes(display.baseField));
  if (axis?.find(field => source(field) === baseField) !== display.baseField) {
    throw new Error("数据透视表的基准字段无法映射到一个可编辑的分组。");
  }
  return { ...measure, display: { ...display, baseField } };
}
