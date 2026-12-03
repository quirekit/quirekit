import { Type } from "typebox";
import { defineWorkbookCommand } from "./definition";

/** Shared commands for authoring merge geometry and the affected inputs. */
export const workbookMergeCommands = {
  mergeCells: defineWorkbookCommand({
    description: "Merge the selected rectangle with its top-left anchor. Choose rows for one merge per row, equal for adjacent equal values within each column, or join for newline-separated results in the anchor. Set center for horizontal alignment. Set clearCovered only when replacing covered inputs is intended.",
    target: "range", category: "Cell layout",
    params: Type.Object({
      mode: Type.Optional(Type.Union([Type.Literal("range"), Type.Literal("rows"), Type.Literal("equal"), Type.Literal("join")])),
      center: Type.Optional(Type.Boolean()),
      clearCovered: Type.Optional(Type.Boolean())
    }, { additionalProperties: false }),
    run({ editMerge }, params) { editMerge({ kind: "merge", ...params }); }
  }),
  unmergeCells: defineWorkbookCommand({
    description: "Split each complete merged rectangle that intersects the selection. By default only its top-left anchor retains its input. Set fill to copy each anchor to every previously covered cell, translating relative references.",
    target: "range", category: "Cell layout",
    params: Type.Object({ fill: Type.Optional(Type.Boolean()) }, { additionalProperties: false }),
    run({ editMerge }, params) { editMerge({ kind: "unmerge", ...params }); }
  })
};
