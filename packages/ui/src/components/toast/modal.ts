/** Resolves an element outside a modal that stays usable while the modal is open. */
export type QuireKitPersistentElement = () => Element | null;

/** Attribute on the region that wraps every toast viewport. */
export const noticeRegion = "data-qk-notices";

let nextRegion = 0;

/**
 * Keeps notices outside a modal reachable by assistive technology and the keyboard.
 *
 * Ark hides everything outside the modal and traps focus in it, except for regions controlled from
 * inside. The marker controls the notices, and Tab continues from the modal's last control to them.
 * @param marker - Hidden element rendered inside the open modal's content.
 * @param persistent - Further elements the host keeps usable.
 * @returns Removes the keyboard connection.
 */
export function connectModalNotices(marker: HTMLElement, persistent: readonly QuireKitPersistentElement[] = []): () => void {
  const content = marker.parentElement!;
  const page = marker.ownerDocument;
  const regions = [...page.querySelectorAll(`[${noticeRegion}]`), ...persistent.map(resolve => resolve())]
    .filter((element): element is Element => element !== null && !content.contains(element));
  for (const region of regions) {
    region.id ||= `qk-notices-${++nextRegion}`;
    if (!region.hasAttribute("role")) region.setAttribute("role", "region");
  }
  marker.setAttribute("aria-controls", regions.map(region => region.id).join(" "));
  marker.setAttribute("aria-expanded", "true");

  // In this phase only the focus trap has run, so a handled Tab means it reached the modal's edge.
  /** @param event - Tab inside the modal. */
  function leave(event: KeyboardEvent): void {
    if (event.key !== "Tab" || !event.defaultPrevented) return;
    const controls = regions.flatMap(tabbable);
    const next = event.shiftKey ? controls.at(-1) : controls[0];
    if (next) next.focus();
  }

  /** @param event - Tab inside a notice; only the outermost controls return to the modal. */
  function enter(event: Event): void {
    const { key, shiftKey, target } = event as KeyboardEvent;
    if (key !== "Tab" || !marker.isConnected) return;
    const controls = regions.flatMap(tabbable);
    if (target !== (shiftKey ? controls[0] : controls.at(-1))) return;
    const inside = tabbable(content);
    const next = shiftKey ? inside.at(-1) : inside[0];
    if (!next) return;
    event.preventDefault();
    next.focus();
  }

  content.addEventListener("keydown", leave, true);
  for (const region of regions) region.addEventListener("keydown", enter);
  return () => {
    content.removeEventListener("keydown", leave, true);
    for (const region of regions) region.removeEventListener("keydown", enter);
  };
}

/** @param root - Modal content or notice region. @returns Visible controls in Tab order. */
function tabbable(root: Element): HTMLElement[] {
  const controls = "a[href],button,input,select,textarea,[contenteditable=true],[tabindex]";
  return [root as HTMLElement, ...root.querySelectorAll<HTMLElement>(controls)]
    .filter(element => element.matches(controls) && element.tabIndex >= 0
      && !element.matches(":disabled") && element.getClientRects().length > 0);
}
