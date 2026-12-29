import type { Point } from "../model/types";

/** @param canvas - Displayed drawing surface. @returns Client-to-paper transform shared by one input batch. */
export function canvasProjection(canvas: HTMLCanvasElement): (x: number, y: number) => Point {
  const rect = canvas.getBoundingClientRect();
  const sx = rect.width ? canvas.clientWidth / rect.width : 0;
  const sy = rect.height ? canvas.clientHeight / rect.height : 0;
  return (x, y) => ({ x: (x - rect.left) * sx, y: (y - rect.top) * sy });
}

/** @param canvas - Displayed drawing surface. @param client - Viewport position. @returns Local CSS pixels, including any host scale. */
export function canvasPoint(canvas: HTMLCanvasElement, client: Point): Point {
  return canvasProjection(canvas)(client.x, client.y);
}
