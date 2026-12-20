import type { CSSProperties } from "react";
import { withRef } from "../../shared/react";
import { cx } from "../../shared/classes";
import type { QuireShimmerProps, QuireSkeletonProps } from "./types";

/** @param props - Placeholder geometry and loading state. @returns A decorative placeholder or unwrapped content. */
export const QuireSkeleton = /* @__PURE__ */ withRef(function QuireSkeleton({ loading = true, width = "100%", height = "var(--qk-skeleton-line-height)",
  shape = "rectangle", animated = true, children, className, style, ...rest }: QuireSkeletonProps) {
  if (!loading) return <>{children}</>;
  return <span {...rest} aria-hidden="true"
    className={cx("qk-skeleton", "qk-skeleton--" + shape, animated && "qk-skeleton--animated", className)}
    style={{ width: shape === "circle" ? height : width, height, ...style }} />;
});

/** @param props - Text and optional cycle length. @returns Legible text with theme-controlled motion. */
export const QuireShimmer = /* @__PURE__ */ withRef(function QuireShimmer({ text, active = true, duration, className, style, ...rest }: QuireShimmerProps) {
  const cycle = duration !== undefined && Number.isFinite(duration) && duration > 0 ? duration + "ms" : undefined;
  return <span {...rest} className={cx("qk-shimmer", className)} data-active={active}
    style={{ "--qk-shimmer-duration": cycle, ...style } as CSSProperties}>{text}</span>;
});
