import type { Element } from "@xmldom/xmldom";
import { copyWorkbookNamedViews, formatWorkbookRange, maximumWorkbookNamedViews, type WorkbookAutoFilter,
  type WorkbookNamedSheetView, type WorkbookNamedViewFilter } from "@quirekit/workbook";
import { relationshipsPath } from "../../../opc/relationships";
import { readXlsxRevisionGuid, xlsxFilterUidNs, xlsxTableColumnUidNs } from "../../../opc/revision";
import { hasKnownAttributes } from "../../../opc/shape";
import type { PackageRelationship } from "../../../opc/types";
import { child, children, parsePart, readIndex, rootOf, spreadNs } from "../../../opc/xml";
import { readXlsxDifferential } from "../../../styles/differential";
import type { XlsxSourceTable } from "../../../table/types";
import { readXlsxAutoFilter } from "../../filters/read";
import type { XlsxFilterReadContext } from "../../filters/types";
import type { XlsxNamedViewFilterOwner } from "./types";
import { readXlsxNamedViewSort } from "./sort";
import { readXlsxNamedViewColumn, unsupportedXlsxNamedView as unsupported, xlsxNamedViewNs, xlsxNamedViewRelationship } from "./xml";

/** @param root - Native filter owner. @returns Its optional revision identity. */
function filterUid(root: Element): string | undefined {
  return readXlsxRevisionGuid(child(root, "autoFilter")?.getAttributeNS(xlsxFilterUidNs, "uid"));
}

/** @param parts - Source workbook. @param root - Worksheet XML. @param filter - Decoded worksheet filter.
 * @param tables - Native table definitions owned by the same worksheet. @returns Candidates for saved filter reconciliation. */
function filterOwners(parts: Readonly<Record<string, Uint8Array>>, root: Element, filter: WorkbookAutoFilter | undefined,
  tables: readonly XlsxSourceTable[]): readonly XlsxNamedViewFilterOwner[] {
  const owners: XlsxNamedViewFilterOwner[] = [];
  if (filter && !filter.advanced) owners.push({ serial: 0, uid: filterUid(root), range: filter.range });
  for (const { id, path, layout } of tables) {
    if (!layout.filter || !layout.id) continue;
    const table = rootOf(parsePart(parts[path], path), spreadNs, "table");
    const fields = child(table, "tableColumns");
    owners.push({ serial: id, tableId: layout.id, uid: filterUid(table), range: layout.filter.value.range,
      columnUids: fields && children(fields, "tableColumn").map(node => readXlsxRevisionGuid(node.getAttributeNS(xlsxTableColumnUidNs, "uid"))) });
  }
  return owners;
}

/** @param node - Named view scope XML. @param owners - Local workbook filter owners.
 * @param context - Source style and date semantics. @returns The complete override for the reconciled source filter. */
function readFilter(node: Element, owners: readonly XlsxNamedViewFilterOwner[], context: XlsxFilterReadContext): WorkbookNamedViewFilter {
  const uid = readXlsxRevisionGuid(node.getAttribute("filterId"));
  const serial = readIndex(node, "tableId") ?? 0;
  const matched = owners.filter(owner => owner.uid === uid && uid !== undefined);
  const owner = matched.length === 1 ? matched[0] : matched.length === 0 ? owners.find(owner => owner.serial === serial) : undefined;
  if (!uid || !owner || !hasKnownAttributes(node, ["filterId", "ref", "tableId"])
    || node.hasAttribute("tableId") && readIndex(node, "tableId") === undefined) throw unsupported();
  const { range, tableId } = owner;
  const document = node.ownerDocument!;
  const parent = document.createElementNS(spreadNs, "worksheet");
  const native = document.createElementNS(spreadNs, "autoFilter");
  native.setAttribute("ref", formatWorkbookRange(range));
  parent.appendChild(native);
  const differentials: Array<ReturnType<typeof readXlsxDifferential>> = [];
  const entries = children(node);
  const sorts = entries.filter(entry => entry.namespaceURI === xlsxNamedViewNs && entry.localName === "sortRules");
  if (sorts.length > 1 || sorts[0] && sorts[0] !== entries.at(-1)) throw unsupported();
  for (const entry of entries) {
    if (entry === sorts[0]) continue;
    if (entry.namespaceURI !== xlsxNamedViewNs || entry.localName !== "columnFilter"
      || !hasKnownAttributes(entry, ["colId", "id"])) throw unsupported();
    const index = readXlsxNamedViewColumn(entry, owner);
    const records = children(entry);
    const criteria = records.filter(member => member.namespaceURI === xlsxNamedViewNs && member.localName === "filter");
    const dxfs = records.filter(member => member.namespaceURI === xlsxNamedViewNs && member.localName === "dxf");
    if (criteria.length > 1 || dxfs.length > 1 || records.length !== criteria.length + dxfs.length) throw unsupported();
    const source = criteria[0];
    if (!source) {
      if (dxfs.length) throw unsupported();
      continue;
    }
    if (!hasKnownAttributes(source, ["colId", "hiddenButton", "showButton"])
      || source.hasAttribute("hiddenButton") || source.hasAttribute("showButton")) throw unsupported();
    const column = document.createElementNS(spreadNs, "filterColumn");
    column.setAttribute("colId", String(index));
    for (const element of children(source)) column.appendChild(element.cloneNode(true));
    const color = child(column, "colorFilter");
    const dxf = dxfs[0];
    if (Boolean(color) !== Boolean(dxf)) throw unsupported();
    if (color && dxf) {
      const style = readXlsxDifferential(dxf, context.resolveColor, xlsxNamedViewNs);
      if (!style) throw unsupported();
      color.setAttribute("dxfId", String(differentials.push(style) - 1));
    }
    native.appendChild(column);
  }
  const { columns } = readXlsxAutoFilter(parent, range.sheetId, false, { ...context, differentials })!;
  const sort = sorts[0] && readXlsxNamedViewSort(sorts[0], owner, context);
  return { tableId, range, columns, ...(sort && { sort }) };
}

/** @param parts - Source package. @param relations - Implicit worksheet relationships.
 * @param worksheet - Main worksheet part. @param ordinary - Parsed worksheet filter. @param tables - Native tables of the sheet.
 * @param context - Source styles and calendar. @returns Owned definition part and validated named views. */
export function readXlsxNamedViews(parts: Readonly<Record<string, Uint8Array>>, relations: ReadonlyMap<string, PackageRelationship> | undefined,
  worksheet: Element, ordinary: WorkbookAutoFilter | undefined, tables: readonly XlsxSourceTable[], context: XlsxFilterReadContext):
  { readonly relationshipId: string; readonly path: string; readonly views: readonly WorkbookNamedSheetView[] } | undefined {
  const related = [...(relations?.values() ?? [])].filter(relation => relation.type === xlsxNamedViewRelationship);
  if (!related.length) return;
  const [{ path, id: relationshipId }] = related as [PackageRelationship, ...PackageRelationship[]];
  if (related.length !== 1 || !path || !parts[path] || parts[relationshipsPath(path)]) throw unsupported();
  const root = rootOf(parsePart(parts[path], path), xlsxNamedViewNs, "namedSheetViews");
  const nodes = children(root);
  if (!nodes.length || nodes.length > maximumWorkbookNamedViews || !hasKnownAttributes(root, [])) throw unsupported();
  const owners = filterOwners(parts, worksheet, ordinary, tables);
  const views = copyWorkbookNamedViews(nodes.map(view => {
    if (view.namespaceURI !== xlsxNamedViewNs || view.localName !== "namedSheetView" || !hasKnownAttributes(view, ["name", "id"])) throw unsupported();
    const id = readXlsxRevisionGuid(view.getAttribute("id"));
    if (!id) throw unsupported();
    const filters = children(view).map(scope => {
      if (scope.namespaceURI !== xlsxNamedViewNs || scope.localName !== "nsvFilter") throw unsupported();
      return readFilter(scope, owners, context);
    });
    return { id, name: view.getAttribute("name") ?? "", filters };
  }))!;
  return { relationshipId, path, views };
}
