import type { DrawingFrameRect } from "@quirekit/drawing-geometry";
import type { WorkbookGridOutlineProjection } from "./presentation/outline/types";
import type { FUniver } from "@univerjs/core/facade";
import type { WorkbookAddress, WorkbookAppearance, WorkbookAutoFilter, WorkbookCellImages, WorkbookCommandCall, WorkbookDimensionAxis, WorkbookDrawingAnchor, WorkbookDrawingGroupRef, WorkbookDrawingPicture, WorkbookDrawingSource, WorkbookFloatingShape, WorkbookRange, WorkbookRevisionEvent, WorkbookSession, WorkbookSourceTable,
  WorkbookFillOptions, WorkbookReceipt, WorkbookRowProjection, WorkbookTextRange, WorkbookTextStyle, WorkbookTextStylePatch } from "@quirekit/workbook";
import type { WorkbookGridContextRequest } from "./context-menu/types";
import type { GridPasteAction } from "./clipboard/types";
import type { GridScrollAnchor, WorkbookGridFilterHeaderProjection, WorkbookGridPivotButton, WorkbookGridPivotFieldHeader, WorkbookGridPivotSlicer, WorkbookGridReadingEffects, WorkbookGridReadingProjection } from "./presentation/viewport/types";

/** Workbook facade exposed by the installed sheet preset. */
export type UniverGridWorkbook = ReturnType<FUniver["createWorkbook"]>;

/** Worksheet facade used for selection and viewport projection. */
export type UniverGridWorksheet = ReturnType<UniverGridWorkbook["getActiveSheet"]>;

/** Selection projected from the active workbook viewport. */
export interface WorkbookGridSelection {
  /** Active rectangular range. */
  readonly range: WorkbookRange;
  /** All selected areas, including the active range, when more than one is selected. */
  readonly ranges?: readonly WorkbookRange[];
  /** Active cell within the range. */
  readonly cell: WorkbookAddress;
  /** Header selection semantics within the mounted worksheet. */
  readonly axis?: "row" | "column" | undefined;
}

/** Whole-axis move proposed by a completed native selection-border drag. */
export interface WorkbookGridAxisMoveRequest {
  /** Original selected band, with the visible extent in the perpendicular direction. */
  readonly target: WorkbookRange;
  /** Axis selected at the start of the gesture. */
  readonly axis: WorkbookDimensionAxis;
  /** One-based final position of the first moved row or column. */
  readonly destination: number;
  /** Workbook revision captured before the pointer gesture. */
  readonly revision: number;
}

/** Character selection in an active cell editing surface, independent of the grid rectangle. */
export interface WorkbookGridTextEditing {
  /** Null when only a caret is present or the draft is not text. */
  readonly selected: WorkbookTextRange | null;
  /** Effective font at the first selected character. */
  readonly format: WorkbookTextStyle;
  /** @param patch - Inline formatting on the selected characters. @returns Whether the live draft accepted it. */
  apply(patch: WorkbookTextStylePatch): boolean;
  /** @param text - Text to insert at the caret or to replace the character selection.
   * @returns Whether the live draft accepted the text. */
  insertText?(text: string): boolean;
  /** @returns Whether closing the active editor would discard a change to its contents or formatting. */
  hasChanges?(): boolean;
  /** Finishes this draft through the workbook edit queue before a file snapshot is taken.
   * @returns Whether the draft was accepted or unchanged. */
  commitForSave?(): Promise<boolean>;
  /** Present when leaving the cell needs an acknowledged write. A rejected draft keeps ownership of focus.
   * @returns Whether to continue the requested navigation. */
  commitBeforeNavigation?(): Promise<boolean>;
  /** Confirms the draft across its original visible selection in one workbook revision.
   * @returns Whether the entry was accepted without discarding any later input. */
  commitToSelection?(): Promise<boolean>;
  /** Returns keyboard focus to this editing surface after a toolbar command. */
  focus(): void;
}

/** Clipped rectangle relative to the grid mount point, in CSS pixels. */
export interface WorkbookGridRectangle {
  /** Left boundary after pane and viewport clipping. */
  readonly left: number;
  /** Right boundary after pane and viewport clipping. */
  readonly right: number;
  /** Top boundary after pane and viewport clipping. */
  readonly top: number;
  /** Bottom boundary after pane and viewport clipping. */
  readonly bottom: number;
}

/** Visible portion of a worksheet cell in the grid mount point's CSS pixels. */
export interface WorkbookGridCellAnchor extends WorkbookGridRectangle {
  /** Owning worksheet cell. */
  readonly cell: WorkbookAddress;
}

/** Logical worksheet range supplied by an overlay owner. */
export interface WorkbookGridOverlayRange {
  /** Stable identity linking visible fragments to their host overlay. */
  readonly id: string;
  /** Inclusive rectangle in sheet coordinates. */
  readonly range: WorkbookRange;
}

/** Visible pane fragments of a requested worksheet overlay. */
export interface WorkbookGridOverlayProjection {
  /** Identity supplied when the range was registered. */
  readonly id: string;
  /** Nonempty rectangles in pane order, clipped to the local viewport. */
  readonly rectangles: readonly WorkbookGridRectangle[];
}

/** Selection and scroll anchors kept while a positional edit replaces the projection. */
export interface WorkbookGridPosition {
  /** Active rectangle and its anchor. */
  readonly selection: WorkbookGridSelection;
  /** First scrolling cell and its clipping when available. */
  readonly viewport?: (WorkbookAddress & GridScrollAnchor) | undefined;
}

/** Focused drawing in the worksheet, independent of the cell selection. */
export interface WorkbookGridDrawingSelection {
  /** Present when the drawing is a chart owned by the workbook's edit model. */
  readonly chartId?: string | undefined;
  /** Present when the selected raster is an editable floating picture. */
  readonly pictureId?: string | undefined;
  /** Present when the selected object is an editable shape or text box. */
  readonly shapeId?: string | undefined;
  /** Outermost persisted group that takes focus with this object. */
  readonly group?: WorkbookDrawingGroupRef | undefined;
  /** Sheet containing the drawing. */
  readonly sheetId: string;
  /** Name announced by the workbench. */
  readonly label: string;
  /** Local data bindings available to highlight and navigate. */
  readonly sources: readonly WorkbookDrawingSource[];
}

/** Selection published by the grid after an object takes focus. */
export interface WorkbookGridDrawingFocus extends WorkbookGridDrawingSelection {
  /** Selected drawing members, including every member of a focused group. */
  readonly members?: readonly WorkbookGridDrawingSelection[];
}

/** One rendering resource attached to a worksheet layout. */
export interface WorkbookGridDrawing {
  /** Worksheet coordinates for the drawing and its end bounds. */
  readonly anchor: WorkbookDrawingAnchor;
  /** The bitmap includes its authored surface, including any transparent areas. */
  readonly hasOwnFrame?: true;
  /** Raster placement as fractions of the anchor frame, including any ink outside the anchor. */
  readonly rasterFrame?: DrawingFrameRect;
  /** Selection semantics; omitted for decorative drawings. */
  readonly selection?: WorkbookGridDrawingSelection;
  /** @param width - CSS pixel width. @param height - CSS pixel height. @param signal - Workbook lifetime.
   * @returns Raster data URL ready for the worksheet canvas. */
  readonly render: (width: number, height: number, signal: AbortSignal) => Promise<string>;
}

/** A fixed or cell-anchored source picture painted over the worksheet. */
export interface WorkbookGridPicture {
  /** Two markers with offsets in unscaled worksheet pixels. */
  readonly anchor: WorkbookDrawingAnchor;
  /** False when dragging must commit the extent relative to a single origin cell. */
  readonly resizeWithCells?: boolean | undefined;
  /** Local raster media and its visual transform. */
  readonly picture: WorkbookDrawingPicture;
  /** Optional authoring focus for this image. */
  readonly selection?: WorkbookGridDrawingSelection;
}

/** Grid hit and paint metrics of a directed worksheet path. */
export interface WorkbookGridConnectorOutline {
  /** Actual ink in unrotated coordinates relative to the frame. */
  readonly bounds: DrawingFrameRect;
  /** @param x - Local horizontal position. @param y - Local vertical position.
   * @param tolerance - Extra selection radius in worksheet pixels. @returns Whether the point hits visible ink. */
  readonly hit: (x: number, y: number, tolerance: number) => boolean;
}

/** A vector shape painted directly over worksheet cells. */
export interface WorkbookGridShape {
  /** Worksheet coordinates for both frame corners. */
  readonly anchor: WorkbookDrawingAnchor;
  /** Native geometry and text used by the worksheet and exported output. */
  readonly shape: WorkbookFloatingShape;
  /** Selection semantics for an editable model object. */
  readonly selection?: WorkbookGridDrawingSelection;
  /** @param width - Local horizontal span. @param height - Local vertical span. @param preview - Unpublished connector shape.
   * @returns Shared visible outline, or undefined if the path has no ink. */
  readonly connectorOutline?: (width: number, height: number, preview?: WorkbookFloatingShape) => WorkbookGridConnectorOutline | undefined;
  /** @param target - Current clipped worksheet canvas. @param x - Frame left. @param y - Frame top.
   * @param width - Unscaled width. @param height - Unscaled height. @param preview - Unpublished connector geometry. */
  readonly paint: (target: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, preview?: WorkbookFloatingShape) => void;
}

/** The ordered objects that can occupy a worksheet drawing part. */
export type WorkbookGridObject = WorkbookGridDrawing | WorkbookGridPicture | WorkbookGridShape;

/** Host tool accepting the final selection from an explicit worksheet gesture. */
export interface WorkbookGridCellSelectionTool {
  /** @returns Whether the active tool owns cell selection input and suppresses in-cell controls. */
  isActive(): boolean;
  /** @returns A callback for the completed native rectangle, if the tool can capture this gesture. */
  begin(): ((selection: WorkbookGridSelection) => void) | undefined;
}

/** Effective filters displayed by one mounted workbook view. */
export interface WorkbookGridFilterView {
  /** @param sheetId - Worksheet owner. @param table - Native table, when present. @returns Effective displayed conditions. */
  read(sheetId: string, table?: WorkbookSourceTable): WorkbookAutoFilter | null;
  /** @param sheetId - Worksheet owner. @returns Ascending physical rows hidden by this view's filters. */
  rows(sheetId: string): readonly number[];
  /** @param sheetId - Worksheet owner. @returns Session-local source and display coordinates, when sorted. */
  rowProjection?(sheetId: string): WorkbookRowProjection | undefined;
}

/** Interface language of a workbook viewport. */
export type WorkbookGridLocale = "zh-CN" | "en";

/** Local display controls. Zooming by touch does not modify the authored worksheet or its undo history. */
export interface WorkbookGridTouchZoom {
  /** Worksheet currently projected. */
  readonly sheetId: string;
  /** Actual native viewport percentage. */
  readonly percent: number;
  /** @param percent - Requested display percentage. @returns Whether this viewport still accepts the change. */
  readonly set: (percent: number) => boolean;
}

/** Host-owned inputs and callbacks for one workbook viewport. */
export interface WorkbookGridOptions {
  /** Initial interface language. */
  readonly locale?: WorkbookGridLocale | undefined;
  /** Grid mount point in the host document. */
  readonly parent: HTMLElement;
  /** Authority for the visible worksheet inputs and calculated values. */
  readonly workbook: WorkbookSession;
  /** Optional host-owned local filter projection. The workbook retains its published state. */
  readonly filterView?: WorkbookGridFilterView | undefined;
  /** @param address - Native cell about to open its editor. @returns Whether host permissions allow editing. */
  readonly canEditCell?: ((address: WorkbookAddress) => boolean) | undefined;
  /** Keep the cell draft during navigation until the host acknowledges the edit, including in shared rooms. */
  readonly awaitEditConfirmation?: boolean | undefined;
  /** @param address - Native cell targeted by a double-click. @returns Whether a host action replaces editing. */
  readonly onCellDoubleClick?: ((address: WorkbookAddress) => boolean) | undefined;
  /** @param address - Cell whose touch double tap requests the host formula editor. Enables touch navigation. */
  readonly onTouchEdit?: ((address: WorkbookAddress) => void) | undefined;
  /** @returns Whether a resize should keep the host's current cell draft in view. */
  readonly isTouchEditing?: (() => boolean) | undefined;
  /** @param zoom - Local magnification controls when the host supports pinch gestures. */
  readonly onTouchZoom?: ((zoom: WorkbookGridTouchZoom) => void) | undefined;
  /** Static presentation from the source workbook. */
  readonly appearance?: WorkbookAppearance | undefined;
  /** Embedded image values from the retained source file. */
  readonly cellImages?: WorkbookCellImages | undefined;
  /** Optional file drawings rendered inside the worksheet. */
  readonly drawings?: readonly WorkbookGridObject[] | undefined;
  /** @param event - Committed revision since the last update, with no event for initial render. @returns Current drawing resources. */
  readonly projectDrawings?: ((event?: WorkbookRevisionEvent) => readonly WorkbookGridObject[]) | undefined;
  /** @param selection - New active rectangle and cell. */
  readonly onSelection: (selection: WorkbookGridSelection) => void;
  /** Allows a host selection tool to receive completed cell gestures when activated. */
  readonly cellSelectionTool?: WorkbookGridCellSelectionTool;
  /** @param request - Native sheet target and viewport position for the host's menu. */
  readonly onContextMenu?: (request: WorkbookGridContextRequest) => void;
  /** @param request - Native move gesture for canonical workbook validation and publication. */
  readonly onAxisMove?: (request: WorkbookGridAxisMoveRequest) => void;
  /** @param source - Whole band copied at the current revision, or undefined when cleared. */
  readonly onCopiedAxis?: (source: WorkbookGridAxisClipboard | undefined) => void;
  /** @param action - Paste mode chosen before clipboard access was denied.
   * @param range - Display target for the paste prompt.
   * @param receive - Pass clipboardData during the user paste event, or null to cancel.
   * @param signal - Close the prompt when the request ends or a new action supersedes it. */
  readonly requestPaste?: (action: GridPasteAction, range: WorkbookRange, receive: (data: DataTransfer | null) => void, signal: AbortSignal) => void;
  /** @param source - Local cut selection awaiting paste, or undefined when completed or cancelled. */
  readonly onPendingCut?: (source: WorkbookRange | undefined) => void;
  /** @param edit - Active cell text editor, or null on exit. */
  readonly onTextEditing?: (edit: WorkbookGridTextEditing | null) => void;
  /** @returns The active input belonging to this mount, including an external formula bar. */
  readonly activeTextEditing?: () => WorkbookGridTextEditing | null;
  /** @param event - Pointer action on a host-owned control. @returns Whether it operates on the live draft. */
  readonly retainTextOnPointer?: (event: PointerEvent) => boolean;
  /** @param cell - Current active cell or null when a cell cannot own the overlay.
   * @param read - Reads clipped geometry only when the host needs it. */
  readonly onCellAnchor?: (cell: WorkbookAddress | null, read?: () => WorkbookGridCellAnchor | null) => void;
  /** @param heading - Visible letter heading for the active column, or null when there is no room to place its menu button. */
  readonly onColumnHeading?: (heading: WorkbookGridCellAnchor | null) => void;
  /** @param overlays - Clipped ranges for the current sheet and camera. */
  readonly onOverlayProjection?: (overlays: readonly WorkbookGridOverlayProjection[]) => void;
  /** @param header - Visible AutoFilter buttons in the current viewport, or null when the header is absent. */
  readonly onFilterHeaderProjection?: (header: WorkbookGridFilterHeaderProjection | null) => void;
  /** @param buttons - Visible PivotTable label buttons in the current panes. */
  readonly onPivotButtons?: (buttons: readonly WorkbookGridPivotButton[]) => void;
  /** Projects report field filter buttons at visible header cells. */
  readonly onPivotFieldHeaders?: (headers: readonly WorkbookGridPivotFieldHeader[]) => void;
  /** @param views - Visible pivot slicers, projected independently of paint and cell selection. */
  readonly onPivotSlicers?: (views: readonly WorkbookGridPivotSlicer[]) => void;
  /** @param projection - Clipped local reading effects, or null when there is no overlay. */
  readonly onReadingProjection?: (projection: WorkbookGridReadingProjection | null) => void;
  /** @param outline - Visible outline geometry beside the current native heading panes. */
  readonly onOutlineProjection?: (outline: WorkbookGridOutlineProjection | null) => void;
  /** @param drawing - New drawing focus; the next cell selection dismisses it. */
  readonly onDrawingSelection?: (drawing: WorkbookGridDrawingFocus) => void;
  /** @param id - Selected shape whose text and appearance the user requested to edit. */
  readonly onShapeEdit?: (id: string) => void;
  /** @param point - Viewport CSS coordinates of the requested drawing context menu. */
  readonly onDrawingContextMenu?: (point: { readonly x: number; readonly y: number }) => void;
  /** @param commands - Parsed, ordered grid commands. @param revision - Captured basis.
   * @returns Optional publication feedback, used to keep cut mode alive after rejected edits. */
  readonly onEdit: (commands: readonly WorkbookCommandCall[], revision?: number) => void | boolean | Promise<boolean>;
  /** @param revision - Revision at a native plain-text paste, before any interpretation of the data.
   * @returns Publication of the preceding local cell input, or undefined when no input is in flight. */
  readonly inputBeforePaste?: (revision: number) => Promise<number> | undefined;
  /** @param image - First supported raster in a regular browser paste. @param cell - Canonical destination cell.
   * @param revision - Workbook revision captured when paste began.
   * @param canPublish - Recheck after asynchronous decoding before committing to the original destination.
   * @returns Completion of the host's insertion. */
  readonly onPasteImage?: (image: Blob, cell: WorkbookAddress, revision: number, canPublish: () => boolean) => Promise<void>;
  /** Opt in only when onFill maps a displayed gesture to the current physical row order. */
  readonly allowSortedFill?: boolean;
  /** Opt in only if onFill handles filtered ranges and verifies local row visibility at commit. */
  readonly allowFilteredFill?: boolean;
  /** @param target - Extended selection. @param options - Native gesture intent. @param revision - Captured basis.
   * @returns The receipt if the workbench handles this fill and its later options. */
  readonly onFill?: (target: WorkbookRange, options: WorkbookFillOptions, revision: number) => Promise<WorkbookReceipt | null>;
  /** @param target - Newly selected range. @param options - Applied mode. @param receipt - Current completed fill. */
  readonly onFillComplete?: (target: WorkbookRange, options: WorkbookFillOptions, receipt: WorkbookReceipt) => void;
  /** @param kind - History direction on the canonical session. */
  readonly onHistory: (kind: "undo" | "redo") => void;
  /** @param error - Failed browser operation. */
  readonly onError: (error: unknown) => void;
}

/** Clipboard action explicitly chosen through the workbook UI. */
export type WorkbookGridClipboardAction = "copy" | "cut" | GridPasteAction;

/** Coordinate reference for inserting a copied band within the mounted workbook. */
export interface WorkbookGridAxisClipboard {
  /** Row or column heading selected for copy. */
  readonly axis: WorkbookDimensionAxis;
  /** Source band with the native selection's perpendicular extent. */
  readonly range: WorkbookRange;
  /** Workbook revision at which the selection was copied. */
  readonly revision: number;
}

/** Mounted browser-only projection. */
export interface WorkbookGrid {
  /** @param locale - Interface language for the live viewport. */
  setLocale?(locale: WorkbookGridLocale): void;
  /** @param sheetId - Stable worksheet identity. */
  showSheet(sheetId: string): void;
  /** @param range - Rectangle to activate and reveal. @param additional - Other areas on the same worksheet. */
  select(range: WorkbookRange, additional?: readonly WorkbookRange[]): void;
  /** @returns Requested selection during layout restoration. Recheck the displayed cell before any action. */
  pendingSelection?(): WorkbookGridSelection | undefined;
  /** @param order - Expected personal row placement. @returns The on-screen selection if this exact view is installed. */
  displaySelection?(order: WorkbookRowProjection): WorkbookGridSelection | null;
  /** @param cell - Canonical cell on the active worksheet. @returns Whether the displayed selection extended to that cell. */
  extendSelectionTo?(cell: WorkbookAddress): boolean;
  /** @param cell - Primary cell of the active heading. @param x - Viewport x for the menu. @param y - Viewport y for the menu. */
  openColumnMenu?(cell: WorkbookAddress, x: number, y: number): void;
  /** @param sheetId - Worksheet whose local filter mask changed. */
  refreshFilters?(sheetId: string): void;
  /** @param id - Workbook drawing identity to activate and reveal. */
  selectDrawing(id: string): void;
  /** @returns Whether the current worksheet has drawings to select. */
  selectAllDrawings?(): boolean;
  /** Removes the focused editable objects together. */
  deleteSelectedDrawings?(): void;
  /** @param action - Copies or prepares to move the currently focused drawing objects.
   * @param keyboard - Whether the native keyboard event has first opportunity to transfer the selection. */
  drawingClipboard?(action: "copy" | "cut", keyboard?: boolean): Promise<void>;
  /** @param id - Selected picture. @param resizeWithCells - Desired placement mode.
   * @returns An equivalent picture placement using the live, unzoomed grid geometry. */
  pictureAnchor?(id: string, resizeWithCells: boolean): WorkbookDrawingAnchor | undefined;
  /** @param id - Selected group. @param rotation - Relative clockwise angle. @returns Whether the current grid handled the action. */
  rotateDrawingGroup?(id: string, rotation: number): boolean;
  /** @param cell - Origin on the active sheet. @param width - Source pixel width. @param height - Source pixel height.
   * @param resizeWithCells - Whether both corners should follow the cell dimensions.
   * @returns Native placement fitted to the visible sheet geometry. */
  picturePlacement(cell: WorkbookAddress, width: number, height: number, resizeWithCells?: boolean): WorkbookDrawingAnchor;
  /** @param action - User-selected clipboard command. @param range - Captured selection.
   * @param revision - Basis checked after asynchronous clipboard access. @param axis - Heading selection, when applicable.
   * @returns Completion of the requested clipboard operation. */
  clipboard?(action: WorkbookGridClipboardAction, range: WorkbookRange, revision: number, axis?: WorkbookDimensionAxis): Promise<void>;
  /** Cancels a pending cut and invalidates clipboard requests that have not reached the workbook. */
  cancelClipboardCut?(): void;
  /** @param axis - Heading to fit. @param target - Captured selection. @param revision - Required workbook revision.
   * @returns Completion of the measurement and dispatch. */
  fitDimension?(axis: WorkbookDimensionAxis, target: WorkbookRange, revision: number): Promise<void>;
  /** @param ranges - External worksheet rectangles to observe with at most one projection per frame. */
  setOverlayRanges?(ranges: readonly WorkbookGridOverlayRange[]): void;
  /** @param effects - Local display effects to project, or undefined to clear them. */
  setReadingEffects?(effects: WorkbookGridReadingEffects | undefined): void;
  /** Focuses the grid after a toolbar interaction. */
  focus(): void;
  /** Removes all rendering and event subscriptions. */
  destroy(): void;
}
