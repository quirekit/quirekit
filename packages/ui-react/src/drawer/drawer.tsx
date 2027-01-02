import { Drawer, useDrawer, useDrawerContext, type UseDrawerReturn } from "@ark-ui/react/drawer";
import { createContext, useContext, useImperativeHandle, useMemo, type ComponentPropsWithRef } from "react";
import { panelCloseClass, createDrawerCloseBoundary, handleDrawerInteractOutside, type QuireKitDrawerSide } from "@quirekit/ui/shared";
import { inertAttribute, withRef } from "../shared/react";
import { ThemePortal } from "../providers/portal";
import { SurfaceScope, useSurfaceDismissal } from "../providers/surface";
import { ModalNotices } from "../feedback/notices";
import { ModalScope } from "../providers/modal";
import { QuireIcon } from "../providers/icon";
import { useQuireKitMessages } from "../providers/context";
import { useControllable } from "../shared/state";
import { cx } from "../shared/classes";
import type { QuireDrawerContentProps, QuireDrawerRootProps } from "./types";

const Layout = createContext<{ side: QuireKitDrawerSide; drag: boolean }>({ side: "end", drag: true });

/** @param props - Drawer behavior and synchronous close policy. @returns A single guarded Ark provider. */
export const QuireDrawerRoot = /* @__PURE__ */ withRef(function QuireDrawerRoot({ ref, side = "end", open, defaultOpen = false, children, dragEnabled = true,
  defaultSnapPoint, onOpenChange, onCloseRequest, onSnapPointChange, onTriggerValueChange, lazyMount = true, unmountOnExit = true,
  onExitComplete, closeOnEscape = true, closeOnInteractOutside = true, ...props }: QuireDrawerRootProps) {
  const [visible, change] = useControllable(open, defaultOpen, onOpenChange);
  const boundary = useMemo(() => createDrawerCloseBoundary({
    isOpen: () => visible, notify: request => onCloseRequest?.(request), close: () => change(false)
  }), [visible, onCloseRequest, change]);
  useImperativeHandle(ref, () => boundary, [boundary]);
  const { requestClose } = boundary;
  const dismissWithOwner = useSurfaceDismissal();
  const modal = props.modal ?? true;
  const api: UseDrawerReturn = useDrawer({
    role: "dialog", modal: true, trapFocus: true, preventScroll: true, restoreFocus: true, preventDragOnScroll: true,
    snapPoints: [1], defaultSnapPoint: defaultSnapPoint ?? undefined, ...props, open: visible, swipeDirection: side === "bottom" ? "down" : side,
    closeOnEscape, closeOnInteractOutside,
    onEscapeKeyDown(event) {
      if (!event.defaultPrevented && closeOnEscape) requestClose("escape");
      event.preventDefault();
    },
    onInteractOutside(event) {
      handleDrawerInteractOutside(event, closeOnInteractOutside, requestClose);
    },
    // A modal task outlives the menu that opened it.
    onRequestDismiss(event) {
      if (modal) event.preventDefault();
      else dismissWithOwner(event);
    },
    onOpenChange: next => { if (next.open) change(true); else requestClose(api.dragging ? "swipe" : "programmatic"); },
    onSnapPointChange: next => onSnapPointChange?.(next.snapPoint),
    onTriggerValueChange: next => onTriggerValueChange?.(next.value)
  });
  // Replace only dismissal entries. Ark retains trigger switching, focus and gesture ownership.
  const guarded: UseDrawerReturn = {
    ...api,
    setOpen: next => { if (next) api.setOpen(true); else requestClose(); },
    getCloseTriggerProps: () => ({
      ...api.getCloseTriggerProps(),
      onClick: event => { if (!event.defaultPrevented) requestClose("close-trigger"); }
    }),
    getTriggerProps(options) {
      const original = api.getTriggerProps(options);
      return { ...original, onClick(event) {
        if (event.defaultPrevented) return;
        if (api.open && (options?.value === undefined || options.value === api.triggerValue)) requestClose("trigger");
        else original.onClick?.(event);
      } };
    }
  };
  return <Layout.Provider value={{ side, drag: dragEnabled && !onCloseRequest }}>
    <Drawer.RootProvider value={guarded} lazyMount={lazyMount} unmountOnExit={unmountOnExit} onExitComplete={onExitComplete}>
      {children}
    </Drawer.RootProvider>
  </Layout.Provider>;
});

/** @param props - Native opening control. @returns The drawer trigger. */
export const QuireDrawerTrigger = /* @__PURE__ */ withRef(function QuireDrawerTrigger({ className, ...props }: ComponentPropsWithRef<typeof Drawer.Trigger>) {
  return <Drawer.Trigger {...props} className={cx("qk-drawer__trigger", className)} />;
});

/** @param props - Native dismissal control. @returns The guarded close trigger. */
export const QuireDrawerCloseTrigger = /* @__PURE__ */ withRef(function QuireDrawerCloseTrigger({ className, ...props }: ComponentPropsWithRef<typeof Drawer.CloseTrigger>) {
  const { side } = useContext(Layout);
  return <Drawer.CloseTrigger {...props} className={cx(!props.asChild && "qk-drawer__close-trigger",
    !props.asChild && side === "bottom" && "qk-drawer__close-trigger--touch", className)} />;
});

/** @param props - Task surface, actions and presentation. @returns An accessible side or bottom drawer. */
export function QuireDrawerContent({ title, description, children, header, headerActions, footer, portalled = true, portalTarget,
  size = "medium", draggable, showGrabber, showBackdrop = true, showClose = true, contentInert, className, style, bodyStyle, contentAttributes }: QuireDrawerContentProps) {
  const { side, drag } = useContext(Layout);
  const bottom = side === "bottom";
  const api = useDrawerContext();
  const text = useQuireKitMessages("drawer");
  return <ThemePortal portalled={portalled} {...(portalTarget && { portalTarget })}>
    {showBackdrop && <Drawer.Backdrop className="qk-drawer__backdrop" />}
    <Drawer.Positioner className={"qk-drawer__positioner qk-drawer__positioner--" + side}>
      <Drawer.Content {...contentAttributes} draggable={drag && (draggable ?? !bottom)} inert={inertAttribute(contentInert)} aria-hidden={contentInert || undefined}
        style={style} className={cx("qk-drawer__content", "qk-drawer__content--" + side, "qk-drawer__content--" + size, className)}>
        <ModalScope open={api.open}><SurfaceScope id={api.getContentProps().id}>
          {header ?? <header className={cx("qk-drawer__header", bottom && "qk-drawer__header--bottom")}>
            {drag && (showGrabber ?? bottom) && <Drawer.Grabber aria-hidden="true" className="qk-drawer__grabber">
              <Drawer.GrabberIndicator className="qk-drawer__grabber-indicator" />
            </Drawer.Grabber>}
            <span className="qk-drawer__heading">
              <Drawer.Title className="qk-drawer__title">{title}</Drawer.Title>
              {description && <Drawer.Description className="qk-drawer__description">{description}</Drawer.Description>}
            </span>
            {(headerActions || showClose) && <span className="qk-drawer__header-actions">
              {headerActions}
              {showClose && <QuireDrawerCloseTrigger aria-label={text.close} className={panelCloseClass}><QuireIcon name="close" /></QuireDrawerCloseTrigger>}
            </span>}
          </header>}
          <div className={cx("qk-drawer__body", bottom && "qk-drawer__body--bottom")} style={bodyStyle}>{children}</div>
          {footer && <footer className={cx("qk-drawer__footer", bottom && "qk-drawer__footer--bottom")}>{footer}</footer>}
          {api.open && <ModalNotices />}
        </SurfaceScope></ModalScope>
      </Drawer.Content>
    </Drawer.Positioner>
  </ThemePortal>;
}

export {
  QuireDrawerRoot as QuireSheetRoot, QuireDrawerContent as QuireSheetContent,
  QuireDrawerCloseTrigger as QuireSheetCloseTrigger, QuireDrawerTrigger as QuireSheetTrigger
};
