import { Type } from "typebox";
import { Check } from "typebox/value";
import { WorkbookError } from "../model/error";
import type { WorkbookAddress } from "../model/types";
import { workbookCellIndentEdges, workbookIndentLimit, workbookIndentPatch } from "./alignment/indent";
import type { WorkbookAppearance, WorkbookBorderSide, WorkbookCellAppearance, WorkbookCellBorder, WorkbookCellFormat } from "./types";

/** Sides understood by the canonical workbook format. */
export const workbookBorderSides = ["top", "right", "bottom", "left"] as const satisfies readonly WorkbookBorderSide[];

/** Normal font used to serialize new files and to interpret their character-based dimensions. */
export const defaultWorkbookNormalFont = Object.freeze({ fontFamily: "Calibri", fontSize: 11 });

/** @param style - Effective cell font and native indentation level.
 * @returns Extra CSS-pixel padding approximating three spaces per native level. */
export function workbookCellIndentWidth(style: WorkbookCellAppearance): number {
  const { left, right } = workbookCellIndentEdges(style, style.fontSize ?? defaultWorkbookNormalFont.fontSize);
  return left + right;
}

const rgb = Type.String({ pattern: "^#[0-9A-Fa-f]{6}$", description: "Opaque sRGB as #RRGGBB." });
/** Native stroke styles available to a worksheet cell edge. */
export const workbookBorderStrokes = ["hair", "thin", "medium", "thick", "dotted", "dashed", "dashDot", "dashDotDot",
  "mediumDashed", "mediumDashDot", "mediumDashDotDot", "slantDashDot", "double"] as const satisfies readonly WorkbookCellBorder["stroke"][];

/** Border attributes accepted by both the cell and range formatting commands. */
export const workbookCellBorderSchema = Type.Object({
  stroke: Type.Enum(workbookBorderStrokes, {
    description: "Use dashed for short horizontal dashes (虚线), dotted for round dots (点线), and double for two solid lines (双实线)."
  }),
  color: rgb
}, { additionalProperties: false });
const edge = Type.Optional(Type.Union([workbookCellBorderSchema, Type.Null()]));
const numberFormat = Type.String({ minLength: 1, maxLength: 255, pattern: "^[^\\u0000-\\u001F]*$",
  description: "Excel number format code, for example 0.00%, yyyy-mm-dd or General." });

/** Validates durable style overrides and the workbook command that updates them. */
export const workbookCellFormatSchema = Type.Object({
  fontFamily: Type.Optional(Type.String({ minLength: 1, maxLength: 128, pattern: "^[^\\u0000-\\u001F]*$" })),
  fontSize: Type.Optional(Type.Number({ minimum: 1, maximum: 409, description: "Font size in points." })),
  bold: Type.Optional(Type.Boolean()),
  italic: Type.Optional(Type.Boolean()),
  underline: Type.Optional(Type.Boolean()),
  strike: Type.Optional(Type.Boolean()),
  color: Type.Optional(Type.Union([rgb, Type.Null()])),
  background: Type.Optional(Type.Union([rgb, Type.Null()])),
  horizontal: Type.Optional(Type.Union([Type.Literal("left"), Type.Literal("center"), Type.Literal("right"),
    Type.Literal("justify"), Type.Literal("distributed"), Type.Literal("centerContinuous"), Type.Literal("fill"), Type.Null()], {
    description: "Use centerContinuous to center across consecutive formatted empty cells to the right and include those cells in the target. Use fill (填充对齐) to repeat the formatted value within each cell's width while keeping the original value or formula."
  })),
  vertical: Type.Optional(Type.Union([Type.Literal("top"), Type.Literal("center"), Type.Literal("bottom"),
    Type.Literal("justify"), Type.Literal("distributed")], {
    description: "Vertical alignment. Justify (垂直两端对齐) and distributed (垂直分散对齐) spread the display lines between the top and bottom of each cell. A single line stays at the top for justify and in the middle for distributed."
  })),
  indent: Type.Optional(Type.Integer({ minimum: 0, maximum: workbookIndentLimit,
    description: "Cell text indentation level. Zero clears it. For a positive level, keep left, right or distributed alignment, or use left. Choose horizontal: right for right indentation." })),
  wrap: Type.Optional(Type.Boolean()),
  shrinkToFit: Type.Optional(Type.Boolean({ description: "Fit single-line display text to its available width. Use wrap: false to switch from wrapping." })),
  borders: Type.Optional(Type.Union([
    Type.Object({ top: edge, right: edge, bottom: edge, left: edge }, { additionalProperties: false }), Type.Null()
  ])),
  numberFormat: Type.Optional(numberFormat)
}, { additionalProperties: false });

/**
 * @param format - Source or command-supplied overrides.
 * @returns A validated, immutable format in stable field order.
 */
export function copyWorkbookCellFormat(format: WorkbookCellFormat): WorkbookCellFormat | null {
  if (!Check(workbookCellFormatSchema, format)) throw new WorkbookError("invalid-input", "Use a supported cell format.");
  const fields = Object.entries(format).filter(([, value]) => value !== undefined).sort(([first], [second]) => first.localeCompare(second));
  const result: Record<string, unknown> = Object.fromEntries(fields);
  if (format.borders) {
    result.borders = Object.freeze(Object.fromEntries(workbookBorderSides.flatMap(side => {
      const border = format.borders?.[side];
      return border === undefined ? [] : [[side, border === null ? null : Object.freeze({ stroke: border.stroke, color: border.color })]];
    })));
  }
  if (result.borders && !Object.keys(result.borders).length) delete result.borders;
  return Object.keys(result).length ? Object.freeze(result) : null;
}

/**
 * @param first - Current stored overrides.
 * @param second - Replacement after the command.
 * @returns Whether their normalized fields match.
 */
export function sameWorkbookCellFormat(first: WorkbookCellFormat | null, second: WorkbookCellFormat | null): boolean {
  return first === second || JSON.stringify(first) === JSON.stringify(second);
}

/**
 * @param previous - Existing explicit overrides.
 * @param patch - Only the fields requested by the command.
 * @param basis - Inherited style when the edited cell has a native format.
 * @returns Combined overrides, with individual edge changes preserved.
 */
export function patchWorkbookCellFormat(previous: WorkbookCellFormat | null, patch: WorkbookCellFormat,
  basis?: WorkbookCellAppearance): WorkbookCellFormat | null {
  const cleared = { top: null, right: null, bottom: null, left: null };
  const borders = patch.borders && {
    ...(previous?.borders === null ? cleared : previous?.borders), ...patch.borders
  };
  const fields = patch.indent === undefined && patch.horizontal === undefined ? patch : workbookIndentPatch(patch, previous, basis);
  return copyWorkbookCellFormat({ ...previous, ...fields, ...(borders && { borders }) });
}

/**
 * @param source - Imported appearance with its original shared style indexes.
 * @param address - Location in the workbook.
 * @returns Explicit style, inherited row or column style, or default style index.
 */
export function sourceWorkbookStyleId(source: WorkbookAppearance | undefined, { sheetId, row, column }: WorkbookAddress): number {
  const sheet = source?.sheets.get(sheetId);
  if (!sheet) return 0;
  const direct = sheet.cellStyles[row]?.[column] ?? sheet.rows.get(row)?.style;
  if (direct !== undefined) return direct;
  for (let index = sheet.columns.length - 1; index >= 0; index--) {
    const span = sheet.columns[index]!;
    if (span.first <= column && span.last >= column) return span.style ?? 0;
  }
  return 0;
}

/**
 * @param basis - Resolved source style.
 * @param format - Committed overrides for this cell, if any.
 * @returns Effective workbook formatting for readers and the grid.
 */
export function resolveWorkbookCellFormat(basis: WorkbookCellAppearance | undefined, format: WorkbookCellFormat | null): WorkbookCellAppearance {
  const { borders: edges, ...properties } = format ?? {};
  const style: Record<string, unknown> = { ...basis };
  for (const [name, value] of Object.entries(properties)) {
    if (value === null) delete style[name];
    else if (value !== undefined) style[name] = value;
  }
  if (edges === null) delete style.borders;
  else if (edges) {
    const borders = { ...basis?.borders };
    for (const side of workbookBorderSides) {
      const edge = edges[side];
      if (edge === null) delete borders[side];
      else if (edge) borders[side] = edge;
    }
    style.borders = borders;
  }
  return style;
}
