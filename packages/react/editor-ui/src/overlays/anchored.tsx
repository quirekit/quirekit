import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { bindEditorOverlayPosition, projectEditorUIAnchoredOverlayAnchor, resolveEditorUIAnchoredOverlayStyle,
  type EditorOverlayPositionStyle, type EditorUIAnchoredOverlayAnchor, type EditorUIAnchoredOverlayPlacement } from "@quirekit/editor-ui/controls";
import { QuireOverlayProvider, QuireMenu, QuirePopoverRoot, QuirePopoverContent, QuirePopoverTrigger } from "@quirekit/ui-react";
import type { EditorOverlayProps, EditorPopupProps } from "./types";

/** @param props - A toolbar trigger or viewport-space document point. @returns Bounded command overlay. */
export function EditorUIAnchoredOverlay(props: EditorOverlayProps) {
  const { label, show, anchor, trigger, themeRoot, placement, width, children, onOpenChange, documentHost, viewport } = props;
  if (!trigger && documentHost && viewport) {
    return show && anchor ? <DocumentAnchor {...props} anchor={anchor} host={documentHost} viewport={viewport}/> : null;
  }
  if (!trigger && !anchor) return null;
  const position = anchor ? { getAnchorRect: () => ({ x:anchor.x, y:anchor.y, width:0, height:0 }) } : {};
  return <QuirePopoverRoot open={show} onOpenChange={onOpenChange} {...placement && { placement }}
    positioning={position} autoFocus={false}>
    {trigger && <QuirePopoverTrigger asChild>{trigger}</QuirePopoverTrigger>}
    <QuirePopoverContent aria-label={label} border="default" {...themeRoot && { portalTarget:themeRoot }}
      width={width ?? "auto"} maxHeight="min(70dvh, 480px)">
      {children}
    </QuirePopoverContent>
  </QuirePopoverRoot>;
}

/** @param props - Editor menu and selection anchor. @returns Keyboard-navigable menu preserving the host's portal. */
export function EditorPopupMenu({ show, anchor, label, themeRoot, ...menu }: EditorPopupProps) {
  if (!menu.trigger && !anchor) return null;
  return <QuireMenu {...menu} open={show} ariaLabel={label} {...anchor && { anchorPoint:anchor }} {...themeRoot && { portalTarget:themeRoot }} />;
}


/**
 * @param props - Retained document coordinates and the owning editor viewport.
 * @returns A position-only portal so a toolbar or card owns its own visual surface.
 */
function DocumentAnchor({host, viewport, anchor, placement = "bottom-start", resolveAnchor, layer, children, unconstrained}: EditorOverlayProps & {
  host: HTMLElement; viewport: HTMLElement; anchor: EditorUIAnchoredOverlayAnchor;
}) {
  const surface = useRef<HTMLDivElement>(null);
  const retained = useRef<EditorUIAnchoredOverlayAnchor>({x:0, y:0});
  const resolve = useRef(resolveAnchor);
  const binding = useRef<ReturnType<typeof bindEditorOverlayPosition> | null>(null);
  const [style, setStyle] = useState<EditorOverlayPositionStyle>();
  const side: EditorUIAnchoredOverlayPlacement = placement;
  useLayoutEffect(() => { resolve.current = resolveAnchor; });
  useLayoutEffect(() => {
    retained.current = projectEditorUIAnchoredOverlayAnchor(anchor, host);
    // Drag geometry is already projected by the gesture. Never flip it or clamp it to the visible area.
    if (unconstrained) setStyle(resolveEditorUIAnchoredOverlayStyle(retained.current, "exact"));
    else binding.current?.schedule();
  }, [anchor, host, unconstrained]);
  useLayoutEffect(() => {
    if (unconstrained) return;
    setStyle(resolveEditorUIAnchoredOverlayStyle(retained.current, side));
    const observer = bindEditorOverlayPosition({
      root: () => viewport, viewport: () => viewport, host: () => host, visible: () => true,
      surface: () => surface.current, anchor: () => retained.current, placement: () => side,
      refreshAnchor: () => {
        const client = resolve.current?.();
        if (client) retained.current = projectEditorUIAnchoredOverlayAnchor(client, host);
      }
    }, host, setStyle);
    binding.current = observer;
    return () => { observer.destroy(); binding.current = null; };
  }, [host, viewport, side, unconstrained]);
  return createPortal(<QuireOverlayProvider target={host} strategy="absolute">
    <div ref={surface} data-editor-anchored-overlay="" data-layer={layer} style={style} onPointerDown={event => event.stopPropagation()}>
      {children}
    </div>
  </QuireOverlayProvider>, host);
}
