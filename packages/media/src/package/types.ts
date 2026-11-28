import type { QuireMediaAssetInput, QuireMediaAssetKind, QuireMediaIntrinsicSize } from "../asset";

/** One asset stored in a QuireKit document package. */
export interface QuireDocumentPackageAssetEntry {
  /** Asset identity the packaged document references. */
  readonly assetId: string;
  /** Media family of the stored bytes. */
  readonly kind: QuireMediaAssetKind;
  /** MIME media type of the stored bytes. */
  readonly mimeType: string;
  /** Archive path of the raw bytes, under `assets/`. */
  readonly path: string;
  /** Producer-visible file name, when known. */
  readonly fileName?: string | undefined;
  /** Raster dimensions of an image, when known. */
  readonly intrinsicSize?: QuireMediaIntrinsicSize | undefined;
}

/** Table of contents written as `manifest.json` in every document package. */
export interface QuireDocumentPackageManifest {
  /** Format name; packages of any other format are rejected. */
  readonly format: "quirekit-document";
  /** Format version; newer versions are rejected rather than guessed. */
  readonly version: 1;
  /** Archive path of the document JSON. */
  readonly document: string;
  /** Assets whose bytes the package stores. */
  readonly assets: readonly QuireDocumentPackageAssetEntry[];
  /** Referenced assets whose bytes were unavailable when the package was written. */
  readonly missingAssets: readonly string[];
}

/** Written package bytes and the references they could not include. */
export interface QuireDocumentPackageWriteResult {
  /** Complete zip archive. */
  readonly bytes: Uint8Array;
  /** Referenced asset identities whose bytes the resolver did not return. */
  readonly missingAssets: readonly string[];
}

/** Contents read from one document package. */
export interface QuireDocumentPackageContents {
  /** Parsed document JSON, still referencing assets by their packaged identities. */
  readonly document: unknown;
  /** Stored assets ready for a media sink. */
  readonly assets: readonly QuireMediaAssetInput[];
  /** Referenced assets the package does not contain. */
  readonly missingAssets: readonly string[];
}

/** Stable reason codes of package read failures. */
export type QuireDocumentPackageErrorCode = "invalid-archive" | "invalid-manifest" | "unsupported-version" | "missing-entry";
