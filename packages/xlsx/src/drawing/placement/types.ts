import type { WorkbookDrawingAnchor } from "@quirekit/workbook";

/** A transformed or untransformed drawing rectangle in integer EMU coordinates. */
export interface XlsxDrawingRect {
  /** Horizontal position from the worksheet origin. */ readonly x: number;
  /** Vertical position from the worksheet origin. */ readonly y: number;
  /** Horizontal size in EMUs. */ readonly width: number;
  /** Vertical size in EMUs. */ readonly height: number;
}

/** Native conversion between absolute coordinates and cell markers. */
export interface XlsxDrawingAxes {
  /** @param anchor - Two worksheet markers. @returns The same rectangle in absolute EMUs. */
  bounds(anchor: WorkbookDrawingAnchor): XlsxDrawingRect;
  /** @param sheetId - Workbench sheet ID. @param rect - Physical frame. @returns Cell markers at the same position. */
  anchor(sheetId: string, rect: XlsxDrawingRect): WorkbookDrawingAnchor;
}

/** @param digitWidth - Optional Normal font measurement in pixels. @returns Native geometry using these column metrics. */
export type XlsxDrawingLayout = (digitWidth?: number) => XlsxDrawingAxes;
