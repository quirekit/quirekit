import { claimedMenuFocus, createMenuFocusReturn, hierarchyPanelGap } from "@quirekit/ui/shared";
import { ark } from "@ark-ui/react/factory";
import { Menu } from "@ark-ui/react/menu";
import { useContext, useId, useLayoutEffect, useRef, useState, type ComponentPropsWithRef } from "react";
import { withRef } from "../shared/react";
import { Overlay } from "../providers/context";
import { useModalOwner } from "../providers/modal";
import { useSurfaceDismissal } from "../providers/surface";
import { useControllable } from "../shared/state";
import { ContextRegion } from "./region";
import { QuireMenuItems } from "./items";
import { KeepRootOpen, Surface } from "./surface";
import type { QuireMenuProps, QuireContextMenuProps } from "./types";

/** @param props - Trigger and either declarative entries or composed children. @returns A command menu. */
export function QuireMenu(props: QuireMenuProps) {
  return <Root {...props} />;
}

/**
 * WebKit suppresses the activation click when a touch press is cancelled to preserve mouse focus.
 * @param props - Ark trigger bindings and the consumer's original control.
 * @returns The same control with native touch activation and Ark's mouse and keyboard handling.
 */
const MenuButton = /* @__PURE__ */ withRef(function MenuButton({ onPointerDown, ...props }: ComponentPropsWithRef<"button">) {
  return <ark.button asChild {...props} onPointerDown={event => {
    if (event.pointerType !== "touch") onPointerDown?.(event);
  }} />;
});

/** @param props - Pointer or keyboard region. @returns A context menu. */
export function QuireContextMenu({ label, trigger, triggerId, restoreFocus = true, disabled = false, ...props }: QuireContextMenuProps) {
  const id = useId();
  return <Root {...props} ariaLabel={label} region={{
    label, trigger, restoreFocus, disabled, triggerId: triggerId ?? "qk-context-" + (props.id ?? id) + "-trigger"
  }} />;
}

/** @param props - Shared machine inputs and optional invocation region. @returns A coordinated layer. */
function Root({ id, trigger, region, items, children, ariaLabel, open, defaultOpen = false, onOpenChange, onSelect,
  onExitComplete, onInteractOutside, onEscapeKeyDown, onHighlightChange, anchorPoint, initialFocus, closeOnSelect = true, loopFocus = true, typeahead = true,
  placement = "bottom-start", positioned = true, width, minWidth, maxWidth, portalled = true, portalTarget,
  renderLeading, ...attrs }: QuireMenuProps & { region?: Pick<QuireContextMenuProps, "label" | "disabled" | "restoreFocus" | "triggerId" | "trigger"> }) {
  const { strategy = "fixed" } = useContext(Overlay);
  const owner = useModalOwner();
  const [active, change] = useControllable(open, defaultOpen, onOpenChange);
  const visible = owner.ready && active && !region?.disabled;
  const dismissWithOwner = useSurfaceDismissal();
  const [content, setContent] = useState<HTMLDivElement | null>(null);
  const retaining = useRef(false);
  /** Some menu runtimes request a root close even after a child consumed Escape. Reject only that same dispatch. */
  function keepRootOpen() {
    retaining.current = true;
    // The React menu machine queues the root close in a microtask after this
    // callback returns. Release after that dispatch, before the next keydown.
    queueMicrotask(() => queueMicrotask(() => { retaining.current = false; }));
  }
  const label = ariaLabel ?? attrs["aria-label"];
  const useEntries = !!items && children == null;
  const point = anchorPoint && [anchorPoint.x, anchorPoint.y].join(",");
  useLayoutEffect(() => {
    // Lazy menu content can mount after the open transition. Only the first mount should claim focus.
    if (visible && initialFocus === "menu") content?.focus({ preventScroll: true });
  }, [content, visible, initialFocus, point]);
  useLayoutEffect(() => {
    if (region?.disabled && active) change(false);
  }, [region?.disabled]);
  // A menu opened at the pointer has no trigger to return focus to, so it returns focus to the element it opened over.
  const [focusReturn] = useState(createMenuFocusReturn);
  const pointer = visible && anchorPoint !== undefined;
  useLayoutEffect(() => {
    if (!pointer) return;
    focusReturn.open(typeof document === "undefined" ? undefined : document);
    return () => focusReturn.close();
  }, [pointer, focusReturn]);
  return <Menu.Root key={point ?? "trigger"} onExitComplete={onExitComplete} onEscapeKeyDown={onEscapeKeyDown} onInteractOutside={onInteractOutside} lazyMount unmountOnExit {...(id && { id })} open={visible}
    {...(region?.triggerId && { ids: { contextTrigger: region.triggerId } })} {...(label && { "aria-label": label })}
    {...(anchorPoint && { anchorPoint })} closeOnSelect={closeOnSelect} loopFocus={loopFocus} typeahead={typeahead}
    onRequestDismiss={dismissWithOwner} finalFocusEl={() => claimedMenuFocus() ?? (region && !region.restoreFocus ? document.body : null)}
    positioning={{ placement, gutter: region ? 2 : hierarchyPanelGap, flip: true, slide: true, overflowPadding: 8, strategy,
      ...(anchorPoint && { getAnchorRect: () => ({
        x: anchorPoint.x, y: anchorPoint.y, top: anchorPoint.y, bottom: anchorPoint.y,
        left: anchorPoint.x, right: anchorPoint.x, width: 0, height: 0
      }) }) }}
    onOpenChange={details => { if (owner.ready && !region?.disabled && !retaining.current) change(details.open); }}
    onHighlightChange={details => onHighlightChange?.(details.highlightedValue)}
    onSelect={details => { if (!useEntries) onSelect?.(details.value); }}>
    {region ? <ContextRegion {...attrs} {...region} /> : trigger && (
      <Menu.Trigger asChild><MenuButton>{trigger}</MenuButton></Menu.Trigger>
    )}
    <Surface ref={initialFocus === "menu" ? setContent : null} variant={region ? "context" : "viewport"} depth={0} open={visible} portalled={portalled}
      atPointer={anchorPoint !== undefined || region !== undefined}
      positioned={positioned} {...(portalTarget && { portalTarget })} {...{ width, minWidth, maxWidth }}
      contentProps={{ ...(region ? { "aria-labelledby": region.triggerId } : attrs), "aria-label": label }}>
      <KeepRootOpen.Provider value={keepRootOpen}>{useEntries ? <QuireMenuItems items={items} closeOnSelect={closeOnSelect} renderLeading={renderLeading}
        contentProps={region ? undefined : attrs} onSelect={onSelect} /> : children}</KeepRootOpen.Provider>
    </Surface>
  </Menu.Root>;
}
