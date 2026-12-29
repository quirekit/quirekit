import type { ClassicEditorShellRegions } from "../types";
import type { QuireRect } from "@quirekit/renderer";
import type { ClassicEditorPaperGeometry, ClassicEditorPaperPage, ClassicEditorPaperRange, ClassicEditorZoomMode } from "../../types";

/** A directly mounted editor may have no companion or fixed header. */
export type ClassicStageRegions = Pick<ClassicEditorShellRegions,
  "root" | "canvasMount" | "documentScrollContent" | "workspaceViewport"> &
  Partial<Pick<ClassicEditorShellRegions, "workspaceToolbar" | "ruler">> & {
    /** Current in-flow companion, absent for embedded or collapsed workspaces. */
    readonly documentSidebar?: HTMLElement | undefined;
  };

/** Minimal public page geometry needed by product reading controls. */
export interface ClassicEditorStagePage {
  /** Unscaled sheet box in the canonical vertically ordered page stack. */
  readonly pageRect: QuireRect;
  /** Public laid-out body bounds, independent of document-format units. */
  readonly bodyRect?: QuireRect | undefined;
  /** Body positions on the sheet. */
  readonly range?: ClassicEditorPaperRange | undefined;
  /** Positions of the notes on the sheet. */
  readonly noteRanges?: readonly ClassicEditorPaperRange[] | undefined;
}

/** Horizontal placement of the paper stage inside the workspace. */
export interface ClassicEditorStagePlacement {
  /** Stage width in client CSS pixels: the paper plus its two gutters. */
  readonly width: number;
  /** Free space before the stage in client CSS pixels. */
  readonly start: number;
}

/** Distances kept from the edges of the window when something is scrolled into view, in client CSS pixels. */
export interface ClassicEditorScrollInset {
  /** Distance from the upper edge. */
  readonly top: number;
  /** Distance from the right edge. */
  readonly right: number;
  /** Distance from the lower edge. */
  readonly bottom: number;
  /** Distance from the left edge. */
  readonly left: number;
}

/** Receives a measured reading percentage for a still-active automatic mode. */
export type ClassicEditorFitZoomListener = (percent: number, mode: Exclude<ClassicEditorZoomMode, "manual">) => void;

/** Instance-owned document staging, independent from document transactions. */
export interface ClassicEditorStageController extends ClassicEditorPaperGeometry {
  /**
   * Receives canonical document geometry from the public View snapshot.
   * @param bounds - Canonical full document bounds.
   * @param pages - Complete public sheet table before viewport clipping.
   */
  setDocumentLayout(bounds: QuireRect, pages: readonly ClassicEditorStagePage[] | undefined): void;
  /** @returns Every sheet with its text, in client CSS pixels. */
  readPages(): readonly ClassicEditorPaperPage[];
  /**
   * Checks whether a client point belongs to visible document paper.
   * @param clientX - Horizontal pointer coordinate in viewport CSS pixels.
   * @param clientY - Vertical pointer coordinate in viewport CSS pixels.
   * @returns Whether the current sheet table admits this point.
   */
  containsPagePoint(clientX: number, clientY: number): boolean;
  /**
   * Requests a reading percentage or automatic fit strategy.
   * @param percent - Requested reading percentage.
   * @param mode - Persistent reading strategy.
   */
  setZoom(percent: number, mode: ClassicEditorZoomMode): void;
  /** @returns Current page body fit percentage when layout is available. */
  getContentFitZoom(): number | undefined;
  /** @param x - Pinch center relative to the viewport. @param y - Pinch center relative to the viewport. */
  setZoomAnchor(x: number, y: number): void;
  /** Coalesces workspace and sidebar measurements into the next frame. */
  schedule(): void;
  /** Releases observers and pending frame work. */
  destroy(): void;
}
