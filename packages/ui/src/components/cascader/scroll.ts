/**
 * Find one mounted level list inside a cascader.
 * @param root - Cascader columns.
 * @param level - Zero-based depth.
 * @returns The list that owns keyboard focus for this level.
 */
export function cascaderList(root: HTMLElement | null | undefined, level: number): HTMLElement | undefined {
  return root?.querySelector<HTMLElement>(`[data-cascader-level="${level}"] [role="listbox"]`) ?? undefined;
}

/**
 * Center an option that its own column currently hides, without scrolling the page or sibling columns.
 * @param column - One mounted level.
 * @param id - Option on the current path.
 */
export function revealCascaderOption(column: HTMLElement | null | undefined, id: string | undefined): void {
  const list = column?.querySelector<HTMLElement>('[role="listbox"]');
  const option = Array.from(list?.querySelectorAll<HTMLElement>('[role="option"]') ?? []).find(item => item.dataset.value === id);
  if (!list || !option) return;
  const view = list.getBoundingClientRect();
  const row = option.getBoundingClientRect();
  if (row.top >= view.top && row.bottom <= view.bottom) return;
  list.scrollTop += row.top - view.top - (view.height - row.height) / 2;
}

/**
 * Keep the deepest column visible when the panel is narrower than its columns.
 * @param root - Horizontally scrolling columns.
 */
export function showLastCascaderLevel(root: HTMLElement | null | undefined): void {
  if (!root) return;
  const end = root.scrollWidth - root.clientWidth;
  root.scrollLeft = getComputedStyle(root).direction === "rtl" ? -end : end;
}
