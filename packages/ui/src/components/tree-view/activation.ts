/**
 * @param event - Captured pointer activation or a keyboard confirmation after Ark handles the key.
 * @param root - Current tree root, excluding nested trees.
 * @param checkable - Whether Space belongs to the checkbox.
 * @returns Activated row value for unmodified row actions only.
 */
export function treeActivation(event: MouseEvent | KeyboardEvent, root: EventTarget | null, checkable: boolean): string | undefined {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event instanceof KeyboardEvent) {
    // Ark consumes confirmation keys and leaves a typeahead Space unconsumed.
    const activates = event.key === "Enter" || (event.key === " " && !checkable);
    if (!activates || !event.defaultPrevented || event.repeat || event.isComposing) return;
  } else if (event.button !== 0 || event.defaultPrevented) return;

  const target = event.target;
  if (!(target instanceof Element) || target.closest('[data-scope="tree-view"][data-part="root"]') !== root) return;
  const row = target.closest<HTMLElement>('[data-part="branch-control"], [data-part="item"]');
  if (!row || row.matches("[data-disabled], [data-loading], [data-renaming]")) return;
  const control = target.closest('button, a, input, select, textarea, [role="button"], [role="checkbox"], [contenteditable]:not([contenteditable="false"])');
  if (control && control !== row) return;

  return row.dataset.value;
}
