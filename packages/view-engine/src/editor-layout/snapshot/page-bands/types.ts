import type { QuireTextMeasurer } from "@quirekit/layout/text";
import type { QuireRect } from "@quirekit/renderer";
import type { SectionLayoutContext } from "../sections/types";
import type { QuireWordDrawingTextStorySourceLayout } from "../word-drawing-text/types";
import type { QuireInlineSourceVisualOccurrenceGap } from "@quirekit/layout/inline";
import type { QuireInlinePlacementGap } from "@quirekit/layout/inline";
import type { QuireRetainedRegionProducts } from "../../../layout/region-products";
import type { QuireLayoutDocument, QuirePaginationTextDiagnostic } from "../../../layout/engine/types";
import type { QuireLayoutAnchor, QuireLayoutContainer } from "../../../layout/engine/types";
import type {
  QuireInlineSourceCapabilitySidecar
} from "../../../layout/engine/inline/source-capability";
import type { QuirePageGeometry } from "@quirekit/layout/pagination";
import type { Node as ProseMirrorNode } from "@quirekit/pm";
import type {
  QuireDrawingModelProfile,
  QuirePageBand,
  QuirePageModelProfile,
  QuirePageSection
} from "../../../document-profile/types";

/** Options for attaching derived story occurrences to paginated body layout. */
export interface AttachQuirePageBandInstancesOptions {
  /** Only frames with page-sensitive text need occurrence-specific products. */
  readonly drawingFields?: {
    /** Drawing semantics for rebuilding an auto-sized anchor. */
    readonly model: QuireDrawingModelProfile;
    /** Canonical text story by anchor. */
    readonly sources: ReadonlyMap<string, QuireWordDrawingTextStorySourceLayout>;
    /** Instance products owned by this projection. */
    readonly instances: Map<number, Map<string, QuireWordDrawingTextStorySourceLayout>>;
  };
  /** Actual multi-section page owner and final whole-document page count. */
  readonly sectionContext?: SectionLayoutContext | undefined;
  /** Shared ProseMirror document containing the section and story references. */
  readonly documentNode: ProseMirrorNode;
  /** Already paginated body layout document. */
  readonly layoutDocument: QuireLayoutDocument;
  /** Canonical measured story sources from the infinite-layout pass. */
  readonly sources: readonly QuirePageBandStorySourceLayout[];
  /** Canonical measurer shared with source paragraph layout. */
  readonly textMeasurer: QuireTextMeasurer;
  /** Page semantics supplied by the document profile. */
  readonly pageModel: QuirePageModelProfile;
  /** Document-space projection window; pages outside it receive no occurrences. */
  readonly clipRects?: readonly QuireRect[] | undefined;
}

/** Renderer-neutral measured layout and drawing inputs for one story. */
export interface QuireStorySourceLayout {
  /** Story-local measured layout with global document ranges. */
  readonly layout: QuireLayoutContainer;
  /** Logical inline source anchors collected once from persisted story intent. */
  readonly anchors: readonly QuireLayoutAnchor[];
  /** View capability sidecars paired with the logical story anchors. */
  readonly sourceCapabilities: readonly QuireInlineSourceCapabilitySidecar[];
}

/** Canonical measured layout for one auxiliary story shown in a page band. */
export interface QuirePageBandStorySourceLayout extends QuireStorySourceLayout {
  /** Stable persisted story id. */
  readonly storyId: string;
  /** Band the story belongs to. */
  readonly kind: QuirePageBand;
}

/** Options for resolving band-aware physical page body rectangles. */
export interface ResolveQuirePageBandPageGeometryOptions {
  /** Section owning the pages; omission uses the page model's leading section. */
  readonly section?: QuirePageSection | undefined;
  /** Shared document containing the section and story references. */
  readonly documentNode: ProseMirrorNode;
  /** Base clone-safe page geometry derived from section margins or explicit input. */
  readonly pageGeometry: QuirePageGeometry;
  /** Canonical measured story sources produced by the current layout pass. */
  readonly sources: readonly QuirePageBandStorySourceLayout[];
  /** Page semantics supplied by the document profile. */
  readonly pageModel: QuirePageModelProfile;
}

/** Inline drawing products owned by one projected story occurrence. */
export interface QuireStoryDrawingProducts {
  /** Page-local inline visual occurrences compiled from story source anchors. */
  readonly anchors: readonly QuireLayoutAnchor[];
  /** Source capabilities paired with the active page-local occurrences. */
  readonly sourceCapabilities: readonly QuireInlineSourceCapabilitySidecar[];
  /** Typed failures encountered while projecting source anchors onto the page. */
  readonly occurrenceGaps: readonly QuireInlineSourceVisualOccurrenceGap[];
  /** Retained products compiled for page-local floating-object occurrences. */
  readonly regionProducts: QuireRetainedRegionProducts;
  /** Typed failures encountered while placing projected floating objects. */
  readonly placementGaps: readonly QuireInlinePlacementGap[];
}

/** Complete products created while instantiating one persisted story on one page. */
export interface QuirePageBandStoryInstanceResult extends QuireStoryDrawingProducts {
  /** Text policies whose source geometry remains authoritative. */
  readonly paginationTextDiagnostics?: readonly QuirePaginationTextDiagnostic[] | undefined;
  /** Translated and reidentified page-local story layout. */
  readonly instance: QuireLayoutContainer;
}
