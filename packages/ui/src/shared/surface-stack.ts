/** Overlays that enclose the current component in the component tree, including across portals. */
export interface QuireKitSurfaceStack {
  /** Number of enclosing overlays; zero on the page. */
  readonly depth: number;
  /** DOM ids of the enclosing overlay contents, outermost first. */
  readonly ids: readonly string[];
}

/** The page itself, which no overlay encloses. */
export const pageSurface: QuireKitSurfaceStack = { depth: 0, ids: [] };

/**
 * @param owner - Overlays enclosing this one.
 * @param id - Content id of this overlay.
 * @returns The stack seen by overlays opened inside this one.
 */
export function nestSurface(owner: QuireKitSurfaceStack, id: string | undefined): QuireKitSurfaceStack {
  return { depth: owner.depth + 1, ids: id ? [...owner.ids, id] : owner.ids };
}

/**
 * Portals mount in an unrelated order, so each overlay paints above its owner through an explicit depth.
 * @param owner - Overlays enclosing the positioned one.
 * @returns Style read by every overlay positioner recipe.
 */
export function surfaceDepthStyle(owner: QuireKitSurfaceStack): Record<"--qk-surface-depth", number> {
  return { "--qk-surface-depth": owner.depth };
}

/**
 * Keeps an overlay open when an unrelated one below it closes, such as the menu whose item opened it.
 * @param event - Dismissal request forwarded by the closing layer.
 * @param owner - Overlays enclosing the one asked to close; it still closes together with them.
 */
export function keepIndependentSurface(event: Event, owner: QuireKitSurfaceStack): void {
  const closing = (event as CustomEvent<{ readonly targetLayer?: HTMLElement | undefined } | undefined>).detail?.targetLayer;
  if (closing && !owner.ids.includes(closing.id)) event.preventDefault();
}
