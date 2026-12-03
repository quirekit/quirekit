import { mapWorkbookExternalReferences, sameWorkbookExternalLink, type WorkbookExternalLink } from "@quirekit/workbook";

/** @param links - Directory in the actual native export order. @returns Checks references against available source sheets. */
export function xlsxExternalFormulaCheck(links: readonly WorkbookExternalLink[] = []) {
  const names = new Map(links.map(link => [link.slot, new Set(link.sheets.map(sheet => sheet.name.toUpperCase()))]));
  /** @param formula - Native worksheet expression. @returns Whether all external qualifiers resolve against the directory. */
  return function supports(formula: string): boolean {
    let read = false, supported = true;
    const { complete } = mapWorkbookExternalReferences(formula, ({ slot, range }) => {
      read = true;
      if (!names.get(slot)?.has(range.sheetId.toUpperCase())) supported = false;
      return undefined;
    });
    return complete && read && supported;
  };
}

/** @param before - Original archive sources. @param after - Published sources. @returns Whether an external part or ordinal changed. */
export function xlsxExternalLinksChanged(before: readonly WorkbookExternalLink[] = [], after: readonly WorkbookExternalLink[] = []): boolean {
  return before.length !== after.length || before.some((source, index) => !sameWorkbookExternalLink(source, after[index]));
}
