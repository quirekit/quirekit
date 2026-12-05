import type { WorkbookGridObject } from "../../../types";

/** @param drawing - A grid drawing. @returns Its workbook identity when it can be edited. */
export function gridDrawingId({ selection }: WorkbookGridObject): string | undefined {
  return selection?.chartId ?? selection?.pictureId ?? selection?.shapeId;
}
