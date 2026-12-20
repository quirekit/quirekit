import { Portal } from "@ark-ui/react/portal";
import { usePresenceContext } from "@ark-ui/react/presence";
import { useContext, useMemo, type PropsWithChildren } from "react";
import { InheritedPortals, useQuireOverlayHost, Theme, ThemeSurface } from "./context";
import type { PortalOptions } from "./types";

/** @param props - Ark presence subtree and destination. @returns A theme bridge only for mounted layers. */
export function ThemePortal({ children, portalled = true, portalTarget }: PropsWithChildren<PortalOptions>) {
  const { target } = useQuireOverlayHost(portalTarget);
  const scope = useContext(Theme);
  const inherited = useContext(InheritedPortals);
  const presence = usePresenceContext();
  const container = useMemo(() => ({
    current: typeof target === "string" ? (typeof document === "undefined" ? null : document.querySelector<HTMLElement>(target)) : target ?? null
  }), [target]);
  if (presence.unmounted) return null;
  if (!portalled) return children;
  const body = typeof target === "string" ? target === "body" : target === target.ownerDocument.body;
  const localHost = inherited || !body;
  return <Portal container={container}>{localHost && !scope?.host
    ? children : <ThemeSurface bridge localHost={localHost}>{children}</ThemeSurface>}</Portal>;
}
