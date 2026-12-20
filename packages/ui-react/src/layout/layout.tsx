import { createElement, useId, type CSSProperties } from "react";
import { resolveSpaceGap, type QuireKitSpaceProps } from "@quirekit/ui/shared";
import { withRef } from "../shared/react";
import { cx } from "../shared/classes";
import type { QuireSeparatorProps, QuireSpaceProps } from "./types";

/** @param props - Semantic container, spacing and native attributes. @returns A single layout element. */
export const QuireSpace = /* @__PURE__ */ withRef(function QuireSpace<Tag extends NonNullable<QuireKitSpaceProps["as"]> = "div">({
  as, orientation = "horizontal", gap = "inline", rowGap, columnGap, align, justify = "start",
  wrap = true, block, className, style, ...native
}: QuireSpaceProps<Tag>) {
  const horizontal = orientation === "horizontal";
  const spacing: CSSProperties = {
    rowGap: resolveSpaceGap(rowGap ?? gap),
    columnGap: resolveSpaceGap(columnGap ?? gap),
    alignItems: align ?? (horizontal ? "center" : "stretch"),
    justifyContent: justify === "between" ? "space-between" : justify,
    ...style
  };
  return createElement(as ?? "div", {
    ...native, "data-orientation": orientation,
    className: cx("qk-space", "qk-space--" + orientation, block && "qk-space--block", wrap && horizontal && "qk-space--wrap", className),
    style: spacing
  });
});

/** @param props - Boundary direction, label placement and semantics. @returns One or two decorative lines with an optional label. */
export const QuireSeparator = /* @__PURE__ */ withRef(function QuireSeparator({ orientation = "horizontal", type = "solid", position = "center",
  stretch = false, decorative = false, className, label, children, ...native }: QuireSeparatorProps) {
  const id = "qk-separator-" + useId() + "-label";
  const content = children ?? label;
  const labelled = content !== undefined && content !== false && content !== "";
  const vertical = orientation === "vertical";
  const line = <span className="qk-separator__line" aria-hidden="true" />;
  return <div {...native} role={decorative ? "presentation" : "separator"}
    aria-orientation={decorative ? undefined : orientation}
    aria-labelledby={decorative ? undefined : native["aria-labelledby"] ?? (labelled ? id : undefined)}
    data-orientation={orientation}
    className={cx("qk-separator", "qk-separator--" + orientation, "qk-separator--" + type,
      vertical && !stretch && !labelled && "qk-separator--inline", vertical && stretch && "qk-separator--stretch", className)}>
    {(!labelled || position !== "start") && line}
    {labelled && <span id={id} className="qk-separator__label">{content}</span>}
    {labelled && position !== "end" && line}
  </div>;
});
