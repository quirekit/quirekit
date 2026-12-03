import type { Element } from "@xmldom/xmldom";
import { formatWorkbookColumn, formatWorkbookRange, workbookProgressColor, type WorkbookProgressValidationRule } from "@quirekit/workbook";
import { spreadNs } from "../../opc/xml";

/** @param worksheet - Native worksheet. @param before - Schema insertion point. @param progress - Current progress coverage.
 * @param differential - Shared number format for all percentage labels. @returns First unused conditional priority. */
export function writeXlsxProgressFormats(worksheet: Element, before: Element | null, progress: readonly WorkbookProgressValidationRule[], differential: number): number {
  const document = worksheet.ownerDocument!;
  let priority = 1;
  for (const { range, definition } of progress) {
    const group = document.createElementNS(spreadNs, "conditionalFormatting");
    group.setAttribute("sqref", formatWorkbookRange(range));

    // Percent display applies to current and future numeric cells without overriding their base cell format.
    const label = document.createElementNS(spreadNs, "cfRule");
    label.setAttribute("type", "expression");
    label.setAttribute("priority", String(priority++));
    label.setAttribute("dxfId", String(differential));
    const condition = document.createElementNS(spreadNs, "formula");
    const anchor = formatWorkbookColumn(range.startColumn) + (range.startRow + 1);
    condition.appendChild(document.createTextNode(`ISNUMBER(${anchor})`));
    label.appendChild(condition);
    group.appendChild(label);

    const visual = document.createElementNS(spreadNs, "cfRule");
    visual.setAttribute("type", "dataBar");
    visual.setAttribute("priority", String(priority++));
    const bar = document.createElementNS(spreadNs, "dataBar");
    bar.setAttribute("minLength", "0");
    bar.setAttribute("maxLength", "100");
    bar.setAttribute("showValue", "1");
    for (const value of ["0", "1"]) {
      const endpoint = document.createElementNS(spreadNs, "cfvo");
      endpoint.setAttribute("type", "num");
      endpoint.setAttribute("val", value);
      bar.appendChild(endpoint);
    }
    const fill = document.createElementNS(spreadNs, "color");
    fill.setAttribute("rgb", "FF" + (definition.color ?? workbookProgressColor).slice(1));
    bar.appendChild(fill);
    visual.appendChild(bar);
    group.appendChild(visual);
    worksheet.insertBefore(group, before);
  }
  return priority;
}
