import type { Element } from "@xmldom/xmldom";
import { formatWorkbookColumn, mapWorkbookNameReferences, parseWorkbookRange, workbookRows, type WorkbookDefinedName,
  type WorkbookRange, type WorkbookWorksheetIdentity } from "@quirekit/workbook";
import { hasKnownAttributes } from "../../opc/shape";
import { children, readIndex, spreadNs } from "../../opc/xml";
import { isFilterDatabaseName } from "./filter";
import { isPrintName } from "./print";

/** @param node - Native name with a relative single-cell target. @param owner - Current sheet.
 * @param anchor - First region's top-left offset from A1. @returns Mixed A1 reference in this sheet, if representable. */
function relativeName(node: Element, owner: WorkbookWorksheetIdentity, anchor: WorkbookRange): string | undefined {
  if (node.namespaceURI !== spreadNs || children(node).length || !hasKnownAttributes(node, ["name", "localSheetId", "comment", "hidden"])) return;
  const match = /^=?('(?:[^']|'')*'|[^'!\[\]:]+)!(\$?)([A-Z]{1,3})(\$?)([1-9]\d{0,6})$/iu.exec(node.textContent?.trim() ?? "");
  if (!match) return;
  const [, qualifier, columnLock, column, rowLock, row] = match;
  const name = qualifier!.startsWith("'") ? qualifier!.slice(1, -1).replaceAll("''", "'") : qualifier!;
  if (name.toUpperCase() !== owner.name.toUpperCase()) return;
  const origin = parseWorkbookRange(owner.id, column! + row);
  const targetRow = origin.startRow + (rowLock ? 0 : anchor.startRow);
  const targetColumn = origin.startColumn + (columnLock ? 0 : anchor.startColumn);
  if (targetRow >= workbookRows) return;
  return columnLock + formatWorkbookColumn(targetColumn) + rowLock + (targetRow + 1);
}

/** @param nodes - Names from the original directory. @param directory - Sheet positions.
 * @param known - Names already available in the calculation projection. @returns A resolver for preview-only source names. */
export function createXlsxConditionalNameResolver(nodes: readonly Element[], directory: readonly WorkbookWorksheetIdentity[],
  known: readonly WorkbookDefinedName[]) {
  const knownIds = new Set(known.map(({ id }) => id));
  const sheetByName = new Map(directory.map(sheet => [sheet.name.toUpperCase(), sheet]));
  const scopes = new Map<string | undefined, Map<string, Element | null>>();
  const projected = new Set<Element>();
  for (const [index, node] of nodes.entries()) {
    if (isFilterDatabaseName(node) || isPrintName(node)) continue;
    const scope = readIndex(node, "localSheetId");
    const id = scope === undefined ? undefined : directory[scope]?.id;
    const name = node.getAttribute("name")?.toUpperCase();
    if (!name || node.hasAttribute("localSheetId") && !id) continue;
    const entries = scopes.get(id) ?? new Map<string, Element | null>();
    entries.set(name, entries.has(name) ? null : node);
    scopes.set(id, entries);
    if (knownIds.has("xlsx-defined-name-" + index)) projected.add(node);
  }

  /** @param formula - Native formula at the source anchor. @param owner - Owning worksheet.
   * @param anchor - Original first region. @returns Executable predicate, or undefined for an unsupported name. */
  return (formula: string, owner: WorkbookWorksheetIdentity, anchor: WorkbookRange): string | undefined => {
    let supported = true;
    const mapped = mapWorkbookNameReferences(formula, ref => {
      const scope = ref.qualifier ? sheetByName.get(ref.qualifier.toUpperCase()) : owner;
      const name = ref.name.toUpperCase();
      const local = scope && scopes.get(scope.id)?.get(name);
      const source = local === undefined && !ref.qualifier ? scopes.get(undefined)?.get(name) : local;
      if (source === undefined || source && projected.has(source)) return;
      if (source && local === source && scope?.id === owner.id) {
        const converted = relativeName(source, owner, anchor);
        if (converted) return converted;
      }
      supported = false;
      return undefined;
    });
    return supported ? mapped : undefined;
  };
}
