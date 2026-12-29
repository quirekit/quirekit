/** One file named by a DocVersion/FileList, relative to the descriptor before resolution. */
export interface OFDVersionFile {
  /** Identifier local to the version descriptor. */
  readonly id: string;
  /** Resolved package entry. */
  readonly path: string;
}

/** Immutable tables 70 and 71 information, in declaration order. */
export interface OFDSourceVersion {
  /** Zero-based position of the owning DocBody. */
  readonly bodyIndex: number;
  /** Version identifier shared by the entry and descriptor. */
  readonly id: string;
  /** Signed version number, independent of presentation order. */
  readonly index: number;
  /** Explicit default marker. Omission means false, even in a one-version document. */
  readonly current: boolean;
  /** Resolved DocVersion package entry. */
  readonly path: string;
  /** Resolved Document entry named by this version. */
  readonly documentPath: string;
  /** Format version declared on DocVersion, independent of Index. */
  readonly formatVersion?: string;
  /** Original display name, if supplied. */
  readonly name?: string;
  /** Original creation date, if supplied. */
  readonly creationDate?: string;
  /** Ordered file inventory including the document entry. */
  readonly files: readonly OFDVersionFile[];
}
