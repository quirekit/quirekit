import type { QuireEditorState } from "@quirekit/core";
import type { QuireDrawingModelProfile, QuirePageModelProfile } from "../../../document-profile/types";
import type { QuireProseMirrorBlockInputOptions } from "../../prosemirror";
import type { QuireLayoutProviderExecutionLifecycle } from "../../../layout/providers";
import type { QuireDrawingTextFlowFrame, QuireDrawingTextFrameGeometry } from "@quirekit/layout/block-flow";
import type { DrawingExtent, DrawingTextFrameGrowth } from "@quirekit/drawing-geometry";
import type { QuireLayoutDocument } from "../../../layout/engine/types";
import type { QuireStorySourceLayout } from "../page-bands/types";

/** Canonical measured layout for one drawing-owned text-box story. */
export interface QuireWordDrawingTextStorySourceLayout extends QuireStorySourceLayout, QuireDrawingTextFrameGeometry {
  /** Stable persisted anchor object identity. */
  readonly objectId: string;
  /** Stable persisted drawing payload identity. */
  readonly drawingId: string;
  /** Stable persisted rich-text story identity. */
  readonly storyId: string;
  /** Native text fill opacity. */
  readonly opacity?: number;
  /** Axes that follow the reflowed text of an independent floating frame. */
  readonly autoFit?: DrawingTextFrameGrowth;
  /** Whether a table cell holds the frame. */
  readonly inTable?: boolean;
  /** Effective outer extent when content fitting changes the stored drawing frame. */
  readonly frameExtent?: DrawingExtent;
}

/** Options for compiling persisted text-box stories into canonical local layout. */
export interface CompileQuireWordDrawingTextStorySourcesOptions {
  /** Editor state containing anchors and the auxiliary story store. */
  readonly state: QuireEditorState;
  /** Block-input services shared with the body source collection pass. */
  readonly blockInputOptions: QuireProseMirrorBlockInputOptions;
  /** Default leaf block height used by recursive block layout. */
  readonly blockHeight: number;
  /** Vertical gap between story blocks. */
  readonly blockGap: number;
  /** Active provider lifecycle allocated for this snapshot pass. */
  readonly providerExecutionLifecycle: QuireLayoutProviderExecutionLifecycle;
  /** Page semantics listing the document's auxiliary stories. */
  readonly pageModel: QuirePageModelProfile;
  /** Drawing semantics reading text-box anchors. */
  readonly drawingModel: QuireDrawingModelProfile;
}

/** Candidate drawing story retained while scanning live source nodes. */
export interface QuireWordDrawingTextCandidate extends QuireDrawingTextFlowFrame, QuireDrawingTextFrameGeometry {
  /** Stable persisted anchor object identity. */
  readonly objectId: string;
  /** Stable persisted drawing payload identity. */
  readonly drawingId: string;
  /** Source position used to detect containing tables. */
  readonly position: number;
  /** Stored outer dimensions in drawing-local CSS pixels. */
  readonly extent: DrawingExtent;
  /** Floating objects can shrink without changing an inline reservation. */
  readonly floating: boolean;
  /** Supported frame growth axes, when placement does not impose a hard bound. */
  readonly textFrameGrowth?: DrawingTextFrameGrowth;
  /** Text fill opacity. */
  readonly opacity: number;
  /** Foreground inherited by text within this drawing. */
  readonly defaultColor?: string;
}

/** Options for attaching drawing-text story occurrences to accepted objects. */
export interface AttachQuireWordDrawingTextInstancesOptions {
  /** Repeated drawing text keyed by physical page and anchor. */
  readonly instances?: ReadonlyMap<number, ReadonlyMap<string, QuireWordDrawingTextStorySourceLayout>>;
  /** Already paginated body layout containing accepted anchor products. */
  readonly layoutDocument: QuireLayoutDocument;
  /** Canonical measured drawing-text story sources. */
  readonly sources: readonly QuireWordDrawingTextStorySourceLayout[];
}
