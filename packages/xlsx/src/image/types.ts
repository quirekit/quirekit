import type { Element } from "@xmldom/xmldom";
import type { WorkbookCellImage, WorkbookCellImageAsset, WorkbookImageCell, WorkbookRasterAsset } from "@quirekit/workbook";
import type { PackageRelationship } from "../opc/types";

/** Reads only local raster assets from a resolved image relationship. */
export type XlsxImageAssetReader = (relation: PackageRelationship | undefined) => WorkbookCellImageAsset | undefined;

/** Read-only workbook presentation or a fully modeled image input. */
export type XlsxResolvedCellImage = { readonly picture: WorkbookCellImage; readonly input?: WorkbookImageCell | undefined };

/** Resolves a source cell through its native workbook-level image data. */
export type XlsxCellImageResolver = (cell: Element) => XlsxResolvedCellImage | undefined;

/** Standalone image parts whose original native records can be regenerated. */
export interface XlsxOwnedImageGraph {
  /** Exclusively owned metadata and rich-value relationship targets. */
  readonly roles: readonly PackageRelationship[];
  /** Rich-value relation list, which owns the media relationships. */
  readonly relationPath: string;
  /** Raster targets that can be removed if no other part references them. */
  readonly media: readonly string[];
}

/** Parsed Excel image value records and their optional write authority. */
export interface XlsxExcelImages {
  /** Lookup by zero-based value metadata index. */
  readonly images: readonly (WorkbookCellImage | undefined)[];
  /** Complete supported graph, when no unsupported data would be rewritten. */
  readonly owned?: XlsxOwnedImageGraph | undefined;
}

/** One source workbook's image reading and portable resource capture. */
export interface XlsxCellImagesImport {
  /** Original roles and paths if the whole image graph is editable. */
  readonly graph?: XlsxOwnedImageGraph | undefined;
  /** Resolves original records at the observed worksheet cell. */
  readonly resolve: XlsxCellImageResolver;
  /** @returns Encoded resources for image cells imported so far. */
  assets(): readonly WorkbookRasterAsset[];
}

/** Native rich value entry for one image and its accessibility description. */
export interface XlsxCellImageValue {
  /** Zero-based position in the XML relationship list. */
  readonly media: number;
  /** Optional alternative text preserved independently of the binary asset. */
  readonly alt?: string | undefined;
}
