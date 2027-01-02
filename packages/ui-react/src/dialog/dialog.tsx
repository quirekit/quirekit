import { Dialog, useDialogContext } from "@ark-ui/react/dialog";
import { panelCloseClass, dialogDimensions, dialogRootDefaults, dialogSurfaceDefaults as defaults } from "@quirekit/ui/shared";
import type { ComponentPropsWithRef } from "react";
import { inertAttribute, withRef } from "../shared/react";
import { ModalNotices, PersistentElements } from "../feedback/notices";
import { ModalScope } from "../providers/modal";
import { useQuireKitMessages } from "../providers/context";
import { QuireIcon } from "../providers/icon";
import { ThemePortal } from "../providers/portal";
import { SurfaceScope, useSurfaceDismissal } from "../providers/surface";
import type { QuireDialogRootProps, QuireDialogContentProps } from "./types";

const noElements: [] = [];

/** @param props - Focus, dismissal and visibility policy. @returns An Ark dialog machine. */
export function QuireDialogRoot({ contentId, ariaLabel, onOpenChange, onRequestDismiss, ...props }: QuireDialogRootProps) {
  const modal = props.modal ?? dialogRootDefaults.modal;
  const dismissWithOwner = useSurfaceDismissal();
  return <PersistentElements.Provider value={props.persistentElements ?? noElements}><Dialog.Root {...dialogRootDefaults}
    {...props} {...(contentId && { ids: { ...props.ids, content: contentId } })}
    {...(ariaLabel && { "aria-label": ariaLabel })} onOpenChange={({ open }) => onOpenChange?.(open)}
    // A modal stays open when the layer below it closes, such as the menu whose item opened it.
    onRequestDismiss={event => { if (modal) event.preventDefault(); else dismissWithOwner(event); onRequestDismiss?.(event); }} /></PersistentElements.Provider>;
}

/** @param props - Native trigger or asChild composition. @returns The opening control. */
export const QuireDialogTrigger = /* @__PURE__ */ withRef(function QuireDialogTrigger({ className, ...props }: ComponentPropsWithRef<typeof Dialog.Trigger>) {
  return <Dialog.Trigger {...props} className={["qk-dialog__trigger", className].filter(Boolean).join(" ")} />;
});

/** @param props - Native trigger or asChild composition. @returns An action that dismisses the dialog. */
export const QuireDialogCloseTrigger = /* @__PURE__ */ withRef(function QuireDialogCloseTrigger({ className, ...props }: ComponentPropsWithRef<typeof Dialog.CloseTrigger>) {
  return <Dialog.CloseTrigger {...props} className={[!props.asChild && "qk-dialog__action-trigger", className].filter(Boolean).join(" ")} />;
});

/** @param props - Title, content, dimensions and task actions. @returns A themed modal surface. */
export function QuireDialogContent({ as: Surface = defaults.as, size, width, height, title, description, headerLeading, headerActions, children,
  showBackdrop = defaults.showBackdrop, showClose = defaults.showClose, busy, errorText, status, footer, portalled = defaults.portalled, portalTarget,
  className, style, ...rest }: QuireDialogContentProps) {
  const dialog = useDialogContext();
  const text = useQuireKitMessages("dialog");
  const dimensions = dialogDimensions({ size, width, height });
  const classes = ["qk-dialog__content", dimensions.className, busy && "qk-dialog__content--busy", className];
  return <ThemePortal portalled={portalled} {...(portalTarget && { portalTarget })}>
    {showBackdrop && <Dialog.Backdrop style={style} inert={inertAttribute(!dialog.open)} className="qk-dialog__backdrop" />}
    <Dialog.Positioner style={style} inert={inertAttribute(!dialog.open)} className="qk-dialog__positioner">
      <Dialog.Content asChild className={classes.filter(Boolean).join(" ")} style={{ ...style, ...dimensions.style }}
        aria-busy={busy || undefined}>
        <Surface {...rest}>
          <ModalScope open={dialog.open}><SurfaceScope id={dialog.getContentProps().id}>
            <header className="qk-dialog__header">
              <span className="qk-dialog__heading">
                <span className="qk-dialog__title-row">
                  {headerLeading}
                  <Dialog.Title className="qk-dialog__title">{title}</Dialog.Title>
                </span>
                {description && <Dialog.Description className="qk-dialog__description">{description}</Dialog.Description>}
              </span>
              {(headerActions != null || showClose) && <span className="qk-dialog__header-actions">
                {headerActions}
                {showClose && <Dialog.CloseTrigger aria-label={text.close} className={panelCloseClass + " qk-dialog__close-trigger"}>
                  <QuireIcon name="close" />
                </Dialog.CloseTrigger>}
              </span>}
            </header>
            <div className="qk-dialog__body">{children}</div>
            {(errorText || status != null) && <div className="qk-dialog__status" role={errorText ? "alert" : "status"}>
              {status ?? errorText}
            </div>}
            {footer != null && <footer className="qk-dialog__footer">{footer}</footer>}
            {dialog.open && <ModalNotices />}
          </SurfaceScope></ModalScope>
        </Surface>
      </Dialog.Content>
    </Dialog.Positioner>
  </ThemePortal>;
}
