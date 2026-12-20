import type { ComponentProps } from "react";
import { QuireIcon } from "../../providers/icon";
import { cx } from "../../shared/classes";
import { withRef } from "../../shared/react";

/** A mark pressed inside a field, such as clearing its value or opening its calendar. */
interface FieldActionProps extends Omit<ComponentProps<"button">, "children"> {
  /** Accessible action name. */ label: string;
  /** Mark drawn without a background; a clear mark by default. */ icon?: ComponentProps<typeof QuireIcon>["name"];
  /** Mark size in pixels. */ size?: ComponentProps<typeof QuireIcon>["size"];
}

/** @param props - Label, mark and native attributes. @returns An icon-only action that never paints a background. */
export const FieldAction = /* @__PURE__ */ withRef(function FieldAction({ label, icon = "close", size = 12, className, ...rest }: FieldActionProps) {
  return <button {...rest} type="button" aria-label={label} className={cx("qk-field-action", className)}><QuireIcon name={icon} size={size} /></button>;
});
