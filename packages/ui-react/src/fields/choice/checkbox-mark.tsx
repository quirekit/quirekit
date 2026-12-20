import type { ComponentPropsWithRef } from "react";
import type { QuireKitCheckboxSize, QuireKitCheckboxState } from "@quirekit/ui/shared";
import { QuireIcon } from "../../providers/icon";

/**
 * @param props - Checked state, size and attributes from the owning checkbox or tree node.
 * @returns A decorative square without a second focus target or form input.
 */
export function CheckboxMark({ checked, size, ...attrs }: ComponentPropsWithRef<"span"> & {
  checked: QuireKitCheckboxState;
  size: QuireKitCheckboxSize;
}) {
  return <span {...attrs} aria-hidden="true" className={"qk-checkbox__control qk-checkbox__control--" + size}
    data-state={checked === "indeterminate" ? "indeterminate" : checked ? "checked" : "unchecked"}>
    <span className="qk-checkbox__indicator"><QuireIcon name="check" /></span>
    <span className="qk-checkbox__mixed-mark" />
  </span>;
}
