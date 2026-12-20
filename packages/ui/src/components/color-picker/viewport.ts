/**
 * Keep the active field visible when a software keyboard reduces the drawer body.
 * Scroll only this sheet, leaving the worksheet and any embedding page in place.
 * @param header - Fixed navigation row in the active drawer.
 */
export function revealColorInput(header: HTMLElement | null | undefined): void {
  const body = header?.closest('[role="dialog"]')?.querySelector<HTMLElement>(".qk-drawer__body");
  const input = body?.querySelector<HTMLElement>(".qk-color-picker__inputs input:focus");
  if (!body || !input) return;
  const viewport = body.getBoundingClientRect();
  const field = input.getBoundingClientRect();
  if (field.bottom > viewport.bottom) body.scrollTop += field.bottom - viewport.bottom;
  else if (field.top < viewport.top) body.scrollTop -= viewport.top - field.top;
}
