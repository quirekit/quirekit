/**
 * Move focus among management cards without selecting them or entering their actions.
 * @param event - Keyboard command from a selection button.
 * @param root - Current management group.
 * @param index - Source card in DOM order.
 * @param columns - Number of visible CSS grid columns.
 * @param disabled - Entire group is disabled.
 */
export function navigatePresetGallery(event: KeyboardEvent, root: HTMLElement, index: number, columns: number, disabled: boolean): void {
  if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || disabled) return;
  if (event.key === "Enter" || event.key === " ") { if (event.repeat) event.preventDefault(); return; }
  if (!["Home", "End", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
  const buttons = [...root.querySelectorAll<HTMLButtonElement>(".qk-preset-gallery__select")];
  const rtl = getComputedStyle(root).direction === "rtl";
  const step = event.key === "ArrowRight" ? (rtl ? -1 : 1) : event.key === "ArrowLeft" ? (rtl ? 1 : -1)
    : event.key === "ArrowDown" ? columns : event.key === "ArrowUp" ? -columns : 0;
  let next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1 : index + step;
  event.preventDefault();
  // Native buttons own activation and Tab order; arrows only browse enabled cards.
  const stride = step || (event.key === "Home" ? 1 : -1);
  while (next >= 0 && next < buttons.length && buttons[next]?.disabled) next += stride;
  buttons[next]?.focus();
}
