import type { WorkbookPivotCache, WorkbookPivotCalculatedField, WorkbookPivotResolvedDateField, WorkbookPivotResolvedMemberField, WorkbookPivotResolvedNumberField,
  WorkbookPivotValue, WorkbookRange } from "@quirekit/workbook";

/** Date grouping in the producer's native field index space. */
export interface XlsxPivotDateField extends WorkbookPivotResolvedDateField {
  /** Explicit next coarser level, if the producer stored it. */
  readonly parent?: number | undefined;
}

/** Parsed typed pivot cache and its field-item namespaces. */
export interface XlsxPivotCache {
  /** Worksheet source referenced by the cache definition. */
  readonly source: WorkbookRange;
  /** Values and headers in canonical source order. */
  readonly cache: WorkbookPivotCache;
  /** Calculated definitions keyed by their non-database native field. */
  readonly calculatedFields: ReadonlyMap<number, WorkbookPivotCalculatedField>;
  /** Native field-item lists, including generated date and member groups. */
  readonly shared: readonly (readonly WorkbookPivotValue[])[];
  /** Typed grouping definitions indexed by their original native field. */
  readonly dateFields: ReadonlyMap<number, XlsxPivotDateField>;
  /** Numeric ranges whose ordinals apply only when present on a grouping axis. */
  readonly numberFields: ReadonlyMap<number, WorkbookPivotResolvedNumberField>;
  /** Discrete groups indexed by the generated native field. */
  readonly memberFields: ReadonlyMap<number, WorkbookPivotResolvedMemberField>;
}

/** Exclusively owned pivot graph in one editable package. */
export interface XlsxPivotGraph {
  /** Pivot cache relationship IDs owned by the workbook part. */
  readonly workbookRelations: ReadonlySet<string>;
  /** Worksheet part paths and their implicit pivot relationship IDs. */
  readonly worksheetRelations: ReadonlyMap<string, ReadonlySet<string>>;
  /** Native definitions, records, and their own relationship parts. */
  readonly parts: ReadonlySet<string>;
  /** Old worksheet roots that register slicer views. */
  readonly slicerWorksheets?: ReadonlySet<string> | undefined;
  /** Native cache names keyed by their parsed workbook pivot slicer ID. */
  readonly slicerNames?: ReadonlyMap<string, string> | undefined;
}
