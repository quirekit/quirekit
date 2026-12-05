import type { Element } from "@xmldom/xmldom";
import { isWorkbookDefinedName, type WorkbookSourceTable, type WorkbookStructuredTableSorts } from "@quirekit/workbook";
import { isXlsxRevisionAttribute, xlsxFilterUidNs, xlsxTableColumnUidNs } from "../opc/revision";
import { hasKnownAttributes, hasKnownChildren } from "../opc/shape";
import { child, children, readIndex, spreadNs } from "../opc/xml";
import { decodeXlsxText } from "../worksheet/text";
import { isEmptyXlsxFilterExtension, wpsFilterNamespace } from "../worksheet/filters/rules";

// These formatting attributes describe passive style data. The package writer retains their exact bytes.
const styleFields = ["headerRowDxfId", "dataDxfId", "totalsRowDxfId", "headerRowBorderDxfId", "tableBorderDxfId",
  "totalsRowBorderDxfId", "headerRowCellStyle", "dataCellStyle", "totalsRowCellStyle"];

/** @param root - Native table. @param fields - Its ordered columns. @param width - Size of the represented rectangle.
 * @returns Valid unique headings for formula and header matching. */
export function readXlsxTableColumns(root: Element, fields: Element, width: number): readonly string[] | undefined {
  if (!isWorkbookDefinedName(root.getAttribute("displayName") ?? root.getAttribute("name") ?? "") || fields.namespaceURI !== spreadNs) return;
  const columns = children(fields);
  if (columns.length !== width || fields.hasAttribute("count") && readIndex(fields, "count") !== width) return;
  const names = new Set<string>(), ids = new Set<number>();
  const headers: string[] = [];
  for (const field of columns) {
    const id = readIndex(field, "id"), name = decodeXlsxText(field.getAttribute("name") ?? "");
    const folded = name.toUpperCase();
    if (field.namespaceURI !== spreadNs || field.localName !== "tableColumn" || !id || ids.has(id)
      || !name.trim() || name.length > 255 || names.has(folded)) return;
    names.add(folded);
    ids.add(id);
    headers.push(name);
  }
  return headers;
}

/** @param node - Native column criterion. @param names - Supported attributes. @param flags - Attributes with Boolean values.
 * @returns Whether this node can be rewritten without discarding any attributes. */
function filterAttributes(node: Element, names: readonly string[], flags: readonly string[] = []): boolean {
  return node.namespaceURI === spreadNs && hasKnownAttributes(node, [...names, ...flags])
    && flags.every(flag => !node.hasAttribute(flag) || ["0", "1", "false", "true"].includes(node.getAttribute(flag) ?? ""));
}

/** @param filter - Parsed table AutoFilter. @param managedSort - Whether the nested sort was decoded in full.
 * @returns Whether every child belongs to the native filter writer. */
function supportsTableFilter(filter: Element, managedSort: boolean): boolean {
  if (filter.namespaceURI !== spreadNs || Array.from(filter.attributes).some(attribute =>
    attribute.namespaceURI !== "http://www.w3.org/2000/xmlns/" && !isXlsxRevisionAttribute(attribute, xlsxFilterUidNs) && (attribute.namespaceURI
      ? attribute.namespaceURI !== wpsFilterNamespace || attribute.localName !== "filterBottomFollowUsedRange" || attribute.value !== "0"
      : attribute.name !== "ref"))) return false;
  return children(filter).every(column => {
    if (isEmptyXlsxFilterExtension(column)) return true;
    if (managedSort && column.localName === "sortState") return true;
    if (column.localName !== "filterColumn" || !filterAttributes(column, ["colId"], ["hiddenButton", "showButton"])) return false;
    const criteria = children(column);
    if (!criteria.length) return true;
    const node = criteria[0]!;
    // These conditions reach the writer only after the native filter reader validates the entire selection.
    if (["colorFilter", "dynamicFilter", "iconFilter", "AlternateContent"].includes(node.localName ?? "")) return true;
    if (criteria.length !== 1) return false;
    if (node.localName === "filters") {
      return filterAttributes(node, ["calendarType"], ["blank"]) && children(node).every(value => hasKnownChildren(value, [])
        && (value.localName === "filter" ? filterAttributes(value, ["val"])
          : value.localName === "dateGroupItem" && filterAttributes(value, ["dateTimeGrouping", "year", "month", "day"])));
    }
    if (node.localName === "customFilters") {
      return filterAttributes(node, [], ["and"]) && children(node).every(value =>
        value.localName === "customFilter" && filterAttributes(value, ["operator", "val"]) && hasKnownChildren(value, []));
    }
    return node.localName === "top10" && hasKnownChildren(node, [])
      && filterAttributes(node, ["val", "filterVal"], ["top", "percent"]);
  });
}

/** @param root - Table definition intact in the package. @param layout - Parsed ranges, headers and native filtering.
 * @param sorts - Fully decoded sort conditions by native owner.
 * @returns Whether the supported changes leave all of the table's active state valid. */
export function xlsxTableAllowsDataWrites(root: Element, layout: WorkbookSourceTable, sorts?: WorkbookStructuredTableSorts): boolean {
  if (!layout.columns || !hasKnownAttributes(root, ["id", "name", "displayName", "ref", "tableType",
    "headerRowCount", "totalsRowCount", "totalsRowShown", "insertRow", "insertRowShift", "published", ...styleFields], false, attribute => isXlsxRevisionAttribute(attribute, xlsxFilterUidNs))
    || (root.getAttribute("tableType") || "worksheet") !== "worksheet"
    || !hasKnownChildren(root, ["autoFilter", "tableColumns", "tableStyleInfo", ...(sorts?.table ? ["sortState"] : [])])) return false;
  const fields = child(root, "tableColumns")!;
  if (!hasKnownAttributes(fields, ["count"]) || children(fields).some(field =>
    !hasKnownAttributes(field, ["id", "name", "totalsRowLabel", "totalsRowFunction", ...styleFields], false,
      attribute => isXlsxRevisionAttribute(attribute, xlsxTableColumnUidNs))
    || !hasKnownChildren(field, ["calculatedColumnFormula", "totalsRowFormula"]) || children(field, "totalsRowFormula").length > 1)) return false;
  const filter = child(root, "autoFilter");
  if (filter && (!layout.filter || !supportsTableFilter(filter, Boolean(sorts?.filter)))) return false;
  const style = child(root, "tableStyleInfo");
  return !style || (hasKnownChildren(style, [])
    && hasKnownAttributes(style, ["name", "showFirstColumn", "showLastColumn", "showRowStripes", "showColumnStripes"]));
}
