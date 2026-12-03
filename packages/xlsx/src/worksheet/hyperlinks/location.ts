import { formatWorkbookRange, isWorkbookDefinedName, parseWorkbookRange,
  type WorkbookDefinedName, type WorkbookHyperlinkTarget, type workbookDefinedNameLookup } from "@quirekit/workbook";

/** @param name - Worksheet display name. @returns A sheet qualifier accepted by native link editors. */
function hyperlinkSheetName(name: string): string {
  // WPS resolves a quoted simple name to the current worksheet. Quotes escape names containing separators or spaces.
  return /^[\p{L}\p{M}\p{N}_.]+$/u.test(name) ? name : "'" + name.replaceAll("'", "''") + "'";
}

/** @param location - Native A1 or defined-name reference, optionally qualified.
 * @param sheetId - Source worksheet. @param sheets - Stable sheet IDs by lower-case display name.
 * @param resolveName - Workbook and worksheet name catalog. @returns The decoded internal destination. */
export function readXlsxHyperlinkLocation(location: string, sheetId: string, sheets: ReadonlyMap<string, string>,
  resolveName: ReturnType<typeof workbookDefinedNameLookup>): WorkbookHyperlinkTarget | undefined {
  const normalized = location.replace(/^#/u, "");
  const separator = normalized.lastIndexOf("!");
  let owner = sheetId;
  let qualifier: string | undefined;
  if (separator >= 0) {
    const raw = normalized.slice(0, separator);
    if (raw.startsWith("'") && !/^'(?:[^']|'')+'$/u.test(raw)) return;
    qualifier = raw.startsWith("'") ? raw.slice(1, -1).replaceAll("''", "'") : raw;
    owner = sheets.get(qualifier.toLowerCase()) ?? "";
    if (!owner) return;
  }
  const reference = normalized.slice(separator + 1);
  if (isWorkbookDefinedName(reference)) {
    // Explicit sheet qualifiers name local definitions. Bare native links name workbook definitions where available.
    const name = resolveName(reference, "", qualifier) ?? (qualifier === undefined ? resolveName(reference, owner) : undefined);
    return name && { kind: "definedName", nameId: name.id };
  }
  return { kind: "worksheet", range: parseWorkbookRange(owner, reference) };
}

/** @param definitions - Workbook's exact name definitions. @param sheets - Sheet display names by ID.
 * @returns Native internal link locations keyed by the stable name ID. */
export function xlsxNamedHyperlinkLocations(definitions: readonly WorkbookDefinedName[] = [],
  sheets: ReadonlyMap<string, string>): ReadonlyMap<string, string> {
  return new Map(definitions.flatMap(entry => {
    const { id, name, scopeSheetId } = entry;
    if (scopeSheetId === undefined) return [[id, name]];
    const sheet = sheets.get(scopeSheetId);
    return sheet ? [[id, hyperlinkSheetName(sheet) + "!" + name]] : [];
  }));
}

/** @param target - Internal destination. @param sheets - Worksheet display names.
 * @param locations - Current native spellings of named destinations. @returns Workbook-local SpreadsheetML location. */
export function writeXlsxHyperlinkLocation(target: Exclude<WorkbookHyperlinkTarget, { kind: "external" }>,
  sheets: ReadonlyMap<string, string>, locations: ReadonlyMap<string, string>): string {
  if (target.kind === "definedName") {
    const name = locations.get(target.nameId);
    if (!name) throw new Error("超链接指向的定义名称已不存在。");
    return name;
  }
  const name = sheets.get(target.range.sheetId);
  if (!name) throw new Error("超链接指向的工作表已不存在。");
  return hyperlinkSheetName(name) + "!" + formatWorkbookRange(target.range);
}
