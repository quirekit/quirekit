import { useModalPortal } from "../../shared/surface/modal/portal";
import { useSurfaceDepth } from "../../shared/surface/stack";

/**
 * Keeps portalled menus above the surface that opened them.
 * @param portalled - Whether the menu uses a body portal.
 * @param open - The menu's current open state.
 * @param contentId - Current id of the menu content.
 * @returns The owning-surface layer modifier and its portal lifecycle.
 */
export function useMenuLayerClass(portalled: () => boolean, open: () => boolean, contentId: () => string | undefined) {
  const { hasModalOwner, disabled } = useModalPortal(portalled, open);
  return {
    layerClass: hasModalOwner ? "qk-menu__positioner--modal" : undefined,
    layerStyle: useSurfaceDepth(contentId),
    portalDisabled: disabled
  };
}
