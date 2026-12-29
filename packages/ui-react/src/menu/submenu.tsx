import { Menu, useMenu, useMenuContext } from "@ark-ui/react/menu";
import { firstEnabledMenuValue, hierarchyPanelGap, registerSubmenuPointer, submenuAnchorRect } from "@quirekit/ui/shared";
import { useContext, useLayoutEffect, useRef, useState } from "react";
import { Overlay } from "../providers/context";
import { cx } from "../shared/classes";
import { Disclosure } from "./rows";
import { KeepRootOpen, Level, Surface } from "./surface";
import type { QuireMenuSubmenuProps } from "./types";

/** @param props - Nested action surface. @returns Trigger row and next menu level. */
export function QuireMenuSubmenu({ id, open, onOpenChange, onSelect, leading, inset, trigger, tone = "neutral",
  triggerClass, contentClass, contentProps, ...surface }: QuireMenuSubmenuProps) {
  const { peers, depth } = useContext(Level);
  const parent = useMenuContext();
  const keepRootOpen = useContext(KeepRootOpen);
  const row = useRef<HTMLDivElement>(null);
  const [panel, setPanel] = useState<HTMLDivElement | null>(null);
  const { strategy = "fixed" } = useContext(Overlay);
  /** Restore navigation on the parent rather than an embedded input. */
  function focusParent() {
    row.current?.closest<HTMLElement>('[role="menu"]')?.focus({ preventScroll: true });
  }
  const menu = useMenu({
    ...(id && { id }), ...(open !== undefined && { open }), loopFocus: true, typeahead: true,
    positioning: { placement: "right-start", offset: { mainAxis: hierarchyPanelGap }, getAnchorRect: () => submenuAnchorRect(row.current),
      strategy, flip: true, slide: true, overlap: false, overflowPadding: 8 },
    onSelect: event => onSelect?.(event.value),
    onOpenChange: event => onOpenChange?.(event.open),
    onEscapeKeyDown: event => {
      event.preventDefault();
      keepRootOpen?.();
      menu.service.send({ type: "ARROW_LEFT" });
      focusParent();
    }
  });
  const latest = useRef({ parent, child: menu.api });
  const pointer = useRef<ReturnType<typeof registerSubmenuPointer>>(undefined);
  useLayoutEffect(() => {
    latest.current = { parent, child: menu.api };
  });
  useLayoutEffect(() => {
    if (!row.current) return;
    const route = registerSubmenuPointer(row.current, {
      get parent() { return latest.current.parent; },
      get child() { return latest.current.child; }
    });
    pointer.current = route;
    return () => { route?.dispose(); pointer.current = undefined; };
  }, []);
  useLayoutEffect(() => {
    pointer.current?.sync(menu.api.open);
    if (!menu.api.open) return;
    // Each parent owns an independent peer set, including controlled submenus.
    for (const close of peers) close();
    const closeSelf = () => menu.api.setOpen(false);
    peers.add(closeSelf);
    return () => { peers.delete(closeSelf); };
  }, [menu.api.open, peers]);
  // The lazy portal may commit after the open event. Seed virtual focus once
  // the current surface exists without replacing an existing keyboard choice.
  useLayoutEffect(() => {
    if (!menu.api.open || !panel?.isConnected || menu.api.highlightedValue != null) return;
    const first = firstEnabledMenuValue(panel);
    if (first !== undefined) menu.api.setHighlightedValue(first);
  }, [menu.api.open, panel]);
  return <Menu.RootProvider value={menu} lazyMount unmountOnExit>
    <Menu.TriggerItem ref={row} data-tone={tone} onPointerOutCapture={event => {
      // React synthesizes pointerleave from pointerout before native pointerleave reaches the row.
      if (event.pointerType === "mouse" && pointer.current &&
        !(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) event.stopPropagation();
    }} className={cx("qk-menu__item", "qk-menu__submenu-trigger", triggerClass)}>
      {(leading || inset) && <span className="qk-menu__indicator" aria-hidden="true">{leading}</span>}
      <span className="qk-menu__label">{trigger}</span><Disclosure />
    </Menu.TriggerItem>
    <Surface {...surface} ref={setPanel} depth={depth + 1} variant="submenu" open={menu.api.open}
      contentProps={{ ...contentProps, className: cx(contentProps?.className, contentClass), onKeyDown: event => {
        contentProps?.onKeyDown?.(event);
        if (event.key === "ArrowLeft" && event.target === event.currentTarget) focusParent();
      } }} />
  </Menu.RootProvider>;
}
