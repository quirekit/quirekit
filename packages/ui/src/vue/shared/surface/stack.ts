import { inject, provide, type InjectionKey } from "vue";
import { keepIndependentSurface, nestSurface, pageSurface, surfaceDepthStyle, type QuireKitSurfaceStack } from "../../../shared/surface-stack";

const surfaceStack: InjectionKey<QuireKitSurfaceStack> = Symbol("QuireSurfaceStack");

/**
 * Places one overlay above its owner and becomes the owner of overlays opened inside it.
 * @param contentId - Current content id; omitted when nothing inside can be dismissed with it.
 * @returns Positioner style carrying the nesting depth.
 */
export function useSurfaceDepth(contentId: () => string | undefined = () => undefined) {
  const owner = inject(surfaceStack, pageSurface);
  provide(surfaceStack, {
    depth: owner.depth + 1,
    get ids() { return nestSurface(owner, contentId()).ids; }
  });
  return surfaceDepthStyle(owner);
}

/** @returns Handler that ignores dismissal forwarded by overlays that do not enclose this one. */
export function useSurfaceDismissal(): (event: Event) => void {
  const owner = inject(surfaceStack, pageSurface);
  return event => keepIndependentSurface(event, owner);
}
