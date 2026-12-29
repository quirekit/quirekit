const contentSelector = '[data-scope="menu"][data-part="content"]';

/**
 * @param content - Mounted menu whose virtual focus is opening.
 * @returns Its first available value, ignoring nested menus and disabled rows.
 */
export function firstEnabledMenuValue(content: HTMLElement | null | undefined): string | undefined {
  if (!content) return;
  for (const row of content.querySelectorAll<HTMLElement>('[role^="menuitem"][data-value]')) {
    if (row.hasAttribute("data-disabled") || row.getAttribute("aria-disabled") === "true") continue;
    if (row.closest(contentSelector) === content) return row.dataset.value;
  }
}

/**
 * Captures a menu's portalled descendants before closing removes their triggers.
 * @param root - The context menu surface whose focus ownership is ending.
 * @returns Surfaces belonging to this menu tree, excluding unrelated open menus.
 */
export function collectContextMenuSurfaces(root: HTMLElement | null | undefined): readonly HTMLElement[] {
  if (!root) return [];
  const surfaces = [root];
  for (const candidate of root.ownerDocument.querySelectorAll<HTMLElement>(contentSelector)) {
    if (candidate === root) continue;
    let current: HTMLElement | null | undefined = candidate;
    const visited = new Set<HTMLElement>();
    while (current && current !== root && !visited.has(current)) {
      visited.add(current);
      // Submenu labels point to their trigger row in the parent surface, even across Teleports.
      current = current.getAttribute("aria-labelledby")?.split(/\s+/u)
        .map(id => root.ownerDocument.getElementById(id)?.closest<HTMLElement>(contentSelector))
        .find(parent => parent !== undefined && parent !== null);
    }
    if (current === root) surfaces.push(candidate);
  }
  return surfaces;
}
