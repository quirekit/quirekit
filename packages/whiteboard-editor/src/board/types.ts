import type { WorkspaceAPI } from "./extensions/types";
import type { QuireKitMenuAnchorPoint, QuireKitMenuEntry } from "@quirekit/ui";
import type { WhiteboardPage, WhiteboardDocument, WhiteboardInlinePreview, WhiteboardScene } from "@quirekit/whiteboard";
/** Drawing tools available through the native editor. */
export type WhiteboardTool = import("./model/types").Tool;
/** Small presentation state; no serialized scene during pointer movement. */
export interface WhiteboardEditorState {
  /** Current tool. */ readonly tool: string;
  /** Current viewport zoom. */ readonly zoom: number;
  /** Whether native composition is active. */ readonly composing: boolean;
}
/** One exact source and its static representation. */
export interface WhiteboardSnapshot {
  /** Frozen source. */ readonly scene: WhiteboardScene;
  /** PNG from this same source. */ readonly preview: WhiteboardInlinePreview;
}
/** One resolved canvas target. Dismiss or select only while this request is current. */
export interface WhiteboardContextMenu {
  /** Per-mount identity for successive openings at the same location. */ readonly id: number;
  /** Menu anchor in viewport CSS pixels. */ readonly point: QuireKitMenuAnchorPoint;
  /** Preferred width including space for keyboard shortcuts. */ readonly width: number;
  /** Preferred side of the target after checking room for the full menu. */ readonly placement: "right-start" | "left-start";
  /** Localized accessible name. */ readonly label: string;
  /** Actions available to this selection and permission. */ readonly items: readonly QuireKitMenuEntry[];
  /** @param value - Enabled action in this request. */ select(value: string): void;
  /** Dismiss without changing the artwork. */ close(): void;
}
/** A single property shared by the editable roots of the selection. */
export interface WhiteboardStyleGroup {
  /** Accessible property name. */ label: string;
  /** Native property or preset. */ key: string;
  /** Mixed selections have no active swatch. */ value: string | null;
  /** Text options and scalar sliders share the appearance popover and its focus lifecycle. */
  control?: "slider" | "choice" | "action";
  /** Localized options. */ items: { label: string; value: string }[];
  /** @param canvas - Preview target. @param value - Option. */ sample(canvas: HTMLCanvasElement, value: string): void;
  /** @param value - Preset applied to the current selection. */ commit(value: string | null): void;
}
/** Ordered projection inside one native toolbar, with one shared command owner. */
export type WhiteboardFormat = { label: string } & (
  | { kind: "command"; icon: string; caption?: { text: string }; execute: () => void; disabled?: boolean; pressed?: boolean; shortcut?: string[]; action?: string; className?: string; menu?: boolean; testId?: string }
  | { kind: "surface"; groups: WhiteboardStyleGroup[]; compact: () => boolean }
  | { kind: "size" | "appearance" | "select" | "brush"; sample?: (canvas: HTMLCanvasElement, value: string) => void; opened?: () => void; items: {label: string; value: string}[]; value: string | null; commit: (value: string | null) => void; width?: string }
  | { kind: "color"; icon: string; color: string; resetLabel: string; commit: (value: string) => void }
);
/** Host-rendered controls. The board owns commands and placement; Vue and React own focus and popovers. */
export type WhiteboardControl = { target: HTMLElement; label: string; key?: string } & (
  | { kind: "pageHint"; triggerId: string }
  | { kind: "overview"; name: string; count: string; execute: (button: HTMLElement) => void }
  | { kind: "remove"; title: string; execute: () => void }
  | { kind:"data";value:string }
  | { kind:"commands"; groups:import("@quirekit/ui/shared").QuireKitCommandPaletteGroup[]; run:(key:string)=>void }
  | { kind: "crop"; src:string; value:import("@quirekit/ui/shared").QuireKitImageCrop; change:(value:import("@quirekit/ui/shared").QuireKitImageCrop | undefined)=>void }
  | { kind: "search"; value: string; change: (value: string) => void }
  | { kind: "workshopFrame"; body: (el:unknown)=>void; header: (el:unknown)=>void; close:()=>void }
  | { kind: "ballot"; text:string; count:number; chosen:boolean; icon:string; execute:()=>void }
  | { kind: "field"; placeholder?: string; value: string; limit: number; list?: string | undefined }
  | { kind: "action"; icon: string; disabled?: boolean; primary?: boolean; execute: () => void }
  | { kind:"reader"; text:string; close:()=>void }
  | { kind: "illustration" }
  | { kind: "toolbar"; utilities?: boolean; bindRow?: (row: HTMLElement | null) => void; items: WhiteboardFormat[] }
  | { kind: "modes"; items: {label:string; value:string}[]; value: string | null; commit: (value: string | null) => void }
  | { kind: "button"; icon: string; disabled: boolean; menu?: boolean; execute: () => void }
  | { kind: "tool"; tool: WhiteboardTool; icon: string; artwork?: string; shortcut: string; hint: string; active: () => boolean; execute: () => void }
);
export type WhiteboardControlGroup = "extension" | "show" | "workshopFrame" | "workshop" | "history" | "pages" | "pageHint" | "commands" | "prompt" | "crop" | "textWidth" | "selection" | "tools" | "library" | "note" | `web:${string}`;

/** Browser mount inputs, isolated per instance. */
export interface WhiteboardEditorOptions {
  /** Omit for the standard kit. Explicit lists replace the preset for this mount. */
  readonly extensions?: readonly import("@quirekit/whiteboard-core").AnyExtension[] | undefined;
  /** Host-owned file capabilities. Omit to work entirely offline. */ readonly fileSource?: import("./files/types").WhiteboardFileSource | null | undefined;
  /** Optional exact HTTPS origins for interactive web cards. An empty list keeps every card static. */
  readonly embedOrigins?: readonly string[] | undefined;
  /** Optional host transport. Content is shared only after explicit connection. */
  readonly transport?: import("./collaboration/types").WhiteboardTransport | undefined;
  /** Empty host owned by the caller. */ readonly container: HTMLElement;
  /** Page identity and name owned by a paged file. Limit the canvas to editing that single scene. */
  readonly bookPage?: Pick<WhiteboardPage, "id" | "title"> | undefined;
  /** Detached initial document. */ readonly document: WhiteboardDocument;
  /** Host interface language; defaults to Simplified Chinese. */ readonly locale?: string;
  /** Host color scheme. */ readonly theme?: "light" | "dark";
  /** Current permission. */ readonly readOnly?: boolean;
  /** Optional lifecycle cancellation. */ readonly signal?: AbortSignal;
  /** @param menu - Active request or undefined on dismissal. */ readonly onContextMenu?: (menu: WhiteboardContextMenu | undefined) => void;
  /** @param task - Current page menu or dialog. Omit to use the native DOM fallback. */ readonly onPageTask?: (task: import("./pages/types").WhiteboardPageTask | undefined) => void;
  /** @param group - Changed controls. @param controls - Native component outlets. Omit for the standalone DOM controls. */
  readonly onControls?: (group: WhiteboardControlGroup, controls: WhiteboardControl[]) => void;
  /** @param book - Whether a named or multi-page source needs the native file format. @param regions - Number of active-page crops. @param pdf - Whether the original is a PDF. */ readonly onFileModeChange?: (book: boolean, regions: number, pdf: boolean) => void;
  /** Lightweight source invalidation. */ readonly onChange?: () => void;
  /** @param state - Tool and viewport projection. */ readonly onStateChange?: (state: WhiteboardEditorState) => void;
}
/** Visible part of the active page. */
export interface WhiteboardView {
  /** Active page. */ readonly pageId: string;
  /** Scene position at the center of the viewport. */ readonly point: import("./model/types").Point;
  /** Zoom factor. */ readonly k: number;
  /** Whether the page follows the viewport automatically. */ readonly fitted: boolean;
}
/** Isolated whiteboard runtime, loaded only while authoring. */
export interface WhiteboardEditor extends WorkspaceAPI<readonly []> {
  /** Accept additional topic formats only when a converter is installed. */
  readonly professionalFormats?: boolean;
  /** PDF pages have an immutable crop and export as a full, composited page. */
  readonly hasPdf?: boolean;
  /** Optional renderers for region exports using the same projections as the workspace. */
  readonly inkRenderers?: import("@quirekit/whiteboard-core").InkRenderers;
  /** Whether the installed kit delegates camera placement to the host. */
  readonly fixedViewport?: boolean;
  /** @returns Local page and camera without touching native input. */ captureView?(): import("./pages/types").WhiteboardBookmark;
  /** @param view - Previously observed local page and camera. */ restoreView?(view: import("./pages/types").WhiteboardBookmark): void;
  /** @returns Passive native source, or null during IME/pointer input; never blurs, paints PNGs or changes history. */ captureDraft(): WhiteboardScene | null;
  /** @param transport - Explicit connection for this room. @param baseline - Validated initial snapshot shared by all members.
   * @returns Disconnect this connection without discarding the current board.
   */
  connectRoom?(transport: import("./collaboration/types").WhiteboardTransport, baseline: WhiteboardDocument): () => void;
  /** @returns Frozen source after native input has committed. */ getScene(): Promise<WhiteboardScene>;
  /** @returns The detached active page after committing pending input. */
  getPage(): WhiteboardPage;
  /** @param pageId - Optional page guard. @returns Current group-expanded IDs without rendering a snapshot. */
  getSelectedIds?(pageId?: string): readonly string[];
  /** @param kind - Graphic type. @returns Localized label for uncaptioned graphics. */
  objectName?(kind:string):string|undefined;
  /** @param listener - Selection or source changed. @returns Unsubscribe. */
  onSelectionChange?(listener: () => void): () => void;
  /** @param listener - Called only when the active page source changes, with a deferred snapshot. @returns Unsubscribe. */
  onPageChange?(listener: (read:()=>WhiteboardPage)=>void):()=>void;
  /** @param original - Snapshot taken before editing. @param scene - Proposed page content. @param newTitle - Insert as a new page if supplied. @returns Whether the original page was still current and writable. */
  applyPage(original: WhiteboardPage, scene: WhiteboardScene, newTitle?: string): boolean;
  /** @returns A single-page PNG and its exact source. */
  snapshotPage(): Promise<WhiteboardSnapshot>;
  /** @returns Selected objects and only their image dependencies. Rejects an empty selection. */
  snapshotSelection(): Promise<WhiteboardSnapshot>;
  /** @returns Source and PNG produced together. */ snapshot(): Promise<WhiteboardSnapshot>;
  /** @param file - Markdown, text outline or native mind map. @returns One additive import without replacing the book. */
  insertTopics?(file: File): Promise<void>;
  /** @param source - Exchange file contents. @returns Completion after validation and replacement. */ importScene(
    source: string
  ): Promise<void>;
  /** @param tool - Drawing mode. */ setTool(tool: WhiteboardTool): void;
  /** @param value - Current permission. */ setReadOnly(value: boolean): void;
  /** @param origins - Exact HTTPS origins allowed for user-activated frames. */
  setEmbedOrigins?(origins: readonly string[] | undefined): void;
  /** @param source - Replaces host permissions, cancelling stale operations and dropping authorized previews. */
  setFileSource(source: import("./files/types").WhiteboardFileSource | null | undefined): void;
  /** @param relations - Lines between file cards, or null to hide them. They never enter the document or an export. */
  setFileRelations?(relations: readonly import("./files/types").WhiteboardFileRelation[] | null | undefined): void;
  /** @param fileIds - Changed originals. Omit to reread every loaded card. Old content stays until the new reading arrives. */
  refreshFiles?(fileIds?: readonly string[]): void;
  /** @returns The visible page area, also while it is fitted. */
  getView?(): WhiteboardView;
  /** @param listener - Called at most once per painted frame after the view changed. @returns Unsubscribe. */
  onViewChange?(listener: (view: WhiteboardView) => void): () => void;
  /** @param value - Presentation theme; never persisted in source. */ setTheme(value: "light" | "dark"): void;
  /** @param value - Host interface language; never changes document content. */ setLocale(value: string): void;
  /** @returns Current manual view in scene coordinates, or null when auto-fitting. */
  getViewport?(): import("./model/types").ViewAnchor | null;
  /** @param view - Detached bookmark for the current page. Does not edit or persist the document. */
  restoreViewport?(view: import("./model/types").ViewAnchor): void;
  /** Fits all content to the visible host. */ fit(): void;
  /** @param factor - Relative zoom multiplier. */ zoom(factor: number): void;
  /** @param source - Exact document, page and current object revisions. @returns The result before changing selection. */
  revealSource?(source:import("@quirekit/whiteboard-core").TaskSource):"shown"|"changed"|"missing";
  /** Returns keyboard input to the drawing surface. */ focus(): void;
  /** Releases the drawing surface and all input listeners. */ destroy(): void;
}
