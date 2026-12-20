import type { SimpleInstance } from "../vendor/types";

/**
 * Joins the vendor's coalesced render queue before reading geometry or removing DOM.
 * @param instance - Live vendor instance.
 * @returns Resolution at the final layout callback, including queued rerenders.
 */
export function settleMindMapLayout(instance: SimpleInstance): Promise<void> {
  return new Promise(resolve => instance.render(resolve));
}

/**
 * Drains queued layout callbacks before removing the mount they still reference.
 * @param instance - Editor with its input handlers detached.
 * @param mount - Element owned by the instance.
 * @param disposeSelection - Restores the native selection projection.
 * @returns Completion of the final render and teardown.
 */
export function disposeMindMapLayout(instance: SimpleInstance, mount: HTMLElement, disposeSelection: () => void): Promise<void> {
  mount.inert = true;
  instance.command.pause();
  instance.renderer.textEdit.hideEditTextBox();
  return settleMindMapLayout(instance).then(() => {
    try {
      instance.destroy();
    } finally {
      disposeSelection();
      mount.remove();
    }
  });
}
