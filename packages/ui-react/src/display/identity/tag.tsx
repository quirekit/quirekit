import { useId } from "react";
import { withRef } from "../../shared/react";
import { QuireIconButton } from "../../button/button";
import { useQuireKitMessages } from "../../providers/context";
import { QuireIcon } from "../../providers/icon";
import { cx } from "../../shared/classes";
import type { QuireTagProps } from "./types";

/** @param props - Token content and removal policy. @returns A tag that leaves removal to its owner. */
export const QuireTag = /* @__PURE__ */ withRef(function QuireTag({ color = "neutral", variant = "soft", size = "sm", label, icon, leading, trailing,
  closable = false, disabled = false, truncate = false, maxWidth, onClose, className, style, children, ...rest }: QuireTagProps) {
  const text = useQuireKitMessages("tag");
  const id = "qk-tag-" + useId() + "-content";
  return <span {...rest} className={cx("qk-tag", "qk-tag--" + color, "qk-tag--" + variant, "qk-tag--" + size,
    closable && "qk-tag--closable", className)} style={maxWidth ? { maxWidth: "min(100%, " + maxWidth + ")", ...style } : style}>
    {(leading != null || icon) && <span className="qk-tag__decoration" aria-hidden="true">
      {leading ?? (icon && <QuireIcon name={icon} size={size === "md" ? 16 : 12} />)}
    </span>}
    <span id={label ? undefined : id} aria-hidden={label ? true : undefined}
      className={cx("qk-tag__content", truncate && "qk-tag__content--truncate")}>{children}</span>
    {label && <span id={id} className="sr-only">{label}</span>}
    {trailing != null && <span className="qk-tag__decoration" aria-hidden="true">{trailing}</span>}
    {closable && <QuireIconButton size="xs" color={color} variant="text" label={text.remove} disabled={disabled}
      className={cx("qk-tag__close", variant === "solid" && "qk-tag__close--solid")} aria-describedby={id}
      onClick={(event) => {
        event.stopPropagation();
        if (!disabled) onClose?.(event);
      }}><QuireIcon name="close" size={12} /></QuireIconButton>}
  </span>;
});
