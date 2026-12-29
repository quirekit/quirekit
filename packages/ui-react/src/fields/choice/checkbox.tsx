import { defaultControlSize } from "@quirekit/ui/shared";
import { Checkbox } from "@ark-ui/react/checkbox";
import { Switch } from "@ark-ui/react/switch";
import { useId } from "react";
import { CheckboxMark } from "./checkbox-mark";
import { cx } from "../../shared/classes";
import { useControl } from "../shared/control";
import type { QuireCheckboxProps, QuireSwitchProps } from "./types";

/** @param props - One checkable input. @returns Field and item state plus linked help text. */
function useCheck(props: QuireCheckboxProps | QuireSwitchProps) {
  const { field, input } = useControl();
  const id = useId();
  const description = props.description == null ? undefined : id + "-description";
  const help = cx(input?.["aria-describedby"], description) || undefined;
  // Group items can carry extra domain fields. Forward only host metadata
  // to the visible label, leaving the hidden input to its form owner.
  const metadata = Object.fromEntries(Object.entries(props).filter(([key]) => key.startsWith("data-")));
  return {
    description, help, error: input?.["aria-errormessage"],
    root: { ...metadata, style: props.style, name: props.name, value: props.value, form: props.form,
      disabled: props.disabled ?? field?.disabled ?? false, readOnly: props.readOnly ?? field?.readOnly ?? false,
      invalid: props.invalid ?? field?.invalid ?? false, required: props.required ?? field?.required ?? false }
  };
}

/** @param props - Label, state, value and optional description. @returns A native tri-state checkbox. */
export function QuireCheckbox(props: QuireCheckboxProps) {
  const { size = defaultControlSize, checked, defaultChecked = false, onCheckedChange, label, children, className } = props;
  const { root, description, help, error } = useCheck(props);
  return <Checkbox.Root {...root} checked={checked} defaultChecked={defaultChecked}
    inert={props.inert} aria-hidden={props["aria-hidden"]} title={props.title} onDoubleClick={props.onDoubleClick}
    onCheckedChange={details => onCheckedChange?.(details.checked)}
    className={cx("qk-checkbox", "qk-checkbox--" + size, root.invalid && "qk-checkbox--invalid",
      root.disabled && "qk-checkbox--disabled", className)}>
    <Checkbox.Context>{api => <>
      <Checkbox.HiddenInput aria-describedby={help} aria-errormessage={error}
        ref={element => { if (element) element.indeterminate = api.indeterminate; }}
        aria-checked={api.indeterminate ? "mixed" : undefined} />
      <Checkbox.Control asChild>
        <CheckboxMark checked={api.checkedState} size={size} />
      </Checkbox.Control>
    </>}</Checkbox.Context>
    <span className="qk-checkbox__content">
      <Checkbox.Label className="qk-checkbox__label">{children ?? label}
        {root.required && <span aria-hidden="true" className="qk-checkbox__required">*</span>}
      </Checkbox.Label>
      {description && <span id={description} className="qk-checkbox__description">{props.description}</span>}
    </span>
  </Checkbox.Root>;
}

/** @param props - Label, state and native form attributes. @returns A labelled binary switch. */
export function QuireSwitch(props: QuireSwitchProps) {
  const { size = "sm", checked, defaultChecked = false, onCheckedChange, label, children, className } = props;
  const { root, description, help, error } = useCheck(props);
  return <Switch.Root {...root} checked={checked} defaultChecked={defaultChecked}
    onCheckedChange={details => onCheckedChange?.(details.checked)}
    className={cx("qk-switch", "qk-switch--" + size, root.invalid && "qk-switch--invalid",
      root.disabled && "qk-switch--disabled", !!description && "qk-switch--described", className)}>
    <Switch.HiddenInput role="switch" aria-describedby={help} aria-errormessage={error} />
    <span className="qk-switch__content">
      <Switch.Label className="qk-switch__label">{children ?? label}
        {root.required && <span aria-hidden="true" className="qk-switch__required">*</span>}
      </Switch.Label>
      {description && <span id={description} className="qk-switch__description">{props.description}</span>}
    </span>
    <Switch.Control className={"qk-switch__control qk-switch__control--" + size}>
      <Switch.Thumb className={"qk-switch__thumb qk-switch__thumb--" + size} />
    </Switch.Control>
  </Switch.Root>;
}
