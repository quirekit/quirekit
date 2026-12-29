import type { QuireKitToolbarExecuteEvent } from "../types";

/** @param event - Activation inside the overflow panel.
 * @returns Whether this action hands control back to the workspace. Ordinary toggles stay available for repeated adjustments. */
export function closesToolbarOverflow(event: Pick<QuireKitToolbarExecuteEvent, "source" | "item">): boolean {
  return event.source !== "toggle" || event.item.overlayProps?.closeOnSelect === true;
}
