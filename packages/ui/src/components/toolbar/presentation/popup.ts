import { popoverCssVariableNames } from "../../popover/variables/names";
import type { QuireKitToolbarEntry } from "../types";

const flush = { [popoverCssVariableNames.padding]: "0px" } as const;

/** @param item Toolbar entry that owns a floating panel.
 * @returns Public markers, portal and base inset. The host class may supply its own menu spacing. */
export function toolbarPopupContent(item: QuireKitToolbarEntry) {
  const { contentAttributes, restoreFocus = true, ...surface } = item.overlayProps ?? {};
  const portal = surface.portalTarget === undefined ? {} : { portalTarget: surface.portalTarget };
  const content = {
    ...contentAttributes, ...portal,
    ...(item.contentPadding === "none" ? { style: flush } : {})
  };
  return { content, portal, surface, restoreFocus };
}
