/** Host elements of the left sidebar's width divider. */
export interface ClassicSidebarResizeOptions {
  /** Product root that carries the sidebar width variable. */
  readonly root: HTMLElement;
  /** @returns Mounted left sidebar, or null while it is collapsed. */
  readonly sidebar: () => HTMLElement | null;
  /** Where the chosen width is remembered across reloads; null keeps it for this page only. */
  readonly storage?: Pick<Storage, "getItem" | "setItem" | "removeItem"> | null | undefined;
  /** @param state - Bounds and current width for the divider's accessible value. */
  readonly notify?: ((state: ClassicSidebarResizeState) => void) | undefined;
}

/** Accessible state of the left sidebar's divider. */
export interface ClassicSidebarResizeState {
  /** Smallest width in CSS pixels. */
  readonly min: number;
  /** Largest width that leaves the document its minimum room. */
  readonly max: number;
  /** Current width. */
  readonly now: number;
  /** Whether a pointer is dragging the divider. */
  readonly dragging: boolean;
}
