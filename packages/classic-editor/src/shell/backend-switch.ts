import type { ClassicEditorViewBackend } from "../types";
import type { ClassicEditorShellModel } from "./types";

/**
 * Creates the shell's backend switch: it shows the placeholder page first, because the switch
 * lays the document out again synchronously and nothing paints until it finishes.
 *
 * @param model - Reactive shell model; the switch targets its latest mounted instance.
 * @param requestFrame - Animation-frame scheduler of the shell's window.
 * @returns Switch that ignores requests while one is pending.
 */
export function createClassicEditorBackendSwitch(
  model: ClassicEditorShellModel,
  requestFrame: (callback: () => void) => unknown
): (backend: ClassicEditorViewBackend) => void {
  return (backend) => {
    const instance = model.context?.instance;
    if (instance === undefined || model.documentLoading === true) return;
    model.documentLoading = true;
    // The first frame paints the placeholder; the switch runs in the one after it.
    requestFrame(() => requestFrame(() => {
      try {
        if (!instance.isDestroyed) instance.update({ view: { backend } });
      } finally {
        model.documentLoading = false;
      }
    }));
  };
}
