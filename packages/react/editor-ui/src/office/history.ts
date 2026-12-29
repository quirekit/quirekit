import type { QuireKitToolbarEntry } from "@quirekit/ui-react";

/** @param tools - Product ribbon, including groups that render their children inline.
 * @returns History commands already supplied by the product, in their displayed order. */
export function officeHistoryActions(tools?:readonly QuireKitToolbarEntry[]):QuireKitToolbarEntry[] {
  return tools?.flatMap(item => {
    if (item.kind === "group") return officeHistoryActions(item.children);
    return item.value === "undo" || item.value === "redo" ? [item] : [];
  }) ?? [];
}
