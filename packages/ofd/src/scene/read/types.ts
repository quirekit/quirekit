import type { OFDSourceDocument } from "../../preservation/source";
import type { SourceElement } from "../../preservation/xml/types";
import type { OFDSceneDiagnostic, OFDSceneFont, OFDSceneDocument, OFDScenePage } from "../types";
import type { SealPicture } from "../signatures/types";

/** Proof and display data retained for one current physical page. */
export interface ScenePageSnapshot {
  /** Native page identity, independent of display order. */
  readonly id: string;
  /** Owning document declaration. */
  readonly documentPath: string;
  /** Complete package dependencies used to derive this page. */
  readonly dependencies: ReadonlySet<string>;
  /** Resolved immutable page output. */
  readonly page: OFDScenePage;
  /** Page-local compatibility messages. */
  readonly diagnostics: readonly OFDSceneDiagnostic[];
  /** Visited graphics, including invisible and template graphics, for the global limit. */
  readonly graphicCount: number;
}

/** One reader-owned scene revision with no retained history chain. */
export interface SceneSnapshot {
  /** Canonical source used for exact entry comparison. */
  readonly source: OFDSourceDocument;
  /** Read-only display output. */
  readonly scene: OFDSceneDocument;
  /** Document drawing declarations, excluding business data and ID allocation. */
  readonly documents: ReadonlyMap<string, string>;
  /** Current pages and their dependency proofs. */
  readonly pages: ReadonlyMap<string, ScenePageSnapshot>;
  /** Validated trees keyed by the exact entry bytes retained by this reader. */
  readonly roots: WeakMap<Uint8Array, SourceElement>;
  /** Current dependency payloads shared across pages and unchanged reads. */
  readonly assets: ReadonlyMap<string, Uint8Array | undefined>;
}

/** Resolved resource indexes for one page or reusable template. */
export interface SceneResources {
  /** Embedded and logical fonts. */
  readonly fonts: Map<string, OFDSceneFont>;
  /** Raster media resources and their normalized paths. */
  readonly images: Map<string, string>;
  /** Audio/video locations. Loading the actual bytes belongs to user activation. */
  readonly media: Map<string, { readonly type: "Audio" | "Video"; readonly path: string; readonly format?: string }>;
  /** Reusable compound graphics. */
  readonly composites: Map<string, SourceElement>;
  /** Reusable drawing parameter declarations. */
  readonly drawParams: Map<string, SourceElement>;
  /** Color-space declarations. */
  readonly colorSpaces: Map<string, SourceElement>;
  /** Document default colour-space declaration when present. */
  readonly defaultColorSpace?: SourceElement;
}

/** One bounded scene-read lifetime. */
export interface SceneContext {
  /** Decoded unverified appearance cache, shared across pages for this read only. */
  readonly sealPictures: Map<string, SealPicture | Error>;
  /**
   * Reads a bounded embedded OFD with independent resource and object identities.
   * @param scope - Containing signature asset path.
   * @param bytes - Embedded archive.
   * @returns Isolated single-page scene.
   */
  readonly readEmbedded: (scope: string, bytes: Uint8Array) => OFDSceneDocument;
  /** Immutable source revision. */
  readonly source: OFDSourceDocument;
  /** Collected preview limitations. */
  readonly diagnostics: OFDSceneDiagnostic[];
  /** Resource-file cache scoped to the current read. */
  readonly resources: Map<string, SceneResources>;
  /** Number of visited graphic objects. */
  graphicCount: number;
  /**
   * Reads an asset while declaring this page's exact dependency.
   * @param path - Normalized package path.
   * @returns Current owned scene bytes, or undefined for a missing resource.
   */
  readonly readEntry: (path: string) => Uint8Array | undefined;
  /**
   * Loads an OFD XML entry through the namespace-aware preservation parser.
   * @param path - Normalized package path.
   * @returns Validated element graph.
   */
  readonly xml: (path: string) => SourceElement;
}
