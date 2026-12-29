/**
 * @param root - Panel mounted by a toolbar or menu command.
 * @param field - Field to resolve once the source popup has finished restoring focus.
 * @returns Cleanup when the panel closes or a new input takes priority.
 */
export function focusMindPanelField(root: HTMLElement, field: () => HTMLElement | null): () => void {
  const owner = root.ownerDocument.defaultView!;
  // The triggering popover may restore its button during the first frame, after
  // the panel has mounted. Resolve the field after that handoff in both hosts.
  let frame = owner.requestAnimationFrame(() => {
    frame = owner.requestAnimationFrame(() => {
      cleanup();
      if (root.isConnected) field()?.focus({ preventScroll: true });
    });
  });
  /** Avoid stealing focus back if the user navigated during the handoff. */
  function cleanup(): void {
    owner.cancelAnimationFrame(frame);
    owner.removeEventListener("pointerdown", cleanup, true);
    owner.removeEventListener("keydown", cleanup, true);
  }
  owner.addEventListener("pointerdown", cleanup, true);
  owner.addEventListener("keydown", cleanup, true);
  return cleanup;
}
