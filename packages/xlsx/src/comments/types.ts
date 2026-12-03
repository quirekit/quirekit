import type { WorkbookAddress, WorkbookCommentAuthor, WorkbookCommentThread } from "@quirekit/workbook";

/** Native person attributes retained with the source package. */
export interface XlsxCommentPerson extends WorkbookCommentAuthor {
  /** Provider assigned person identifier, retained only in its original package. */
  readonly userId?: string | undefined;
  /** Provider identifying the directory that issued this person's ID. */
  readonly providerId?: string | undefined;
}

/** Native legacy note or compatibility placeholder decoded for a worksheet. */
export interface XlsxLegacyComment {
  /** Cell referenced by both comment and note drawing. */
  readonly cell: WorkbookAddress;
  /** Original display name or native threaded placeholder identifier. */
  readonly author: string;
  /** Decoded note text. */
  readonly text: string;
  /** Persistent native GUID when the producer supplied it. */
  readonly id?: string | undefined;
}

/** Parts owned exclusively by the current workbook's comments. */
export interface XlsxCommentGraph {
  /** Workbook relationship for the persons directory. */
  readonly peopleRelation?: string | undefined;
  /** Native identity mappings from the original file, excluded from the workbook model. */
  readonly people: ReadonlyMap<string, XlsxCommentPerson>;
  /** IDs of native note, VML and thread parts keyed by the owning worksheet part. */
  readonly worksheetRelations: ReadonlyMap<string, ReadonlySet<string>>;
  /** Worksheets with a managed legacy drawing element. */
  readonly legacyDrawings: ReadonlySet<string>;
  /** Part paths for safe replacement with their newly authored equivalents. */
  readonly parts: ReadonlySet<string>;
}

/** Result of pairing XLSX native comment parts. */
export interface XlsxCommentImport {
  /** Supported threads and legacy notes in worksheet order. */
  readonly threads: readonly WorkbookCommentThread[];
  /** Verified graph, if the original contained comments. */
  readonly graph?: XlsxCommentGraph | undefined;
}
