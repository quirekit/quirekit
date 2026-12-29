/**
 * A palette's reset state and the toolbar's visible swatch are independent. The
 * committed scope color wins over a temporary picker draft until the host commits.
 * @param item - Active toolbar item when rendered by a toolbar.
 * @param color - Committed color supplied by a standalone control.
 * @param empty - Optional no-paint override.
 * @param accentColor - Optional icon color override.
 * @returns Icon props shared by both toolbar renderers.
 */
export function editorColorIcon(
  item: { iconEmpty?: boolean; iconAccentColor?: string } | undefined,
  color: string,
  empty?: boolean,
  accentColor?: string
) {
  return empty ?? item?.iconEmpty ? { empty: true } : { accentColor: accentColor ?? item?.iconAccentColor ?? color };
}

/** @param surface - A palette inside a menu that would otherwise focus its own commands. */
export function focusEditorColorMenu(surface: HTMLElement | null | undefined): void {
  surface?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus({ preventScroll: true });
}

/** @param event - Swatches and fields own navigation while Escape still belongs to the enclosing menu. */
export function handleEditorColorMenuKey(event: Pick<KeyboardEvent, "key" | "stopPropagation">): void {
  if (event.key !== "Escape") event.stopPropagation();
}
