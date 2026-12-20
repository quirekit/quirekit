import { Type } from "typebox";
import { workbookRows, workbookTransactionCellLimit } from "../../model/range";
import { defineWorkbookCommand } from "../definition";

/** Extends or repeats a contiguous source edge without changing the source cells. */
export const fillCells = defineWorkbookCommand({
  description: "Auto-fill a worksheet rectangle including both samples and destinations. Read samples from the first sourceLength rows for down, last rows for up, first columns for right, or last columns for left. Use series to extend numbers, dates, numbered text (such as 第01期), or built-in lists (such as Monday, Jan, 星期一, and 十二月). Other inputs repeat. Use copy to repeat all cells, formats to change only cell formatting, or withoutFormat to fill inputs while keeping destination formatting. Formulas shift relative references. Set overwrite only when replacing existing destination inputs is intended.",
  target: "range", category: "Cells",
  params: Type.Object({
    direction: Type.Union([Type.Literal("down"), Type.Literal("up"), Type.Literal("right"), Type.Literal("left")]),
    sourceLength: Type.Integer({ minimum: 1, maximum: workbookRows }),
    mode: Type.Union([Type.Literal("series"), Type.Literal("copy"), Type.Literal("formats"), Type.Literal("withoutFormat")]),
    overwrite: Type.Optional(Type.Boolean()),
    visibleOnly: Type.Optional(Type.Boolean({ description: "Skip filtered, hidden and collapsed cells. Count sourceLength in physical rows or columns unless rowOffsets specifies the vertical order. Advance series only at visible cells and shift formula references by actual distances." })),
    rowOffsets: Type.Optional(Type.Array(Type.Integer({ minimum: 0, maximum: workbookTransactionCellLimit - 1 }), {
      minItems: 1, maxItems: workbookTransactionCellLimit,
      description: "With visibleOnly, restrict the fill to these distinct visible rows in the specified order, including the sample. Offsets are zero-based from the first target row. For example, H5, H2, H4 in H2:H5 is [3, 0, 2]. For up/down, sourceLength counts listed rows. Do not combine with skipRowOffsets."
    })),
    skipRowOffsets: Type.Optional(Type.Array(Type.Integer({ minimum: 0, maximum: workbookTransactionCellLimit - 1 }), {
      minItems: 1, maxItems: workbookTransactionCellLimit,
      description: "With visibleOnly, optionally exclude extra private-view rows. Use strictly increasing zero-based offsets from the target's first row."
    }))
  }, { additionalProperties: false }),
  run({ fill }, options) { fill(options); }
});
