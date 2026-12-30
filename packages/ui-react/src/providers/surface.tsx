import { keepIndependentSurface, nestSurface, pageSurface, surfaceDepthStyle } from "@quirekit/ui/shared";
import { createContext, useContext, useMemo, type CSSProperties, type PropsWithChildren } from "react";

const Surfaces = createContext(pageSurface);

/** @returns Positioner style that keeps an overlay above the one enclosing it. */
export function useSurfaceDepth() {
  return surfaceDepthStyle(useContext(Surfaces)) as CSSProperties;
}

/** @returns Handler that ignores dismissal forwarded by overlays that do not enclose this one. */
export function useSurfaceDismissal() {
  const owner = useContext(Surfaces);
  return (event: Event) => keepIndependentSurface(event, owner);
}

/** @param props - Overlay content and its DOM id. @returns The owner of overlays opened inside the content. */
export function SurfaceScope({ id, children }: PropsWithChildren<{ id?: string | undefined }>) {
  const owner = useContext(Surfaces);
  const stack = useMemo(() => nestSurface(owner, id), [owner, id]);
  return <Surfaces.Provider value={stack}>{children}</Surfaces.Provider>;
}
