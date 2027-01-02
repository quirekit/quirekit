import type { MindMapSelectionBounds, MindMapOverview } from "./runtime/overview/types";
import type { MindMapDocument, MindMapSnapshot, MindMapLayout, MindMapStructureCommand, MindMapStylePatch, MindMapFormatting, MindMapAnnotation, MindMapAnchorSide, MindMapTopicDetails, MindMapDetailsPatch, MindMapLabelColors, MindMapLabelColorsPatch, MindMapContentUpdate, MindMapPoint } from "@quirekit/mind-map";
import type { MindMapOutlineEntry } from "./runtime/outline/types";
import type { MindMapViewInsets } from "./runtime/search/types";
export type { MindMapOutlineEntry } from "./runtime/outline/types";

export type { MindMapBounds, MindMapSelectionBounds, MindMapOverviewTopic, MindMapOverview } from "./runtime/overview/types";

/** Commands whose persistent fields are admitted by the adapter. */
export type MindMapEditorCommand = "add-child" | "add-sibling" | "add-free" | "remove" | "toggle-collapse" | "edit-text" | "undo" | "redo" | MindMapStructureCommand;

/** How one command behaves beyond its document change. */
export interface MindMapCommandOptions {
  /** Whether a topic created by the command opens for typing on the canvas; true by default. Hosts with their own text field, such as an outline, pass false. */
  readonly editText?: boolean;
}

/** Topic content shown as a small mark after its text. */
export type MindMapDetailField = "link" | "note" | "kind" | "labels" | "ref";

/** What dragging empty canvas does: move the canvas, or draw a marquee that selects topics. */
export type MindMapPointerMode = "pan" | "select";

/** Derived UI state; reading it never serializes the document tree. */
export interface MindMapEditorState {
  /** Current main-root text, read directly without traversing or serializing the tree. */ readonly rootText: string;
  /** Current structure-command availability from selected parent/sibling geometry. */ readonly structure: Readonly<Record<MindMapStructureCommand, boolean>>;
  /** Layout completion generation; does not indicate a source mutation. */ readonly geometryVersion?: number;
  /** Current persisted layout, including undo/redo. */ readonly layout: MindMapLayout;
  /** Whether accepted source operations are still settling. */ readonly busy: boolean;
  /** Selected visible node identity, if any. */ readonly selectedId: string | null;
  /** Whether the selected node is the root. */ readonly selectedIsRoot: boolean;
  /** Number of selected visible topics; no source traversal required. */ readonly selectedCount: number;
  /** Selected relation, summary or boundary; exclusive with selected topics. */
  readonly selectedAnnotation?: { /** Annotation identity. */ readonly id: string; /** Annotation kind. */ readonly kind: MindMapAnnotation["kind"] } | null;
  /** Changes on each selection-set notification, even with the same first node and count. */ readonly selectionVersion: number;
  /** Whether a topic's text is being edited in place. */ readonly editingText?: boolean;
  /** Whether a node-text composition is active. */ readonly composing: boolean;
  /** Whether authoring is disabled. */ readonly readOnly: boolean;
  /** Whether undo is available. */ readonly canUndo: boolean;
  /** Whether redo is available. */ readonly canRedo: boolean;
  /** World-to-container scale. */ readonly scale: number;
  /** Horizontal translation in container CSS pixels. */ readonly x: number;
  /** Vertical translation in container CSS pixels. */ readonly y: number;
}

/** Presentation-only colors supplied by a host theme; never persisted on nodes. */
export interface MindMapAppearance {
  /** Brand/selection/connector color. */ readonly primary: string;
  /** Text on a solid brand background. */ readonly onPrimary: string;
  /** Ordinary node text. */ readonly text: string;
  /** Node surface color. */ readonly surface: string;
  /** Quiet branch fill. */ readonly soft: string;
  /** Node boundary color. */ readonly border: string;
  /** Product font family. */ readonly fontFamily: string;
}

/** A topic kind the host offers; `label` is shown on topics instead of the stored identifier. */
export interface MindMapTopicKindOption {
  /** Stored kind identifier, such as `case`. */ readonly value: string;
  /** Display name, such as 用例; defaults to the identifier. */ readonly label?: string;
  /** Short explanation shown beside the choice. */ readonly description?: string;
}

/** Browser mount options. The surrounding host keeps its own document and history. */
export interface SimpleMindMapOptions {
  /** Connected, nonzero-sized container in the current document. Its existing children are preserved. */
  readonly container: HTMLElement;
  /** Validated QuireKit document; the adapter never mutates it. */
  readonly document: MindMapDocument;
  /** Prevents authoring commands for this instance. */
  readonly readOnly?: boolean;
  /** What dragging empty canvas does; defaults to panning. */
  readonly pointerMode?: MindMapPointerMode;
  /** Accessible name for the independent editing surface. */
  readonly label?: string;
  /** UI language for transient hints and newly inserted topic defaults; existing content stays literal. */
  readonly locale?: string;
  /** Aborts loading or closes an existing instance. */
  readonly signal?: AbortSignal;
  /** Invalidates a draft without serializing it; selection and zoom do not call this. */
  readonly onChange?: (changeCount: number) => void;
  /** Passive draft invalidation, including uncommitted native input; does not read source or history. */
  readonly onDraftChange?: () => void;
  /** Receives a click on a topic mark, after its topic is selected. */
  readonly onOpenDetail?: (field: MindMapDetailField) => void;
  /** Reports errors from event-driven commands; direct method calls reject instead. */
  readonly onError?: (error: unknown) => void;
  /** @returns Completion of host-owned property drafts before native structural edits or snapshots. */
  readonly beforeMutation?: () => Promise<void>;
  /** @returns Captured property patches for synchronous native clipboard projection only. */
  readonly pendingContent?: () => MindMapContentUpdate;
  /** Theme projection independent of source data. */
  readonly appearance?: MindMapAppearance;
  /** Host-defined kinds whose display names replace identifiers in topic tags; read when the map is created. */
  readonly topicKinds?: readonly MindMapTopicKindOption[];
  /** Constant-sized selection/history/viewport state updates. */
  readonly onStateChange?: (state: MindMapEditorState) => void;
}

/** Browser editor with no exposed vendor objects or commands. */
export interface MindMapEditor {
  /** @returns Passive detached source including stable native text; null during composition or queued edits. Never commits or changes focus/history. */
  captureDraft(): MindMapDocument | null;
  /** @param document - Validated replacement content. @returns One undoable replacement preserving the host revision. */
  replaceDocument(document: MindMapDocument): Promise<void>;
  /**
   * Shows a version saved elsewhere in place, keeping the viewport and the selected topics that still exist.
   * It is not a local edit: no change is reported, and undo history restarts so it cannot revert someone else's work.
   * Allowed in read-only mode.
   * @param document - Validated version from the host.
   * @returns False when native text input or queued edits own the map; the host retries once they settle.
   */
  acceptDocument(document: MindMapDocument): Promise<boolean>;
  /** @returns Single-topic content, or null when selection is empty/ambiguous. */
  getDetails(): MindMapTopicDetails | null;
  /** @param update - Captured property drafts. @returns One atomic source/history update. */
  applyContent(update: MindMapContentUpdate): Promise<void>;
  /** @param patch - Explicit content edits. @param ids - Optional captured topic IDs. @returns One atomic content change. */
  setDetails(patch: MindMapDetailsPatch | null, ids?: readonly string[]): Promise<void>;
  /** @returns Colour per label text; labels without one use the neutral default. */
  getLabelColors(): MindMapLabelColors;
  /** @param patch - Colour per label text; null restores the default. @returns One undoable change of every topic carrying those labels. */
  setLabelColors(patch: MindMapLabelColorsPatch): Promise<void>;
  /** @returns Only current selected identities; never traverses the source tree. */
  getSelectedTopicIds(): readonly string[];
  /**
   * Replaces one topic's text, as if typed on the canvas.
   * @param id - Topic identity. @param text - Literal text, at most 10 000 characters.
   * @returns One undoable change; rejects for read-only, closed editors or a removed topic.
   */
  setTopicText(id: string, text: string): Promise<void>;
  /** @returns Detached semantic annotations without committing active text. */
  getAnnotations(): readonly MindMapAnnotation[];
  /** @param annotation - Complete object with stable identity. @returns One undoable insert or update. */
  putAnnotation(annotation: MindMapAnnotation): Promise<void>;
  /** @param id - Annotation identity. @returns One undoable removal. */
  removeAnnotation(id: string): Promise<void>;
  /** @returns Selected explicit formatting; null is mixed and absence is theme default. */
  getFormatting(): MindMapFormatting;
  /** @param patch - Explicit fields to apply to selected nodes; null clears every explicit field. @returns One undoable formatting change. */
  format(patch: MindMapStylePatch | null): Promise<void>;
  /** @returns Cached plain-text outline, built only on explicit demand after source changes; never commits active text. */
  getOutline(): readonly MindMapOutlineEntry[];
  /**
   * Highlights search matches and shows the current one: folded branches above it open in the view only,
   * never in the document or its history, and it is selected and moved into view without taking focus.
   * Allowed in read-only mode.
   * @param ids - Topics holding matches. @param id - Topic of the current match, or null.
   * @param reveal - False only repaints highlights, leaving folding, selection and the viewport alone.
   * @param insets - Canvas edges covered by host chrome, such as the find bar, kept clear of the current topic.
   * @returns Whether the current topic is drawn.
   */
  showMatches(ids: readonly string[], id: string | null, reveal?: boolean, insets?: MindMapViewInsets): Promise<boolean>;
  /** @returns Completion of removing highlights and folding again the branches opened for matches. */
  clearMatches(): Promise<void>;
  /** @param id - Stable target, including folded descendants. @param focus - Whether canvas focus follows.
   * @returns Whether the target was revealed; hidden readonly targets are left unchanged. */
  reveal(id: string, focus?: boolean): Promise<boolean>;
  /** @param target - Context event origin. @returns Whether a canvas menu may open after selecting its target. */
  prepareContextMenu(target: EventTarget | null): boolean;
  /** @param layout - Supported source layout. @returns One undoable layout change preserving the viewport. */
  setLayout(layout: MindMapLayout): Promise<void>;
  /** @param id - Stable branch identity. @returns One undoable fold of other branches. */
  focusBranch(id: string): Promise<void>;
  /** @returns Completion of fitting current visible selected subtrees. */
  fitSelection(): Promise<boolean>;
  /** @returns One cached visible geometry index per layout; never snapshots source or history. */
  getOverview(): MindMapOverview;
  /** @param point - Natural world point to place at the viewport center. */
  panTo(point: MindMapPoint): void;
  /** @returns Derived selection, history and viewport state without reading the tree. */
  getState(): MindMapEditorState;
  /** @param readOnly - Authoring mode; rejects while native composition is active. */
  setReadOnly(readOnly: boolean): void;
  /** @param locale - UI language; updates labels without ending composition or changing source/history. */
  setLocale(locale: string): void;
  /** Focuses the surface without changing its selected node. */
  focus(): void;
  /** @param scale - Absolute zoom ratio, clamped to 10%–300%. */
  setZoom(scale: number): void;
  /** @param mode - What dragging empty canvas does from now on; Space and the middle button always pan. */
  setPointerMode(mode: MindMapPointerMode): void;
  /** @returns Rectangle around the selected topics in world units (screen = view offset + world × scale), or null without a selection. */
  getSelectionBounds(): MindMapSelectionBounds | null;
  /**
   * @returns Control layer translated with the view in the same call that moves the drawing; a child at
   * `world × scale` follows panning without a frame of lag. Null once closed.
   */
  getOverlay(): HTMLElement | null;
  /**
   * Starts choosing the end of a relation from the single selected topic: the user clicks another
   * topic, or cancels with Escape or a click on empty canvas. Starting again cancels a pending choice.
   * @returns Target topic and the edge its arrow snapped to, or null when cancelled or not exactly one topic is selected.
   */
  pickRelationTarget(): Promise<{ readonly id: string; readonly side: MindMapAnchorSide } | null>;
  /** @param id - Relation, summary or boundary to select, clearing the topic selection; null deselects. */
  selectAnnotation(id: string | null): void;
  /** @param id - Annotation whose caption opens for in-place editing. */
  editAnnotationCaption(id: string): void;
  /** @returns Completion of fitting the latest content into the current viewport. */
  fit(): Promise<void>;
  /** @returns Completion of centering the latest content while preserving zoom. */
  center(): Promise<void>;
  /** @param appearance - Theme projection. @returns Completion of appearance rendering. */
  setAppearance(appearance: MindMapAppearance): Promise<void>;
  /**
   * Commits active text editing and reads a detached canonical document.
   * @returns Current source with the original host revision; rejects during composition.
   */
  getDocument(): Promise<MindMapDocument>;
  /**
   * Selects a visible node, optionally keeping the host's current focus.
   * @param id - Stable node identity.
   * @param focus - Whether to focus the surface; defaults to true.
   * @returns Whether the node was found among rendered nodes.
   */
  select(id: string, focus?: boolean): boolean;
  /**
   * Selects visible topics in one operation, leaving the current selection intact if any target is missing.
   * @param ids - Topic identities, with duplicates coalesced. An empty set clears the topic selection.
   * @param focus - Whether the canvas receives focus. Defaults to true.
   * @returns Whether every requested topic is visible and the selection is available.
   */
  selectTopics?(ids: readonly string[], focus?: boolean): boolean;
  /**
   * Runs one admitted command against the current selection.
   * @param command - QuireKit command name.
   * @returns Resolves after layout; rejects for readonly or closed editors.
   */
  execute(command: MindMapEditorCommand, options?: MindMapCommandOptions): Promise<void>;
  /**
   * Captures natural content bounds after current text and layout settle.
   * @returns Derived SVG snapshot; never returns after this instance closes.
   */
  exportSvg(): Promise<MindMapSnapshot>;
  /**
   * Re-measures the host container after a resize.
   * @returns Resolves after the new layout is ready.
   */
  resize(): Promise<void>;
  /**
   * Stops interaction immediately and releases resources after pending layout completes.
   * @returns The same completion promise on repeated calls.
   */
  destroy(): Promise<void>;
}
