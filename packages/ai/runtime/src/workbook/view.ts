import { formatWorkbookColumn, formatWorkbookRange, isWorkbookTextBoundary, type WorkbookCell, type WorkbookCellRead,
  type WorkbookDefinedName, type WorkbookDrawingAnchor, type WorkbookDrawingPoint, type WorkbookHyperlink } from "@quirekit/workbook";

const textLimit = 120;
const textRunLimit = 12;

/**
 * @param input - A workbook formula or literal provided by the workbook.
 * @param limit - Maximum text units to retain.
 * @returns Native scalar with long text clipped for the model.
 */
export function boundedText<Value>(input: Value, limit: number): Value | string {
  if (typeof input !== "string" || input.length <= limit) return input;
  const clipped = input.slice(0, limit);
  return (/\p{Surrogate}$/u.test(clipped) ? clipped.slice(0, -1) : clipped) + "…";
}

/**
 * @param input - Authored cell contents.
 * @returns A bounded, readable preview of the authored input.
 */
export function presentWorkbookInput(input: WorkbookCell | null): string {
  if (input === null) return "(blank)";
  if (input.kind === "formula") return String(boundedText(input.formula, 120));
  if (input.kind === "error") return input.code;
  if (input.kind === "image") return input.alt ? "Image " + JSON.stringify(boundedText(input.alt, textLimit)) : "Image";
  const value = JSON.stringify(boundedText(input.value, textLimit));
  if (!input.textRuns?.length) return value;
  return value + " " + JSON.stringify(input.textRuns.slice(0, 3)) + (input.textRuns.length > 3 ? " …" : "");
}

/**
 * @param cell - Authored and calculated data for one cell.
 * @param formulas - Whether to show the source formula.
 * @param maxTextUnits - Maximum literal text units for each returned value.
 * @returns Bounded cell view with a user-visible A1 reference.
 */
export function presentWorkbookCell(cell: WorkbookCellRead, formulas: boolean, maxTextUnits = textLimit) {
  const { column, row, input, result, format, conditionalColors, conditionalIcon, hyperlink, spill } = cell;
  const address = formatWorkbookColumn(column) + (row + 1);
  const image = input?.kind === "image" ? { assetId: input.assetId, ...(input.alt && { alt: boundedText(input.alt, textLimit) }) } : undefined;
  const formula = input?.kind === "formula" && formulas ? input.formula : undefined;
  const value = result.status === "value" ? result.value : undefined;
  const text = input?.kind === "value" && typeof input.value === "string" && formulas ? input : undefined;
  const displayed = typeof text?.value === "string" ? Math.min(text.value.length, maxTextUnits) : 0;
  const boundary = typeof text?.value === "string" && !isWorkbookTextBoundary(text.value, displayed) ? displayed - 1 : displayed;
  const textRuns = text?.textRuns?.slice(0, textRunLimit).filter(run => run.start < boundary)
    .map(run => ({ ...run, end: Math.min(run.end, boundary) }));
  const truncated = (formula?.length ?? 0) > 240 || (typeof value === "string" && value.length > maxTextUnits)
    || (input?.kind === "image" && (input.alt?.length ?? 0) > textLimit)
    || (text?.textRuns?.length ?? 0) > (textRuns?.length ?? 0);
  return {
    address, status: image ? "image" as const : result.status,
    ...(image && { image }),
    ...(hyperlink && { hyperlink: presentWorkbookHyperlink(hyperlink) }),
    ...(spill && { spill: { range: formatWorkbookRange(spill),
      formulaCell: formatWorkbookColumn(spill.startColumn) + (spill.startRow + 1), derived: input?.kind !== "formula" } }),
    ...(formula === undefined ? {} : { formula: boundedText(formula, 240) }),
    ...(input?.kind === "formula" && input.externalResult && { resultSource: "external-cache" as const }),
    ...(typeof text?.value === "string" && text.value.startsWith("=") && { literalFormulaText: true }),
    ...(result.status === "value" ? { value: boundedText(value, maxTextUnits) } : {}),
    ...(!image && result.status === "error" ? { error: result.code } : {}),
    ...(format && { format }),
    ...(conditionalColors && { conditionalColors }),
    ...(conditionalIcon && { conditionalIcon: { set: conditionalIcon.set, index: conditionalIcon.index } }),
    ...(textRuns?.length && { textRuns }),
    ...(truncated ? { truncated: true } : {})
  };
}

/** @param link - Authored link. @returns Native target options and bounded user metadata. */
function presentWorkbookHyperlink({ target, display, tooltip }: WorkbookHyperlink) {
  return { target: target.kind !== "worksheet" ? target : {
    kind: target.kind, sheetId: target.range.sheetId, range: formatWorkbookRange(target.range)
  }, ...(display && { display: boundedText(display, textLimit) }), ...(tooltip && { tooltip: boundedText(tooltip, textLimit) }) };
}

/** @param link - Hyperlink at one side of a confirmed change. @param names - Current worksheet display names.
 * @param definitions - Name catalog at the same side of the review.
 * @returns Target text for review without activating the destination. */
export function describeWorkbookHyperlink(link: WorkbookHyperlink | null, names: ReadonlyMap<string, string>,
  definitions: ReadonlyMap<string, WorkbookDefinedName>): string {
  if (!link) return "(none)";
  const { target } = link;
  if (target.kind === "definedName") {
    const name = definitions.get(target.nameId);
    if (!name) return "defined name";
    return (name.scopeSheetId ? (names.get(name.scopeSheetId) ?? name.scopeSheetId) + "!" : "") + name.name;
  }
  return target.kind === "external" ? String(boundedText(target.href, 240))
    : (names.get(target.range.sheetId) ?? target.range.sheetId) + "!" + formatWorkbookRange(target.range);
}

/**
 * Cuts a page at whole entries so its JSON stays within the model data budget.
 * @param entries - Already bounded cells, rows, or sheets.
 * @param offset - First offset requested.
 * @param next - Source's own pagination, if any.
 * @returns A bounded page and an offset to continue directly after the last entry.
 */
export function boundWorkbookPage<Entry>(entries: readonly Entry[], offset: number, next: number | null) {
  const encoder = new TextEncoder();
  let remaining = 14_000; // Keep space for the query's revision, range, counts, and other metadata.
  let end = 0;
  for (const entry of entries) {
    remaining -= encoder.encode(JSON.stringify(entry)).byteLength + 1;
    if (remaining < 0) break;
    end++;
  }
  return { entries: entries.slice(0, end), nextOffset: end < entries.length ? offset + end : next };
}

/**
 * @param range - Range to include in query metadata.
 * @returns Readable A1 syntax at the protocol boundary.
 */
export function presentWorkbookRange(range: Parameters<typeof formatWorkbookRange>[0]) {
  return { sheetId: range.sheetId, range: formatWorkbookRange(range) };
}

/** @param point - Worksheet marker. @returns Its A1 cell and pixel offset. */
export function presentWorkbookDrawingMarker({ row, column, x, y }: WorkbookDrawingPoint) {
  return { cell: formatWorkbookColumn(column) + (row + 1), x, y };
}

/** @param anchor - Exact workbook drawing frame. @returns The two addresses and offsets understood by drawing commands. */
export function presentWorkbookDrawingPosition(anchor: WorkbookDrawingAnchor) {
  return { from: presentWorkbookDrawingMarker(anchor.from), to: presentWorkbookDrawingMarker(anchor.to) };
}
