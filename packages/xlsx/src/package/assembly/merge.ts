import type { Element } from "@xmldom/xmldom";
import { copyWorkbookMergeRecipe, sameWorkbookMergeRecipe, type WorkbookMergeRecipe, type WorkbookWorksheetIdentity } from "@quirekit/workbook";
import { hasKnownAttributes, hasKnownChildren } from "../../opc/shape";
import { child, children, relationshipNs, spreadNs } from "../../opc/xml";

const namespace = "urn:quirekit:spreadsheet:merge-recipes:1";

/** @param node - Member of the workbook extension list. @returns Whether this codec owns it. */
export function isXlsxMergeRecipeExtension(node: Element): boolean {
  const body = child(node, "recipes");
  return node.namespaceURI === spreadNs && node.localName === "ext" && node.getAttribute("uri") === namespace
    && hasKnownAttributes(node, ["uri"]) && hasKnownChildren(node, ["recipes"], namespace)
    && Boolean(body && hasKnownAttributes(body, []) && !children(body).length);
}

/** @param workbook - Original sheet directory and extension list. @param directory - Resolved XLSX worksheet identities.
 * @returns Safe associations for existing result sheets. Malformed or stale settings leave the native data accessible. */
export function readXlsxMergeRecipes(workbook: Element, directory: readonly WorkbookWorksheetIdentity[]): readonly WorkbookMergeRecipe[] {
  const group = child(workbook, "extLst");
  const records = group ? children(group).filter(isXlsxMergeRecipeExtension) : [];
  if (records.length !== 1) return [];
  const body = child(records[0]!, "recipes")!;
  const sheets = new Set(directory.map(({ id }) => id));
  const entries: WorkbookMergeRecipe[] = [], seen = new Set<string>();
  try {
    const decoded: unknown = JSON.parse(body.textContent ?? "");
    if (!Array.isArray(decoded) || decoded.length > sheets.size) return [];
    for (const value of decoded) {
      try {
        const recipe = copyWorkbookMergeRecipe(value, sheets);
        if (seen.has(recipe.output.sheetId)) return [];
        seen.add(recipe.output.sheetId);
        entries.push(recipe);
      } catch { /* A prior producer may have removed a worksheet that this recipe used. */ }
    }
  } catch { return []; }
  return entries;
}

/** @param before - Imported workbook settings. @param after - Current settings in session coordinates.
 * @returns Whether the workbook extension can be kept byte-for-byte. */
export function sameXlsxMergeRecipes(before: readonly WorkbookMergeRecipe[] = [], after: readonly WorkbookMergeRecipe[] = []): boolean {
  return before.length === after.length && before.every((entry, index) => sameWorkbookMergeRecipe(entry, after[index]));
}

/** @param workbook - Staged native workbook. @param directory - Session IDs in file order.
 * @param recipes - Current settings in session coordinates. */
export function writeXlsxMergeRecipes(workbook: Element, directory: readonly WorkbookWorksheetIdentity[],
  recipes: readonly WorkbookMergeRecipe[]): void {
  let group = child(workbook, "extLst");
  if (group) for (const earlier of children(group).filter(isXlsxMergeRecipeExtension)) group.removeChild(earlier);
  if (!recipes.length) {
    if (group && !children(group).length) workbook.removeChild(group);
    return;
  }

  // Bind configuration to the IDs in the written XLSX directory, including newly allocated numeric sheet IDs.
  const worksheets = children(child(workbook, "sheets")!, "sheet");
  const ids = new Map(directory.map(({ id }, index) => {
    const sheet = worksheets[index]!;
    return [id, sheet.getAttribute("sheetId") || sheet.getAttributeNS(relationshipNs, "id")!];
  }));
  /** @param id - Sheet identity in the current session. @returns Its native XLSX ID. */
  function nativeId(id: string): string {
    const value = ids.get(id);
    if (!value) throw new Error("保存合并配置时无法定位工作表。");
    return value;
  }
  const data = recipes.map(({ output, options }) => ({
    output: { ...output, sheetId: nativeId(output.sheetId) },
    options: { ...options, sources: options.sources.map(source => ({ ...source, sheetId: nativeId(source.sheetId) })) }
  }));
  const document = workbook.ownerDocument!;
  if (!group) {
    group = document.createElementNS(spreadNs, "extLst");
    workbook.appendChild(group);
  }
  const entry = document.createElementNS(spreadNs, "ext");
  entry.setAttribute("uri", namespace);
  const body = document.createElementNS(namespace, "qkm:recipes");
  body.appendChild(document.createTextNode(JSON.stringify(data)));
  entry.appendChild(body);
  group.appendChild(entry);
}
