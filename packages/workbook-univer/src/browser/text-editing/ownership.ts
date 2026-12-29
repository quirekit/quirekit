/**
 * A grid resize can asynchronously reselect a cell. Leave the caret in the host control
 * that now owns keyboard input, even when that control lives in a portal.
 * @param parent - The current workbook's own grid.
 * @param suspend - Suppress native automatic focus only while an external control owns input.
 * @returns Release both listeners and any outstanding claim at unmount.
 */
export function bindGridFocusOwnership(parent: HTMLElement, suspend: (external: boolean) => void) {
  const owner = parent.ownerDocument;
  let external = false;
  /** @param target - Current pointer or keyboard destination in the owning document. */
  function transfer(target: EventTarget | null) {
    const outside = target != null && target !== owner && target !== owner.body && !parent.contains(target as Node);
    if (outside === external) return;
    external = outside;
    suspend(external);
  }
  /** @param event - Transfer before the grid handles pointer input, or on keyboard focus changes. */
  function enter(event: Event) {
    transfer(event.target);
  }
  transfer(owner.activeElement);
  owner.addEventListener("pointerdown", enter, true);
  owner.addEventListener("focusin", enter, true);
  return () => {
    owner.removeEventListener("pointerdown", enter, true);
    owner.removeEventListener("focusin", enter, true);
    if (external) suspend(false);
  };
}
