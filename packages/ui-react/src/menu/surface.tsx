import { Menu, useMenuContext } from "@ark-ui/react/menu";
import { resolveSubmenuContentStyle, resolveViewportMenuContentStyle, revealNestedMenuItem } from "@quirekit/ui/shared";
import { createContext, useCallback, useContext, useLayoutEffect, useRef, useState } from "react";
import { inertAttribute, withRef } from "../shared/react";
import { ModalOwner } from "../providers/context";
import { ThemePortal } from "../providers/portal";
import { SurfaceScope, useSurfaceDepth } from "../providers/surface";
import { cx } from "../shared/classes";
import type { SurfaceProps } from "./types";

export const KeepRootOpen = createContext<(() => void) | undefined>(undefined);
export const Level = createContext({ depth: -1, target: undefined as string | HTMLElement | undefined, peers: new Set<() => void>() });

/** @param props - Active machine, host and width policy. @returns The menu keyboard surface. */
export const Surface = /* @__PURE__ */ withRef(function Surface({ width, minWidth, maxWidth, depth, children, variant, positioned = true,
  open, portalled = true, portalTarget, contentProps, atPointer = false, ref }: SurfaceProps) {
  const [peers] = useState(() => new Set<() => void>());
  const modal = useContext(ModalOwner);
  const inherited = useContext(Level);
  const target = portalTarget ?? (depth ? inherited.target : undefined);
  const nested = variant === "submenu";
  const Positioner = positioned ? Menu.Positioner : "div";
  const api = useMenuContext();
  const layer = useSurfaceDepth();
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
        style={layer}>
        <Menu.Content {...contentProps} ref={attach}
          className={cx("qk-menu", variant === "context" ? "qk-menu--context" : "qk-menu--viewport", contentProps?.className)}
          style={{ ...(nested ? resolveSubmenuContentStyle(width, minWidth, maxWidth) : resolveViewportMenuContentStyle(width, minWidth, maxWidth, atPointer)), ...contentProps?.style, ...(!positioned && { transitionProperty: "opacity" }) }}
          inert={inertAttribute(!open)} data-qk-menu-content={nested ? undefined : ""} data-qk-context-menu-content={variant === "context" ? "" : undefined}
          data-qk-submenu-content={nested ? "" : undefined}><SurfaceScope id={api.getContentProps().id}>{children}</SurfaceScope></Menu.Content>
      </Positioner>
    </ThemePortal>
  </Level.Provider>;
});
