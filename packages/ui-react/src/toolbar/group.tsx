import { useContext } from "react";
import { cx } from "../shared/classes";
import { Orientation } from "./navigation";
import type { QuireToolbarGroupProps } from "./types";

/** @param props - Labelled group in the parent scope. @returns Grouped controls in the parent's orientation. */
export function QuireToolbarGroup({ label, className, ...props }: QuireToolbarGroupProps) {
  const orientation = useContext(Orientation);
  if (!orientation) throw new Error("QuireToolbarGroup requires a QuireToolbar");
  return <div {...props} role="group" aria-label={label}
    className={["qk-toolbar__group", "qk-toolbar__group--" + orientation, className].filter(Boolean).join(" ")} />;
}

/** @returns A visual and semantic divider perpendicular to the toolbar. */
export function QuireToolbarSeparator() {
  const parent = useContext(Orientation);
  if (!parent) throw new Error("QuireToolbarSeparator requires a QuireToolbar");
  const orientation = parent === "horizontal" ? "vertical" : "horizontal";
  return <span role="separator" aria-orientation={orientation} className={cx("qk-toolbar__separator", `qk-toolbar__separator--${orientation}`)} />;
}
