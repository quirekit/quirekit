import Type from "typebox";
import { workbookAxisLength } from "../structure/map";
import type { WorkbookAxisSplice } from "../structure/types";
import { defineWorkbookCommand } from "./definition";

const insertParams = Type.Object({
  position: Type.Optional(Type.Union([Type.Literal("before"), Type.Literal("after")], {
    description: "Insert before the first or after the last selected position. Defaults to before."
  }))
}, { additionalProperties: false });
const deleteParams = Type.Object({}, { additionalProperties: false });

/** @param axis - Rows or columns addressed by the range.
 * @returns Command for inserting as many rows or columns as the selection spans. */
function insertAxis(axis: WorkbookAxisSplice["axis"]) {
  return defineWorkbookCommand({
    description: `Inserts whole ${axis}s, one per selected ${axis}, and adjusts local formula references. The default placement is before the selection.`,
    target: "range", category: "Structure", requires: ["axis-edit"], params: insertParams,
    run({ spliceAxis }, { position = "before" }) { spliceAxis(axis, "insert", position); }
  });
}

/** @param axis - Rows or columns addressed by the range. @returns Reviewed structural deletion. */
function deleteAxis(axis: WorkbookAxisSplice["axis"]) {
  return defineWorkbookCommand({
    description: `Deletes all selected whole ${axis}s, including contents and formats. Surviving references follow the data. References to deleted cells may become #REF!.`,
    target: "range", category: "Structure", requires: ["axis-edit"], risk: "policy", params: deleteParams,
    run({ spliceAxis }) { spliceAxis(axis, "delete", "before"); }
  });
}

/** @param axis - Rows or columns selected by the target. @returns One atomic whole-axis relocation. */
function moveAxis(axis: WorkbookAxisSplice["axis"]) {
  const plural = axis === "row" ? "rows" : "columns";
  const example = axis === "row" ? "A2:A4 for rows 2 through 4" : "C1:D1 for columns C and D";
  return defineWorkbookCommand({
    description: `Moves whole ${plural} on the same worksheet. Supply an A1 cell or rectangle as the source target, for example ${example}. The source becomes blank. This operation also updates formula references, complete chart data ranges and drawing corners that follow the moved cells. A partial chart data range stays at its original coordinates. The destination is the final position of the first moved ${axis}.`,
    target: "range", category: "Structure", requires: ["cell-shift"], risk: "policy",
    params: Type.Object({ destination: Type.Integer({ minimum: 1, maximum: workbookAxisLength(axis),
      description: axis === "row" ? "One-based destination row number." : "One-based destination column number. A is 1." }),
    replace: Type.Optional(Type.Boolean({ description: "Set true only when the user explicitly approves replacing the destination and any lost references." })) },
    { additionalProperties: false }),
    run(context, { destination, replace = false }) { context.moveAxis(axis, destination - 1, replace); }
  });
}

/** @param axis - Dimension selected by the source range. @returns An insert with a detached copy of its source positions. */
function insertCopiedAxis(axis: WorkbookAxisSplice["axis"]) {
  const plural = axis === "row" ? "rows" : "columns";
  const example = axis === "row" ? "A4 for insertion before row 4" : "D1 for insertion before column D";
  return defineWorkbookCommand({
    description: `Copy whole ${plural} from source and insert them before the first ${axis} of the target. Use an A1 cell address for the target, for example ${example}. The source sets the number inserted. Existing destination ${plural} shift. Supports copying between worksheets in the same workbook.`,
    target: "range", category: "Structure", requires: ["axis-edit"], risk: "policy",
    params: Type.Object({ source: Type.Object({
      sheetId: Type.Optional(Type.String({ minLength: 1, description: "Stable source worksheet ID. Omit for the destination worksheet." })),
      range: Type.String({ minLength: 1, maxLength: 40, description: axis === "row"
        ? "Source rows, for example A2:A4 or 2:4. The opposite dimension is ignored."
        : "Source columns, for example C1:D1 or C:D. The opposite dimension is ignored." })
    }, { additionalProperties: false }) }, { additionalProperties: false }),
    run(context, { source }) { context.insertCopiedAxis(axis, source); }
  });
}

/** Built-in structural actions shared by the workbench and the workbook catalog. */
export const workbookAxisCommands = {
  insertRows: insertAxis("row"),
  insertColumns: insertAxis("column"),
  deleteRows: deleteAxis("row"),
  deleteColumns: deleteAxis("column"),
  moveRows: moveAxis("row"),
  moveColumns: moveAxis("column"),
  insertCopiedRows: insertCopiedAxis("row"),
  insertCopiedColumns: insertCopiedAxis("column"),
  insertCells: defineWorkbookCommand({
    description: "Opens a blank rectangular area at the target, shifting existing cells down within its columns or right within its rows. Cell-based references follow the moved cells.",
    target: "range", category: "Structure", requires: ["cell-shift"],
    params: Type.Object({ direction: Type.Union([Type.Literal("down"), Type.Literal("right")]) }, { additionalProperties: false }),
    run({ shiftCells }, { direction }) { shiftCells(direction); }
  }),
  deleteCells: defineWorkbookCommand({
    description: "Deletes the selected rectangle, shifting surviving cells up within its columns or left within its rows. References to deleted cells may become #REF!.",
    target: "range", category: "Structure", requires: ["cell-shift"], risk: "policy",
    params: Type.Object({ direction: Type.Union([Type.Literal("up"), Type.Literal("left")]) }, { additionalProperties: false }),
    run({ shiftCells }, { direction }) { shiftCells(direction); }
  })
};
