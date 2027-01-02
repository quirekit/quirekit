import { holdActionToasts, panelCloseClass } from "@quirekit/ui/shared";
import { createToaster, Toast, Toaster } from "@ark-ui/react/toast";
import { useId } from "react";
import { useQuireKitMessages } from "../providers/context";
import { QuireIcon } from "../providers/icon";
import type { QuireKitCreateToasterProps, QuireKitToaster, QuireToasterProps } from "./types";

/** @param props - Placement and queuing policy. @returns A notification store local to its application. */
export function createQuireKitToaster(props: QuireKitCreateToasterProps): QuireKitToaster {
  return holdActionToasts(createToaster(props), props.duration);
}

const icons = { success: "circleCheck", warning: "triangleAlert", error: "circleX", loading: "loaderCircle", info: "circleInfo" };

/** @param props - Notification store and appearance. @returns Timed feedback with optional actions. */
export function QuireToaster({ toaster, showIcon = true, appearance = "outline", renderIcon }: QuireToasterProps) {
  const labels = useQuireKitMessages("toast");
  const region = "qk-notices-" + useId();
  // Ark names viewports by placement only; this unnamed region gives each one a unique id for open modals.
  return <div id={region} role="region" className="qk-layout-contents" data-qk-notices=""><Toaster toaster={toaster} className="qk-toast__group">{toast => {
    const type = toast.type && Object.hasOwn(icons, toast.type) ? toast.type as keyof typeof icons : "info";
    const iconName = icons[type];
    return <Toast.Root className={"qk-toast qk-toast--" + type + " qk-toast--appearance-" + appearance}>
      {showIcon && <span className="qk-toast__icon" aria-hidden="true">{renderIcon?.({ toast, iconName }) ??
        <QuireIcon name={iconName} className={type === "loading" ? "qk-toast__spinner" : undefined} size={20} />}</span>}
      <span className="qk-toast__body">
        {toast.title && <Toast.Title className="qk-toast__title">{toast.title}</Toast.Title>}
        {toast.description && <Toast.Description className="qk-toast__description">{toast.description}</Toast.Description>}
      </span>
      {toast.action && <Toast.ActionTrigger className="qk-toast__action qk-button qk-button--neutral-ghost qk-button--sm">
        {toast.action.label}
      </Toast.ActionTrigger>}
      {toast.closable && <Toast.CloseTrigger aria-label={labels.close} className={panelCloseClass + " qk-toast__close-trigger"}>
        <QuireIcon name="close" size={16} />
      </Toast.CloseTrigger>}
    </Toast.Root>;
  }}</Toaster></div>;
}
