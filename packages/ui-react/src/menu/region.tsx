import { useMenuContext } from "@ark-ui/react/menu";
import { bindContextMenuPress, contextMenuRegionBindings, collectContextMenuSurfaces, contextMenuKeyboardPoint, firstEnabledMenuValue, isContextMenuKey, trackContextMenuRegion } from "@quirekit/ui/shared";
import { useLayoutEffect, useRef, useState } from "react";
import { cx } from "../shared/classes";
import type { QuireContextMenuProps } from "./types";

/** @param props - Focusable context region. @returns A target for Shift+F10, right click and long press. */
export function ContextRegion({ label, disabled = false, restoreFocus, triggerId, trigger, className, onKeyDown,
  onContextMenu, onPointerDown, ...attrs }: Pick<QuireContextMenuProps, "label" | "disabled" | "restoreFocus" | "triggerId" | "trigger"> & Omit<React.HTMLAttributes<HTMLDivElement>, "onSelect">) {
  const api = useMenuContext();
  const region = useRef<HTMLDivElement>(null);
  const origin = useRef<"region" | "pointer">("region");
  const keyboard = useRef(false);
  const [revision, refresh] = useState(0);
  const wasOpen = useRef(false);
  const surfaces = useRef<readonly HTMLElement[]>([]);
  const contentId = api.getContentProps().id;
  useLayoutEffect(() => {
    const target = region.current;
    if (!target) return;
    const doc = target.ownerDocument;
    const win = doc.defaultView;
    if (!win) return;
    if (api.open) {
      wasOpen.current = true;
      // Presence mounts the sibling portal after the trigger has committed.
      const frame = win.requestAnimationFrame(() => {
        const panel = contentId ? doc.getElementById(contentId) : null;
        surfaces.current = collectContextMenuSurfaces(panel);
        if (keyboard.current) {
          keyboard.current = false;
          const first = firstEnabledMenuValue(panel);
          if (first !== undefined) api.setHighlightedValue(first);
        }
      });
      const stop = origin.current === "region"
        ? trackContextMenuRegion(target, getAnchorRect => api.reposition({ getAnchorRect }))
        : undefined;
      if (!stop) api.reposition();
      return () => { win.cancelAnimationFrame(frame); stop?.(); };
    }
    if (!wasOpen.current) return;
    wasOpen.current = false;
    origin.current = "region";
    if (!restoreFocus || disabled) return;
    // An editor or command may synchronously claim focus during selection.
    const frame = win.requestAnimationFrame(() => {
      const active = doc.activeElement;
      if (target.isConnected && (!active || active === doc.body || surfaces.current.some(el => el.contains(active)))) {
        target.focus({ preventScroll: true });
      }
    });
    return () => win.cancelAnimationFrame(frame);
  }, [api.open, revision, contentId, disabled, restoreFocus]);
  useLayoutEffect(() => {
    const target = region.current;
    if (target && !disabled) return bindContextMenuPress(target);
  }, [disabled]);
  const bindings = contextMenuRegionBindings(api.getContextTriggerProps());
  return <div {...bindings} {...attrs} id={triggerId} ref={region} className={cx("qk-menu__context-trigger", className)} role="group"
    tabIndex={disabled ? -1 : 0} aria-label={label} aria-haspopup="menu" aria-expanded={api.open} aria-controls={contentId}
    aria-disabled={disabled || undefined} data-disabled={disabled || undefined}
    onPointerDown={event => { onPointerDown?.(event); if (event.pointerType !== "mouse") origin.current = "pointer"; }}
    onContextMenu={event => {
      onContextMenu?.(event);
      if (disabled) return;
      event.stopPropagation();
      bindings.onContextMenu?.(event);
      origin.current = keyboard.current ? "region" : "pointer";
      if (api.open) refresh(value => value + 1);
    }}
    onKeyDown={event => {
      onKeyDown?.(event);
      if (event.defaultPrevented || disabled || !isContextMenuKey(event.nativeEvent)) return;
      event.stopPropagation();
      event.preventDefault();
      const target = event.currentTarget;
      const win = target.ownerDocument.defaultView;
      if (!win) return;
      const { x, y } = contextMenuKeyboardPoint(target.getBoundingClientRect());
      keyboard.current = true;
      target.dispatchEvent(new win.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, clientX: x, clientY: y }));
    }}>{typeof trigger === "function" ? trigger({ open: api.open, disabled }) : trigger}</div>;
}
