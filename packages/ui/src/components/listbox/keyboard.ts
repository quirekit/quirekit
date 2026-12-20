/**
 * Guards activation before the locked Ark keyboard handler receives the event.
 *
 * @param event - Native key event captured by the single Listbox focus owner.
 * @param disabled - Whether the whole Listbox is unavailable.
 * @param highlightedDisabled - Whether the current visible candidate became disabled.
 * @returns Whether an activation key can explicitly select the current candidate.
 */
export function guardListboxActivation(
  event: KeyboardEvent,
  disabled: boolean,
  highlightedDisabled: boolean
): boolean {
  const space = event.key === " " || event.key === "Spacebar";
  if (disabled || (!space && event.key !== "Enter")) return false;

  // Ark 5.39.1 does not check these cancellation boundaries in its activation branch.
  if (event.defaultPrevented || event.isComposing || event.keyCode === 229) {
    event.stopImmediatePropagation();
    return false;
  }
  if (highlightedDisabled) {
    event.preventDefault();
    event.stopImmediatePropagation();
    return false;
  }

  // Only cancel the browser's page-scroll default; Ark still owns the actual selection.
  if (space) event.preventDefault();
  return true;
}
