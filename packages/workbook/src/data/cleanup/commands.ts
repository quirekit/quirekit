import { defineWorkbookCommand } from "../../commands/definition";
import { workbookCleanupParameters } from "./schema";

/** Native data-cleanup operations exposed by the command registry. */
export const workbookCleanupCommands = {
  deduplicateRows: defineWorkbookCommand({
    description: "Remove duplicate records from the selected rectangle using one or more worksheet columns as the comparison key. The first occurrence is retained by default. Move retained inputs and formatting within the selection, clear duplicate inputs, and leave hidden rows in place unless includeHidden is set. Preview with previewDataCleanup.",
    target: "range", category: "Data cleanup", risk: "policy",
    params: workbookCleanupParameters.deduplicateRows,
    run({ cleanup }, options) { cleanup({ kind: "deduplicateRows", options }); }
  }),
  highlightDuplicateRows: defineWorkbookCommand({
    description: "Highlight all rows of each repeated record in the selected rectangle. Provide comparison column letters, and set header to true to skip its first row. Each group receives a static cell background and retains all its values and formulas. Case-sensitive by default. Hidden rows are excluded unless includeHidden is true. Preview with previewDataCleanup.",
    target: "range", category: "Data cleanup", readsCalculatedValues: true,
    params: workbookCleanupParameters.highlightDuplicateRows,
    /** @param context - Native cleanup transaction. @param options - Columns and visibility used to compare records. */
    run({ cleanup }, options) { cleanup({ kind: "highlightDuplicateRows", options }); }
  }),
  splitTextToColumns: defineWorkbookCommand({
    description: "Split literal text from one worksheet column. Use mode auto to detect separators, delimited for explicit separators, fixed for character positions, or labels for known keys. Use extract for free text with ordered fields and exact substrings from each source row. Optionally set the output types or skip fields. Extraction requires a destination outside the source. Use previewDataCleanup to inspect the output before writing.",
    target: "range", category: "Data cleanup",
    params: workbookCleanupParameters.splitTextToColumns,
    run({ cleanup }, options) { cleanup({ kind: "splitTextToColumns", options }); }
  }),
  convertTextToNumbers: defineWorkbookCommand({
    description: "Convert literal numeric text in the range to native Excel numbers, using explicit decimal and grouping characters when needed. Preserve formulas, padded identifiers and numbers beyond Excel precision. Set convertLeadingZeros only to convert padded numbers intentionally. Preview with previewDataCleanup.",
    target: "range", category: "Data cleanup",
    params: workbookCleanupParameters.convertTextToNumbers,
    run({ cleanup }, options) { cleanup({ kind: "convertTextToNumbers", options }); }
  }),
  removeCellSpaces: defineWorkbookCommand({
    description: "Delete ordinary spaces (U+0020) throughout literal text in the selected range. Preserve other whitespace, number-like text and leading zeroes, character styles and formulas. Text made entirely of ordinary spaces becomes blank. Preview with previewDataCleanup.",
    target: "range", category: "Data cleanup",
    params: workbookCleanupParameters.removeCellSpaces,
    run({ cleanup }, options) { cleanup({ kind: "removeCellSpaces", options }); }
  }),
  convertFormulasToValues: defineWorkbookCommand({
    description: "Replace formulas in the selected range with their current calculated values, preserving text, numbers, booleans and cell formats. Select an entire dynamic array to retain all its results. Leave partial arrays and formulas with errors or unavailable results in place. Preview with previewDataCleanup.",
    target: "range", category: "Data cleanup", readsCalculatedValues: true,
    params: workbookCleanupParameters.convertFormulasToValues,
    run({ cleanup }, options) { cleanup({ kind: "convertFormulasToValues", options }); }
  }),
  highlightInvalidMobileNumbers: defineWorkbookCommand({
    description: "Apply a static fill to nonempty invalid mainland mobile numbers in the exact target range. Accept 11-digit numbers, optional +86, and common 3-4-4 grouping. Use current formula results. Preview cell locations with previewDataCleanup using kind highlightInvalidMobileNumbers and empty options.",
    target: "range", category: "Data cleanup", readsCalculatedValues: true,
    params: workbookCleanupParameters.highlightInvalidMobileNumbers,
    /** @param context - Native cleanup writer. @param options - Empty options for the defined number format. */
    run({ cleanup }, options) { cleanup({ kind: "highlightInvalidMobileNumbers", options }); }
  }),
  highlightInvalidCitizenIds: defineWorkbookCommand({
    description: "Apply a static fill to nonempty invalid 18-character mainland citizen ID numbers. Check the calendar date and GB 11643 checksum against the selected values. Preview cell locations with previewDataCleanup using kind highlightInvalidCitizenIds and empty options.",
    target: "range", category: "Data cleanup", readsCalculatedValues: true,
    params: workbookCleanupParameters.highlightInvalidCitizenIds,
    /** @param context - Native cleanup writer. @param options - Empty options for the defined ID format. */
    run({ cleanup }, options) { cleanup({ kind: "highlightInvalidCitizenIds", options }); }
  }),
  extractCitizenIdInfo: defineWorkbookCommand({
    description: "Extract one field from valid 18-character mainland citizen IDs in one selected column. Choose birthDate, sex, division or age with the asOf calendar date. Division uses the code's recorded administrative name. The command inserts one whole column immediately to the right and writes results on the original row numbers. Existing columns shift. Preview with previewDataCleanup.",
    target: "range", category: "Data cleanup", requires: ["axis-edit"], readsCalculatedValues: true, risk: "policy",
    params: workbookCleanupParameters.extractCitizenIdInfo,
    /** @param context - Native cleanup writer. @param options - The chosen field and reference date for age. */
    run({ cleanup }, options) { cleanup({ kind: "extractCitizenIdInfo", options }); }
  }),
  fillFromExamples: defineWorkbookCommand({
    description: "Learn a text transformation from existing literal examples in one result column and fill only the blank cells. Target one rectangle containing the source columns, examples and desired rows. Handles extracting fields, combining columns, changing case and zero-padding. First call previewDataCleanup with kind fillFromExamples and the same options. If the preview requiresChoice, select one of its pattern IDs before writing. Example formats and existing cells are preserved.",
    target: "range", category: "Data cleanup",
    params: workbookCleanupParameters.fillFromExamples,
    run({ cleanup }, options) { cleanup({ kind: "fillFromExamples", options }); }
  })
};
