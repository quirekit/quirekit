import { alertIcons } from "@quirekit/ui/shared";
import { useId } from "react";
import { withRef } from "../../shared/react";
import { QuireIconButton } from "../../button/button";
import { QuireTypography } from "../../layout";
import { useQuireKitMessages } from "../../providers/context";
import { QuireIcon } from "../../providers/icon";
import { cx } from "../../shared/classes";
import { useControllable } from "../../shared/state";
import type { QuireAlertProps } from "./types";

/** @param props - Message and dismissal policy. @returns An inline notice while open. */
export const QuireAlert = /* @__PURE__ */ withRef(function QuireAlert({ title, description, color = "info", variant = "subtle", icon = alertIcons[color],
  actions, role = "group", closable = false, closeLabel, open, defaultOpen = true, onOpenChange, onClose,
  children, className, ...rest }: QuireAlertProps) {
  const text = useQuireKitMessages("alert");
  const [visible, setVisible] = useControllable(open, defaultOpen, onOpenChange);
  const id = "qk-alert-" + useId() + "-title";
  if (!visible) return null;
  return <div {...rest} role={role} aria-labelledby={title ? id : undefined}
    className={cx("qk-alert", "qk-alert--" + color, "qk-alert--" + variant, className)}>
    {icon && <span className="qk-alert__icon" aria-hidden="true">
      {typeof icon === "string" ? <QuireIcon name={icon} size={20} /> : icon}
    </span>}
    <div className="qk-alert__body">
      {title && <QuireTypography as="div" variant="control" id={id} className="qk-alert__title">{title}</QuireTypography>}
      {description && <QuireTypography as="div" variant="body" className="qk-alert__description">{description}</QuireTypography>}
      {children != null && <div className="qk-alert__content">{children}</div>}
      {actions != null && <div className="qk-alert__actions">{actions}</div>}
    </div>
    {closable && <QuireIconButton label={closeLabel ?? text.close} inline className="qk-alert__close qk-panel-close" onClick={() => {
      setVisible(false);
      onClose?.();
    }}><QuireIcon name="close" size={16} /></QuireIconButton>}
  </div>;
});
