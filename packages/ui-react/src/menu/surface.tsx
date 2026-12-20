import { Menu, useMenuContext } from "@ark-ui/react/menu";
import { resolveSubmenuContentStyle, resolveViewportMenuContentStyle, revealNestedMenuItem } from "@quirekit/ui/shared";
import { createContext, useCallback, useContext, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { inertAttribute, withRef } from "../shared/react";
import { ModalOwner } from "../providers/context";
import { ThemePortal } from "../providers/portal";
import { cx } from "../shared/classes";
import type { SurfaceProps } from "./types";

export const KeepRootOpen = createContext<(() => void) | undefined>(undefined);
export const Level = createContext({ depth: -1, target: undefined as string | HTMLElement | undefined, peers: new Set<() => void>() });

/** @param element - Current panel. @returns The first enabled direct entry. */
export function firstValue(element: HTMLElement | null) {
  const items = element?.querySelectorAll<HTMLElement>('[role^="menuitem"][data-value]:not([data-disabled]):not([aria-disabled="true"])');
  return Array.from(items ?? []).find(item => item.closest('[role="menu"]') === element)?.dataset.value;
}

/** @param props - Active machine, host and width policy. @returns The menu keyboard surface. */
export const Surface = /* @__PURE__ */ withRef(function Surface({ width, minWidth, maxWidth, depth, children, variant, positioned = true,
  open, portalled = true, portalTarget, contentProps, ref }: SurfaceProps) {
  const [peers] = useState(() => new Set<() => void>());
  const modal = useContext(ModalOwner);
  const inherited = useContext(Level);
  const target = portalTarget ?? (depth ? inherited.target : undefined);
  const nested = variant === "submenu";
  const sizing = nested ? resolveSubmenuContentStyle : resolveViewportMenuContentStyle;
  const Positioner = positioned ? Menu.Positioner : "div";
  const api = useMenuContext();
  const element = useRef<HTMLDivElement>(null);
  /** @param node - Mounted panel shared by the caller and the highlighted-row scroll handler. */
  const attach = useCallback((node: HTMLDivElement | null) => {
    element.current = node;
    if (typeof ref === "function") ref(node);
    else if (ref) ref.current = node;
  }, [ref]);
  useLayoutEffect(() => {
    if (open && element.current) revealNestedMenuItem(element.current);
  }, [open, api.highlightedValue]);
  return <Level.Provider value={{ peers, depth, target }}>
    <ThemePortal portalled={portalled} {...(target && { portalTarget: target })}>
      <Positioner className={positioned ? cx("qk-menu__positioner", modal && "qk-menu__positioner--modal") : undefined}
        style={{ "--qk-menu-depth": depth } as CSSProperties}>
        <Menu.Content {...contentProps} ref={attach}
          className={cx("qk-menu", variant === "context" ? "qk-menu--context" : "qk-menu--viewport", contentProps?.className)}
          style={{ ...sizing(width, minWidth, maxWidth), ...contentProps?.style, ...(!positioned && { transitionProperty: "opacity" }) }}
          inert={inertAttribute(!open)} data-qk-menu-content={nested ? undefined : ""} data-qk-context-menu-content={variant === "context" ? "" : undefined}
          data-qk-submenu-content={nested ? "" : undefined}>{children}</Menu.Content>
      </Positioner>
    </ThemePortal>
  </Level.Provider>;
});
