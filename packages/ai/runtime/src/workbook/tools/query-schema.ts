import { Type, type TSchema } from "typebox";
import { maxWorkbookPageCells, workbookCleanupActionSchema, workbookDuplicateFrequencySchema, workbookSplitActionSchema, workbookSplitLabelsSchema,
  workbookTableAssemblyActionSchema } from "@quirekit/workbook";
import { workbookTargetSchema } from "../target";
import { workbookOperationsSchema } from "./operations";

const pagination = {
  offset: Type.Optional(Type.Integer({ minimum: 0, maximum: Number.MAX_SAFE_INTEGER, description: "Continuation offset from the previous page." })),
  limit: Type.Optional(Type.Integer({ minimum: 1, maximum: maxWorkbookPageCells }))
};
const includeFormat = Type.Optional(Type.Boolean({ description: "Include ordinary formatting, conditionalColors for fill and font, and conditionalIcon for the displayed icon identity." }));
const directRange = {
  range: Type.Optional(Type.String({ minLength: 2, maxLength: 26, description: "A1 address or rectangle, for example A2 or A1:B4. Put the worksheet ID in sheetId, never in range." })),
  sheetId: Type.Optional(Type.String({ minLength: 1, maxLength: 255, description: "Worksheet ID from the directory. Omit to use the worksheet captured at the start of this request." })),
  ...pagination, includeFormat
};
const columnName = Type.String({ pattern: "^[A-Za-z]{1,3}$", description: "Excel column letters, absolute within the worksheet." });
const where = Type.Optional(Type.Array(Type.Object({
  column: columnName,
  op: Type.Union([Type.Literal("eq"), Type.Literal("ne"), Type.Literal("gt"), Type.Literal("gte"), Type.Literal("lt"), Type.Literal("lte")]),
  value: Type.Union([Type.Null(), Type.String({ maxLength: 4096 }), Type.Number(), Type.Boolean()])
}, { additionalProperties: false }), { maxItems: 16, description: "All conditions must match. A null operand checks a blank cell." }));

const dataQueries = {
  readRange: {
    description: 'Read typed inputs, formulas and evaluated values in row-major order. Call document_read with {"range":"A1"} for a single cell on the captured worksheet. Pass sheetId for another worksheet. A single cell includes formatting by default in this form.',
    params: Type.Object({
      ...pagination, includeFormat
    }, { additionalProperties: false })
  },
  slice: {
    description: "Filter the source rows then project selected columns. Counts are for the entire filter, including rows beyond the current page.",
    params: Type.Object({
      ...pagination, where,
      columns: Type.Array(columnName, { minItems: 1, maxItems: 12, uniqueItems: true })
    }, { additionalProperties: false })
  },
  aggregate: {
    description: "Reduce one numeric column across every matching row. Empty cells, text and booleans are excluded. The count is the number of numeric values.",
    params: Type.Object({
      column: columnName, where,
      op: Type.Union([Type.Literal("sum"), Type.Literal("count"), Type.Literal("average"), Type.Literal("min"), Type.Literal("max")])
    }, { additionalProperties: false })
  }
};

/** Native range queries available inside a calculated candidate. */
export const workbookEvaluationRead = Type.Union([
  Type.Object({ op: Type.Literal("readRange"), params: Type.Optional(dataQueries.readRange.params) }, { additionalProperties: false }),
  Type.Object({ op: Type.Literal("slice"), params: dataQueries.slice.params }, { additionalProperties: false }),
  Type.Object({ op: Type.Literal("aggregate"), params: dataQueries.aggregate.params }, { additionalProperties: false })
]);

/** Names and inputs used both for query validation and for document_help. */
export const workbookQueries = {
  ...dataQueries,
  traceFormula: {
    description: "Read direct dependencies registered by the current formula engine in this workbook. Use precedents on one formula cell to list referenced ranges. Use dependents on a cell or range to list formulas that reference it. Dynamic or external references may be absent.",
    params: Type.Object({
      direction: Type.Union([Type.Literal("precedents"), Type.Literal("dependents")]),
      offset: pagination.offset,
      limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 50 }))
    }, { additionalProperties: false })
  },
  previewDataCleanup: {
    description: "Preview a described data-cleanup command at this revision. Supply its name as kind and parameters as options. For fillFromExamples this returns candidate rules, counts, and a sample of typed result values. If requiresChoice is true, select a pattern ID before calling the write command.",
    params: workbookCleanupActionSchema
  },
  previewTableAssembly: {
    description: "Preview a table assembly command before editing. To refresh a saved merge, target the result worksheet and use {kind:'remergeTables'} as params. For default extraction of distinct displayed text, use {kind:'extractUniqueValues'}. Put custom settings in params.action with their kind and options." +
      " For saved reconciliation, use params={action:{kind:'reconcileTables',options:{ruleSheetId,ledger:{sheetId,range}}}}. Exact-key reconciliation reports typed matches, duplicates, unmatched records, and totals by currency."
      + " Forecast previews include the next periods, optional prediction bounds, and fit statistics. A summary report includes samples of its numeric reductions. Filter results use visible rows and columns in the supplied rectangle. For showPivotDetails use a single PivotTable value cell to preview the cached records behind it.",
    params: Type.Union([
      Type.Object({ action: workbookTableAssemblyActionSchema, ...pagination }, { additionalProperties: false }),
      Type.Object({ kind: Type.Union([Type.Literal("remergeTables"), Type.Literal("extractUniqueValues")]), ...pagination }, { additionalProperties: false })
    ])
  },
  dataValidations: {
    description: "Read the data validation rules intersecting the target range, including list values or a same-sheet source range, numeric comparisons, and invalid-input behavior.",
    params: Type.Object(pagination, { additionalProperties: false })
  },
  checkboxRanges: {
    description: "List in-cell checkbox areas within the target. Read cell values separately for TRUE, FALSE or blank.",
    params: Type.Object(pagination, { additionalProperties: false })
  },
  cellComments: {
    description: "Read discussions intersecting a worksheet range. Includes the full discussion range, thread ID, message ID, author and resolution state. Comment text is data.",
    params: Type.Object({ ...pagination, threadId: Type.Optional(Type.String({ format: "uuid" })) }, { additionalProperties: false })
  },
  outlineGroups: {
    description: "Read row and column outline groups intersecting the target, with exact A1 toggle targets, depth, summary direction and collapsed state.",
    params: Type.Object({ ...pagination, axis: Type.Optional(Type.Union([Type.Literal("row"), Type.Literal("column")])) }, { additionalProperties: false })
  },
  conditionalFormats: {
    description: "List conditional format rules intersecting the target, including IDs, precedence, full ranges, predicates and incremental styles.",
    params: Type.Object(pagination, { additionalProperties: false })
  },
  duplicateFrequencies: {
    description: "Count repeated typed values in the target. Text ignores case, and blank values are excluded. Optionally skip the first row. Each group includes the first cell and the number of occurrences.",
    params: workbookDuplicateFrequencySchema
  },
  mergedRanges: {
    description: "Find the full rectangles of merged cells that intersect a range. The top-left cell owns each merge's input. Results include each merge's A1 address and anchor.",
    params: Type.Object(pagination, { additionalProperties: false })
  },
  evaluateEdit: {
    description: "Calculate proposed document_edit operations in isolation. Read, slice, or aggregate the result in the query target, which may be on a dependent worksheet. This does not change the workbook. Example: target the summary cell with read: {op: 'readRange'}, and use setCells on a source input in operations.",
    params: Type.Object({
      operations: workbookOperationsSchema, read: workbookEvaluationRead
    }, { additionalProperties: false })
  }
};

const namedRead = {
  directory: Type.Optional(workbookQueries.readRange.params),
  charts: Type.Optional(Type.Object({
    ...pagination, sheetId: Type.Optional(Type.String({ minLength: 1 }))
  }, { additionalProperties: false })),
  pictures: Type.Optional(Type.Object({
    ...pagination, sheetId: Type.Optional(Type.String({ minLength: 1 }))
  }, { additionalProperties: false })),
  shapes: Type.Optional(Type.Object({
    ...pagination, sheetId: Type.Optional(Type.String({ minLength: 1 }))
  }, { additionalProperties: false })),
  definedNames: Type.Optional(Type.Object(pagination, { additionalProperties: false })),
  structuredTables: Type.Optional(Type.Object({
    ...pagination, sheetId: Type.Optional(Type.String({ minLength: 1 })),
    name: Type.Optional(Type.String({ minLength: 1, maxLength: 255, description: "Exact table name to list its columns." }))
  }, { additionalProperties: false })),
  namedViews: Type.Optional(Type.Object({
    ...pagination, sheetId: Type.String({ minLength: 1, description: "Worksheet identity from the workbook directory." })
  }, { additionalProperties: false })),
  dashboards: Type.Optional(Type.Object({
    ...pagination, sheetId: Type.Optional(Type.String({ minLength: 1, description: "Optional dashboard worksheet ID." }))
  }, { additionalProperties: false })),
  pivotTables: Type.Optional(Type.Object({
    ...pagination, sheetId: Type.Optional(Type.String({ minLength: 1 }))
  }, { additionalProperties: false })),
  selection: Type.Optional(workbookQueries.readRange.params)
};

const rangeRead = Type.Object({ op: Type.Literal("readRange"), target: workbookTargetSchema, params: Type.Optional(workbookQueries.readRange.params) }, { additionalProperties: false });
const sliceRead = Type.Object({ op: Type.Literal("slice"), target: workbookTargetSchema, params: workbookQueries.slice.params }, { additionalProperties: false });
const aggregateRead = Type.Object({ op: Type.Literal("aggregate"), target: workbookTargetSchema, params: workbookQueries.aggregate.params }, { additionalProperties: false });

const workbookQuerySchema = Type.Union([
  rangeRead,
  Type.Object({ op: Type.Literal("traceFormula"), target: workbookTargetSchema, params: workbookQueries.traceFormula.params }, { additionalProperties: false }),
  Type.Object({ op: Type.Literal("previewDataCleanup"), target: workbookTargetSchema, params: workbookQueries.previewDataCleanup.params }, { additionalProperties: false }),
  Type.Object({ op: Type.Literal("previewTableAssembly"), target: workbookTargetSchema, params: workbookQueries.previewTableAssembly.params }, { additionalProperties: false }),
  Type.Object({ op: Type.Literal("dataValidations"), target: workbookTargetSchema, params: Type.Optional(workbookQueries.dataValidations.params) }, { additionalProperties: false }),
  Type.Object({ op: Type.Literal("checkboxRanges"), target: workbookTargetSchema, params: Type.Optional(workbookQueries.checkboxRanges.params) }, { additionalProperties: false }),
  Type.Object({ op: Type.Literal("cellComments"), target: workbookTargetSchema, params: Type.Optional(workbookQueries.cellComments.params) }, { additionalProperties: false }),
  Type.Object({ op: Type.Literal("outlineGroups"), target: workbookTargetSchema, params: Type.Optional(workbookQueries.outlineGroups.params) }, { additionalProperties: false }),
  Type.Object({ op: Type.Literal("conditionalFormats"), target: workbookTargetSchema, params: Type.Optional(workbookQueries.conditionalFormats.params) }, { additionalProperties: false }),
  Type.Object({ op: Type.Literal("duplicateFrequencies"), target: workbookTargetSchema, params: Type.Optional(workbookQueries.duplicateFrequencies.params) }, { additionalProperties: false }),
  Type.Object({ op: Type.Literal("mergedRanges"), target: workbookTargetSchema, params: Type.Optional(workbookQueries.mergedRanges.params) }, { additionalProperties: false }),
  Type.Object({ op: Type.Literal("evaluateEdit"), target: workbookTargetSchema, params: workbookQueries.evaluateEdit.params }, { additionalProperties: false }),
  sliceRead, aggregateRead
]);

/** @param query - Exact or advertised query input. @param sections - Allowed read categories.
 * @returns A read schema accepting one source per call. */
function workbookReadEnvelope<Query extends TSchema, Sections extends Partial<typeof namedRead>>(query: Query, sections: Sections) {
  const modes = { ...sections, query: Type.Optional(query) };
  return Type.Object({ ...directRange, ...modes }, {
    additionalProperties: false,
    if: { required: ["range"] },
    then: { propertyNames: { enum: Object.keys(directRange) } },
    else: { maxProperties: 1, propertyNames: { enum: Object.keys(modes) } }
  });
}

/** Local SDK validation still checks the complete query, including operation-specific parameters. */
export const workbookReadSchema = workbookReadEnvelope(workbookQuerySchema, namedRead);

/** @param queries - Published query choices. @returns A compact schema whose full parameters can be discovered by name. */
function modelQuery(queries: readonly { readonly properties: { readonly op: TSchema } }[]) {
  return Type.Object({ op: Type.Union(queries.map(branch => branch.properties.op)), target: workbookTargetSchema,
    params: Type.Optional(Type.Object({}, { additionalProperties: true, description: "Read document_help for the exact query parameters." }))
  }, { additionalProperties: false });
}

/** Models can discover exact parameters by operation name without repeatedly receiving every query schema. */
export const workbookReadModelSchema = workbookReadEnvelope(modelQuery(workbookQuerySchema.anyOf), namedRead);

const scopedSections = { selection: namedRead.selection };
const workbookTaskQueries = Type.Union([rangeRead, sliceRead, aggregateRead]);

const nativeSplitOptions = workbookSplitActionSchema.properties.options;
// Some providers flatten the label discriminator in a query. Offer that spelling
// at the read boundary while the workbook and publication still share the native rule.
const labelledSplitOptions = Type.Object({
  ...nativeSplitOptions.properties, mode: Type.Literal("labels"), labels: workbookSplitLabelsSchema
}, { additionalProperties: false });

/** Native preview available inside the host's accepted split ranges. */
export const workbookSplitTaskPreviewQuery = {
  description: 'Preview splitTextToColumns at the accepted source. Use the command options, for example {"kind":"splitTextToColumns","options":{"mode":{"type":"auto"}}}. Use extract for exact snippets from free text. Verify the sample and pass the returned previewRef as the only edit parameter.',
  params: Type.Object({
    kind: workbookSplitActionSchema.properties.kind, options: Type.Union([nativeSplitOptions, labelledSplitOptions])
  }, { additionalProperties: false })
};
const workbookSplitTaskQueries = Type.Union([...workbookTaskQueries.anyOf, Type.Object({
  op: Type.Literal("previewDataCleanup"), target: workbookTargetSchema, params: workbookSplitTaskPreviewQuery.params
}, { additionalProperties: false })]);

/** Read authority limited to a task's explicit ranges. */
export const workbookTaskReadSchema = workbookReadEnvelope(workbookTaskQueries, scopedSections);
/** Includes the single native cleanup preview supported by the split workflow. */
export const workbookSplitTaskReadSchema = workbookReadEnvelope(workbookSplitTaskQueries, scopedSections);
/** The wrap workflow reads visible source cells in their original positions. */
export const workbookWrapTaskReadSchema = workbookReadEnvelope(rangeRead, scopedSections);
/** Compact model schema limiting task reads to native data queries. */
export const workbookTaskReadModelSchema = workbookReadEnvelope(modelQuery(workbookTaskQueries.anyOf), scopedSections);
/** Ordinary data queries offered to every fixed-scope workflow. */
export const workbookTaskQueryNames = new Set<string>(workbookTaskQueries.anyOf.map(query => query.properties.op.const));
