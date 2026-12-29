import type { SourceElement } from "../xml/types";

/** Status of the document-local target named by one Goto. */
export type ArchiveGotoStatus = "present" | "missing" | "ambiguous";

/** How firmly GB/T 42133-2022 asks for an item. */
export type OFDArchiveCheckLevel = "required" | "recommended" | "external";

/**
 * Outcome of one item: met, not met, not decidable from the file alone, or the one item a document that has not been
 * archived yet is expected to miss (its `DocType` is not `OFD-A`).
 */
export type OFDArchiveCheckStatus = "pass" | "fail" | "unverified" | "not-archived";

/** One GB/T 42133-2022 long-term preservation item checked against a package. */
export interface OFDArchiveCheckItem {
  /** Stable item identity. */
  readonly id: string;
  /** Clause of GB/T 42133-2022, such as `6.2.2 c`. */
  readonly clause: string;
  /** What the clause asks, in Chinese. */
  readonly title: string;
  /** Whether it is a requirement, a recommendation or needs evidence from outside the file. */
  readonly level: OFDArchiveCheckLevel;
  /** Outcome. */
  readonly status: OFDArchiveCheckStatus;
  /** What was found, in Chinese. */
  readonly detail: string;
  /** How archiving handles it, in Chinese. */
  readonly handling: string;
  /** Package entries where it was found, at most a few. */
  readonly locations: readonly string[];
}

/** Result of checking a package against GB/T 42133-2022. */
export interface OFDArchiveCheck {
  /** Whether the main entry declares `DocType="OFD-A"`. */
  readonly declared: boolean;
  /** Items in clause order. */
  readonly items: readonly OFDArchiveCheckItem[];
}

/** A package file one XML part names, as the archive check reads it. */
export interface ArchiveReference {
  /** Part that holds the location. */
  readonly path: string;
  /** What the target is, in the words the report uses. */
  readonly kind: string;
  /** Location as written. */
  readonly location: string;
  /** Resolved package member. Archive image bindings require an exact declared path. */
  readonly target?: string;
  /** Why the declared image is unavailable. Other same-name entries are diagnostic evidence only. */
  readonly imageIssue?: string;
  /** Expected standard root, `auto` for a signed or versioned XML member, or `opaque` for private data. */
  readonly part?: string;
}

/** A located archive finding. */
export interface ArchiveFinding {
  /** Actual package entry. */
  readonly path: string;
  /** Context within the entry. */
  readonly note: string;
}

/** Standard drawing evidence that the archive rules inspect. */
export interface ArchiveGraphics {
  /** Parts with unproved or still redundant clipping. */
  readonly clips: readonly string[];
  /** Parts with a native text object. */
  readonly text: readonly string[];
  /** Images that explicitly request interpolation. */
  readonly interpolated: readonly ArchiveFinding[];
}

/** Parsed standard package part and the file locations it declares. */
export interface ArchivePart {
  /** Root when the member is a recognized OFD XML part. */
  readonly root?: SourceElement;
  /** Outgoing file references. */
  readonly references: readonly ArchiveReference[];
}

/** Evidence obtained by walking the standard file references from OFD.xml. */
export interface ArchiveReachability {
  /** Standard XML parts inspected while following the reference graph. */
  readonly structural: ReadonlySet<string>;
  /** Members with no known connection to the entry point. */
  readonly disconnected: readonly string[];
  /** Missing, unreadable or opaque parts that could name more members. */
  readonly uncertain: readonly string[];
  /** Standard parts whose graphical contents could not be read. */
  readonly unreadableGraphics: readonly string[];
}
