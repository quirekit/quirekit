/**
 * Moves between enabled object actions in document order, including adjacent groups.
 * @param root - Surface whose controls own the keyboard.
 * @param event - Native keyboard event, including IME state.
 */
export function navigateClassicObjectMenu(root: HTMLElement, event: KeyboardEvent): void {
  if (event.isComposing || event.defaultPrevented) return;
  const buttons = [...root.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
  if (!buttons.length) return;
  const current = buttons.indexOf(event.target as HTMLButtonElement);
  let next = current;
  if (event.key === "ArrowRight" || event.key === "ArrowDown") {
    next = (current + 1 + buttons.length) % buttons.length;
  } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
    next = (current - 1 + buttons.length) % buttons.length;
  } else if (event.key === "Home") next = 0;
  else if (event.key === "End") next = buttons.length - 1;
  else return;
  buttons[next]?.focus();
  event.preventDefault();
}
