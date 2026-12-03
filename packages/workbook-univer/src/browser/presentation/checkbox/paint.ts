import type { ICellRenderContext } from "@univerjs/core";

/** @param parent - Grid host under the same theme as the worksheet popovers.
 * @returns The shared Checkbox tokens, resolved once before painting any cells. */
export function readGridCheckboxAppearance(parent: HTMLElement) {
  const style = parent.ownerDocument.defaultView?.getComputedStyle(parent);
  /** @param name - Theme variable used by the Checkbox recipe. @param fallback - Value for an unthemed host.
   * @returns The variable as a canvas-compatible CSS value. */
  const token = (name: string, fallback: string): string => style?.getPropertyValue(name).trim() || fallback;
  return {
    size: Number.parseFloat(token("--qk-control-icon", "16px")),
    radius: Number.parseFloat(token("--qk-radius-control", "4px")),
    surface: token("--qk-color-surface-page", "#FFFFFF"),
    border: token("--qk-color-border-default", "#C9D0D9"),
    accent: token("--qk-color-action-primary", "#2F64CB"),
    mark: token("--qk-color-text-inverse", "#FFFFFF")
  };
}

/** @param info - Native cell rectangle in the coordinate space of the current callback.
 * @param controlSize - The standard Checkbox size at 100% worksheet zoom.
 * @returns Centered checkbox bounds at worksheet scale, or undefined when the cell is too small. */
export function checkboxBounds({ primaryWithCoord: { startX, startY, endX, endY } }: ICellRenderContext, controlSize: number) {
  const size = Math.min(controlSize, endX - startX - 4, endY - startY - 2);
  if (size < 4) return;
  return { x: (startX + endX - size) / 2, y: (startY + endY - size) / 2, size };
}

/** @param ctx - Native canvas clipped to the active worksheet pane. @param info - Cell rectangle.
 * @param checked - Displayed Boolean state. @param appearance - Shared Checkbox tokens for this grid. */
export function paintGridCheckbox(ctx: CanvasRenderingContext2D, info: ICellRenderContext, checked: boolean,
  appearance: ReturnType<typeof readGridCheckboxAppearance>): void {
  const bounds = checkboxBounds(info, appearance.size);
  if (!bounds) return;
  const { x, y, size } = bounds;
  ctx.save();
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x + 0.5, y + 0.5, size - 1, size - 1, Math.min(appearance.radius, size / 2));
  ctx.fillStyle = checked ? appearance.accent : appearance.surface;
  ctx.strokeStyle = checked ? appearance.accent : appearance.border;
  ctx.fill();
  ctx.stroke();
  if (checked) {
    ctx.strokeStyle = appearance.mark;
    ctx.lineWidth = 1.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(x + size * 0.26, y + size * 0.52);
    ctx.lineTo(x + size * 0.43, y + size * 0.69);
    ctx.lineTo(x + size * 0.74, y + size * 0.33);
    ctx.stroke();
  }
  ctx.restore();
}
