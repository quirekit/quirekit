/** The subset of the menu API used to coordinate pointer and keyboard navigation. */
export interface MenuPointerApi {
  /** Whether the menu accepted the last open request. */
  readonly open: boolean;
  /** Current active descendant in the menu. */
  readonly highlightedValue: string | null;
  /** Request a change without bypassing controlled state. */
  readonly setOpen: (open: boolean) => void;
  /** Change the active descendant or clear it over a non-item. */
  readonly setHighlightedValue: (value: string) => void;
}

/** Live access to the two menus joined by a trigger. */
export interface MenuPointerSource {
  /** Parent level in which the trigger is highlighted. */
  readonly parent: MenuPointerApi;
  /** Panel opened by this trigger. */
  readonly child: MenuPointerApi;
}
