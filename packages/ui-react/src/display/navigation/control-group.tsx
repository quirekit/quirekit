import { withRef } from "../../shared/react";
import { cx } from "../../shared/classes";
import type { QuireControlGroupProps } from "./types";

/** @param props - Orientation and child controls. @returns A connected group preserving child semantics. */
export const QuireControlGroup = /* @__PURE__ */ withRef(function QuireControlGroup({ orientation = "horizontal", block = false, className, ...rest }: QuireControlGroupProps) {
  return <div {...rest} role="group" data-orientation={orientation}
    className={cx("qk-control-group", "qk-control-group--" + orientation, block && "qk-control-group--block", className)} />;
});
