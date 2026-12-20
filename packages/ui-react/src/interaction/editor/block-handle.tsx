import { quireBlockHandleHeight, quireBlockHandleRadius, quireBlockHandleWidth, quireBlockToneColor } from "@quirekit/ui/shared";
import { withRef } from "../../shared/react";
import { QuireButton } from "../../button/button";
import { QuireIcon } from "../../providers/icon";
import { cx } from "../../shared/classes";
import type { QuireBlockHandleProps } from "./types";

/** @param props - Type mark and host actions. @returns A compact button with a stable gutter footprint. */
export const QuireBlockHandle = /* @__PURE__ */ withRef(function QuireBlockHandle({ label, icon, badge, tone = "neutral", className, style, ...button }: QuireBlockHandleProps) {
  return <QuireButton {...button} size="xs" color="neutral" variant="outline" aria-label={label}
    className={cx("qk-block-handle", className)} style={{
      ...style, width: quireBlockHandleWidth, height: quireBlockHandleHeight,
      minHeight: quireBlockHandleHeight, borderRadius: quireBlockHandleRadius
    }}>
    <span className="qk-block-handle__content" aria-hidden="true">
      <span className="qk-block-handle__type" style={{ color: quireBlockToneColor(tone) }}>
        {badge ? <span className="qk-type-helper">{badge}</span> : icon && <QuireIcon name={icon} size={16} />}
      </span>
      <QuireIcon name="gripVertical" size={16} className="qk-block-handle__grip" />
    </span>
  </QuireButton>;
});
