import { defaultControlSize, focusFieldSurface } from "@quirekit/ui/shared";
import { ark } from "@ark-ui/react/factory";
import { usePasswordInput } from "@ark-ui/react/password-input";
import { withRef } from "../../shared/react";
import { useQuireKitMessages } from "../../providers/context";
import { cx } from "../../shared/classes";
import { FieldAction } from "../shared/action";
import { useTextModel } from "./model";
import type { QuireInputProps } from "./types";

/** @param props - Native field and password visibility policy. @returns A masked input and keyboard-accessible toggle. */
const Password = /* @__PURE__ */ withRef(function Password({ visibilityToggle = true, visible, defaultVisible = false, onVisibleChange, invalid, ...props }:
  Omit<QuireInputProps, "size" | "width">) {
  const text = useQuireKitMessages("input");
  const machine = usePasswordInput({
    ...(props.id && { ids: { input: props.id } }), visible, defaultVisible, disabled: props.disabled,
    readOnly: props.readOnly, required: props.required, invalid,
    translations: { visibilityTrigger: shown => shown ? text.hidePassword : text.showPassword },
    onVisibilityChange: details => onVisibleChange?.(details.visible)
  });
  const disabled = !!(props.disabled || props.readOnly);
  return <>
    <input {...machine.getInputProps()} {...props} id={props.id ?? machine.getInputProps().id}
      type={machine.visible ? "text" : "password"} />
    {visibilityToggle && <FieldAction {...machine.getVisibilityTriggerProps()} disabled={disabled} tabIndex={0}
      label={machine.visible ? text.hidePassword : text.showPassword} icon={machine.visible ? "eyeOff" : "eye"} size={16}
      onClick={event => { if (event.detail === 0 && !disabled) machine.toggleVisible(); }} />}
  </>;
});

/** @param props - Native input attributes, model and actions. @returns A single-line text input. */
export const QuireInput = /* @__PURE__ */ withRef(function QuireInput(props: QuireInputProps) {
  const { width, size = defaultControlSize, clearable, leading, trailing, className, style, type = "text", textAlign = "start",
    visible, defaultVisible, visibilityToggle, onVisibleChange, onChange, onValueChange, onValueCommit,
    invalid, defaultValue, value, placeholder, ...rest } = props;
  const model = useTextModel(props);
  const native = { ...model.native, ...rest, className: "qk-input__field", style: { textAlign },
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
      onChange?.(event);
      if (!model.disabled && !model.readOnly) model.change(event.currentTarget.value);
    } };
  return <span ref={model.root} onMouseDown={event => focusFieldSurface(event)} style={{ width: width ?? "240px", ...style }}
    className={cx("qk-input", "qk-input--" + size, model.invalid && "qk-input--invalid", model.disabled && "qk-input--disabled", className)}>
    {leading != null && <span className="qk-input__adornment" data-slot="leading">{leading}</span>}
    {type === "password" ? <Password {...native} invalid={model.invalid} {...(visible !== undefined && { visible })}
      {...(defaultVisible !== undefined && { defaultVisible })} {...(visibilityToggle !== undefined && { visibilityToggle })}
      {...(onVisibleChange && { onVisibleChange })} /> : <ark.input {...native} type={type} />}
    {clearable && !model.disabled && !model.readOnly && <span className="qk-field-action__slot">
      {!!model.value && <FieldAction label={model.clearLabel} onPointerDown={event => event.preventDefault()} onClick={() => {
        model.change("");
        model.root.current?.querySelector("input")?.focus();
      }} />}
    </span>}
    {trailing != null && <span className="qk-input__adornment" data-slot="trailing">{trailing}</span>}
  </span>;
});
