import { HoverCard, useHoverCardContext } from "@ark-ui/react/hover-card";
import { useContext, type ComponentPropsWithRef, type CSSProperties } from "react";
import { withRef } from "../shared/react";
import { ModalOwner, Overlay } from "../providers/context";
import { useModalOwner } from "../providers/modal";
import { ThemePortal } from "../providers/portal";
import { SurfaceScope, useSurfaceDepth } from "../providers/surface";
import { cx } from "../shared/classes";
import { useControllable } from "../shared/state";
import type { QuireHoverCardRootProps, QuireHoverCardContentProps } from "./types";

/** @param props - Preview delays and position. @returns A non-modal Ark preview. */
export function QuireHoverCardRoot({ open, defaultOpen = false, disabled, placement = "bottom-start", gutter = 8,
  positioning, onOpenChange, ...rest }: QuireHoverCardRootProps) {
  const { ready } = useModalOwner();
  const { strategy } = useContext(Overlay);
  const [visible, change] = useControllable(open, defaultOpen, onOpenChange);
  return <HoverCard.Root openDelay={600} closeDelay={300} lazyMount unmountOnExit {...rest}
    open={ready && !disabled && visible} disabled={!ready || !!disabled}
    positioning={{ placement, gutter, flip: true, slide: true, hideWhenDetached: true, ...(strategy && { strategy }), ...positioning }}
    onOpenChange={next => { if (ready && !disabled) change(next.open); }} />;
}

/** @param props - Focusable link or button. @returns A trigger supporting pointer, keyboard and touch. */
export const QuireHoverCardTrigger = /* @__PURE__ */ withRef(function QuireHoverCardTrigger({ onClick, ...props }: ComponentPropsWithRef<typeof HoverCard.Trigger>) {
  const api = useHoverCardContext();
  return <HoverCard.Trigger {...(!props.asChild && { type: "button" })} {...props}
    aria-describedby={api.open ? api.getContentProps().id : undefined}
    onClick={event => { onClick?.(event); if (!event.defaultPrevented) api.setOpen(true); }} />;
});

/** @param props - Preview content. @returns A themed preview layer. */
export const QuireHoverCardContent = /* @__PURE__ */ withRef(function QuireHoverCardContent({ width = "20rem", portalled = true, portalTarget, showArrow, style, className,
  children, ...rest }: QuireHoverCardContentProps) {
  const modal = useContext(ModalOwner);
  const depth = useSurfaceDepth();
  const api = useHoverCardContext();
  return <ThemePortal portalled={portalled} {...(portalTarget && { portalTarget })}>
    <HoverCard.Positioner className={cx("qk-hover-card__positioner", modal && "qk-hover-card__positioner--modal")} style={depth}>
      <HoverCard.Content {...rest} className={cx("qk-hover-card__content", className)}
        style={{ "--qk-hover-card-width": width, ...style } as CSSProperties}><SurfaceScope id={api.getContentProps().id}>{children}</SurfaceScope></HoverCard.Content>
      {showArrow && <HoverCard.Arrow className="qk-hover-card__arrow" aria-hidden="true">
        <HoverCard.ArrowTip className="qk-hover-card__arrow-tip" />
      </HoverCard.Arrow>}
    </HoverCard.Positioner>
  </ThemePortal>;
});
