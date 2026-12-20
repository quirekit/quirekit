/** Result of checking one raster resource against one archival requirement. */
export interface ArchiveRasterFinding {
  /** Whether the requirement is satisfied, contradicted or still undecidable. */
  readonly status: "pass" | "fail" | "unverified";
  /** Evidence or reason for uncertainty, shown with the resource path. */
  readonly note: string;
}

/** Independent results for GB/T 42133-2022 6.2.6 e and f. */
export interface ArchiveRasterEvidence {
  /** Verified pixel dimensions, when decoded from a complete image. */
  readonly dimensions?: { readonly width: number; readonly height: number };
  /** Evidence that the image has a format in the permitted set. */
  readonly format: ArchiveRasterFinding;
  /** Evidence about custom data carried inside the raster container. */
  readonly customData: ArchiveRasterFinding;
}
