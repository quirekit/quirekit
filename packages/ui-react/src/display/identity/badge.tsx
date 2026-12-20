import { badgeCount } from "@quirekit/ui/shared";
import { useId } from "react";
import { withRef } from "../../shared/react";
import { useQuireKitMessages } from "../../providers/context";
import { cx } from "../../shared/classes";
import type { QuireBadgeProps } from "./types";

/** @param props - Count or dot and optional anchor. @returns A badge exposing the uncapped count to its anchor. */
export const QuireBadge = /* @__PURE__ */ withRef(function QuireBadge({ count, max = 99, dot = false, showZero = false, label, color = "danger",
  variant = "solid", size = "sm", children, className, ...rest }: QuireBadgeProps) {
  const text = useQuireKitMessages("badge");
  const id = "qk-badge-" + useId();
  const formatted = badgeCount(count ?? 0, max);
  const visible = dot || (count !== undefined && (showZero || formatted.accessible !== "0"));
  return <span {...rest} className={cx("qk-badge", className)}>
    {typeof children === "function" ? children({ descriptionId: visible ? id : undefined }) : children}
    {visible && <span aria-hidden="true" className={cx("qk-badge__indicator", "qk-badge--" + color,
      "qk-badge--" + variant, "qk-badge--" + size, children != null && "qk-badge__indicator--attached",
      dot && "qk-badge__indicator--dot")}>{dot ? "" : formatted.visual}</span>}
    {visible && <span id={id} className="sr-only">{label || (dot ? text.dot : formatted.accessible)}</span>}
  </span>;
});
