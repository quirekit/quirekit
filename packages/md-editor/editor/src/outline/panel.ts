/**
 * Preserve source focus on a desktop press until row activation commits navigation.
 * @param event - Native or framework input on the tree, excluding the enclosing scrollport.
 */
export function keepOutlineEditorFocus(event: Pick<PointerEvent, "button" | "pointerType" | "preventDefault">): void {
  if (event.button === 0 && event.pointerType !== "touch") event.preventDefault();
}

/**
 * Newly introduced headings open by default. Keep collapsed branches when editing their text.
 * @param previous - Branch identifiers in the preceding tree.
 * @param expanded - Reader's current expanded branches.
 * @param next - Branch identifiers after the edit.
 * @returns Expanded branches still present and any new branches.
 */
export function nextExpandedBranches(previous: readonly string[], expanded: readonly string[], next: readonly string[]): string[] {
  const known = new Set(previous), current = new Set(next);
  return [...expanded.filter(id => current.has(id)), ...next.filter(id => !known.has(id))];
}

/**
 * Keep the current row in the panel's own scrollport without moving the page. A branch may
 * contain a whole subtree, only the branch control itself belongs in this measurement.
 * @param box - Mounted outline panel.
 * @param active - Heading currently at the source reading line.
 */
export function keepOutlineActiveVisible(box: HTMLElement | null, active: string | undefined): void {
  if (!box || !active) return;
  const value = CSS.escape(active);
  const row = box.querySelector<HTMLElement>(`[data-part="item"][data-value="${value}"], [data-part="branch-control"][data-value="${value}"]`);
  if (!row) return;
  const top = row.getBoundingClientRect().top - box.getBoundingClientRect().top;
  if (top < 0) box.scrollTop += top;
  else if (top + row.offsetHeight > box.clientHeight) box.scrollTop += top + row.offsetHeight - box.clientHeight;
}
