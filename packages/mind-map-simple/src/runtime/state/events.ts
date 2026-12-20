import type { SimpleInstance } from "../../vendor/types";

/**
 * Registers state notifications and holds the exact callbacks needed to detach them.
 * @param instance - Active editor instance.
 * @param stateChanged - Viewport, history or text editing state changed.
 * @param selectionChanged - Active nodes changed.
 * @param changed - Authored data changed.
 * @returns Text editing state and teardown for this instance.
 */
export function bindStateEvents(
  instance: SimpleInstance,
  stateChanged: () => void,
  selectionChanged: () => void,
  changed: () => void
) {
  let editing = false;
  /** Reports the start of inline editing before the text field takes focus. */
  function textEditStarted(): void {
    editing = true;
    stateChanged();
  }
  /** Reports that the text field has closed. */
  function textEditEnded(): void {
    editing = false;
    stateChanged();
  }
  const stateEvents = ["back_forward", "view_data_change", "data_change"];
  instance.on("before_show_text_edit", textEditStarted);
  instance.on("hide_text_edit", textEditEnded);
  instance.on("node_active", selectionChanged);
  stateEvents.forEach(event => instance.on(event, stateChanged));
  instance.on("data_change", changed);

  /** Detaches listeners before the editor starts tearing down its layout. */
  function dispose(): void {
    instance.off("data_change", changed);
    instance.off("node_active", selectionChanged);
    instance.off("before_show_text_edit", textEditStarted);
    instance.off("hide_text_edit", textEditEnded);
    stateEvents.forEach(event => instance.off(event, stateChanged));
  }
  return { get editingText() { return editing; }, dispose };
}
