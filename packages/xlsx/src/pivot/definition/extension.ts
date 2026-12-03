import type { Element } from "@xmldom/xmldom";
import { hasKnownAttributes, hasKnownChildren } from "../../opc/shape";
import { child, isTrue } from "../../opc/xml";
import { pivotAttributes, pivotChild } from "../xml";

const excel2010Ns = "http://schemas.microsoft.com/office/spreadsheetml/2009/9/main";
const reportExtension = "{962EF5D1-5CA2-4C93-8EF4-DBF5C05439D2}";
const fieldExtension = "{2946ED86-A175-432A-8AC1-64E0C546D7DE}";

/** @param element - Pivot definition element. @param name - One optional native boolean.
 * @returns The declared boolean, or absence to inherit the default. */
export function readXlsxPivotFlag(element: Element, name: string): boolean | undefined {
  if (!element.hasAttribute(name)) return;
  const value = element.getAttribute(name);
  if (!["0", "1", "false", "true"].includes(value ?? "")) throw new Error("数据透视表含无效的布局设置。");
  return isTrue(value);
}

/** @param owner - Pivot table or field. @param uri - The Office extension identifier.
 * @param tag - Extension content name. @param known - Attributes represented in the workbook.
 * @returns Recognized extension content, if the part contains it. */
function readExtension(owner: Element, uri: string, tag: string, known: string[]): Element | undefined {
  const list = child(owner, "extLst");
  if (!list) return;
  const extension = child(list, "ext");
  const settings = extension && child(extension, tag);
  if (!extension || !settings || !hasKnownAttributes(list, []) || !hasKnownChildren(list, ["ext"])
    || extension.getAttribute("uri")?.toUpperCase() !== uri || !hasKnownAttributes(extension, ["uri"])
    || !hasKnownChildren(extension, [tag], extension.namespaceURI, { [tag]: excel2010Ns })
    || !hasKnownAttributes(settings, known) || !hasKnownChildren(settings, [])) {
    throw new Error("数据透视表使用了未支持的扩展。");
  }
  return settings;
}

/** @param owner - Pivot definition. @returns New-field default for label repetition. */
export function readXlsxPivotRepeatDefault(owner: Element): boolean | undefined {
  const settings = readExtension(owner, reportExtension, "pivotTableDefinition", ["hideValuesRow", "fillDownLabelsDefault"]);
  if (!settings) return;
  if (readXlsxPivotFlag(settings, "hideValuesRow") === false) throw new Error("数据透视表使用了未支持的数值标题选项。");
  return readXlsxPivotFlag(settings, "fillDownLabelsDefault");
}

/** @param owner - Native field. @returns Field-specific repetition, if declared. */
export function readXlsxPivotFieldRepeat(owner: Element): boolean | undefined {
  const settings = readExtension(owner, fieldExtension, "pivotField", ["fillDownLabels"]);
  return settings && readXlsxPivotFlag(settings, "fillDownLabels");
}

/** @param owner - Standard pivot element. @param repeat - Repetition setting. @param field - Whether writing a field extension. */
export function writeXlsxPivotRepeat(owner: Element, repeat: boolean, field = false): void {
  const extension = pivotChild(pivotChild(owner, "extLst"), "ext", { uri: field ? fieldExtension : reportExtension });
  const settings = owner.ownerDocument!.createElementNS(excel2010Ns, "x14:" + (field ? "pivotField" : "pivotTableDefinition"));
  settings.setAttributeNS("http://www.w3.org/2000/xmlns/", "xmlns:x14", excel2010Ns);
  pivotAttributes(settings, { [field ? "fillDownLabels" : "fillDownLabelsDefault"]: repeat });
  extension.appendChild(settings);
}
