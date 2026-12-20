import { defaultControlSize } from "@quirekit/ui/shared";
import { NumberInput } from "@ark-ui/react/number-input";
import { withRef } from "../../shared/react";
import { QuireIcon } from "../../providers/icon";
import { useQuireKitLocale, useQuireKitMessages } from "../../providers/context";
import { cx } from "../../shared/classes";
import { useControl } from "../shared/control";
import type { QuireInputNumberProps } from "./types";

/** @param props - Native numeric constraints and locale formatting policy. @returns Number input with step controls. */
export const QuireInputNumber = /* @__PURE__ */ withRef(function QuireInputNumber(props: QuireInputNumberProps) {
  const { field, label: fieldLabel, input } = useControl();
  const { ref, label, size = defaultControlSize, defaultValue = "", value, width = "160px", style, className,
    disabled = field?.disabled ?? false, readOnly = field?.readOnly ?? false, required = field?.required ?? false,
    invalid = field?.invalid ?? false, onValueChange, placeholder, id, ids, ...rest } = props;
  const locale = useQuireKitLocale();
  const text = useQuireKitMessages("inputNumber");
  const accessible = props["aria-label"] ?? label;
  const title = accessible || fieldLabel;
  const hint = placeholder ?? (title ? text.fieldPlaceholder(title) : text.placeholder);
  const nativeId = ids?.input ?? id ?? field?.ids.control;
  const root = Object.fromEntries(Object.entries(rest).filter(([name]) => !name.startsWith("aria-")));
  const aria = Object.fromEntries(Object.entries(rest).filter(([name]) => name.startsWith("aria-")));

  return <NumberInput.Root allowMouseWheel={false} allowOverflow clampValueOnBlur focusInputOnChange inputMode="decimal"
    spinOnPress step={1} {...root} {...(id && { id })} ids={{ ...ids, ...(nativeId && { input: nativeId }) }}
    disabled={disabled} readOnly={readOnly} required={required} invalid={invalid} locale={locale}
    value={value} defaultValue={defaultValue} onValueChange={details => onValueChange?.(details.value, details)}
    translations={{ incrementLabel: text.increment(label), decrementLabel: text.decrement(label) }}
    style={{ width, ...style }} className={cx("qk-input-number", "qk-input-number--" + size, invalid && "qk-input-number--invalid", className)}>
    <NumberInput.Control className={cx("qk-input-number__control", "group", invalid && "qk-input-number__control--invalid")}>
      <NumberInput.Input ref={ref} aria-errormessage={input?.["aria-errormessage"]} {...aria}
        placeholder={hint} aria-label={accessible} className="qk-input-number__input" />
      <span className="qk-input-number__stepper">
        <NumberInput.IncrementTrigger className="qk-input-number__stepper-button" tabIndex={-1}>
          <QuireIcon name="triangleUp" size={12} />
          <QuireIcon name="plus" />
        </NumberInput.IncrementTrigger>
        <NumberInput.DecrementTrigger className="qk-input-number__stepper-button" tabIndex={-1}>
          <QuireIcon name="triangleDown" size={12} />
          <QuireIcon name="minus" />
        </NumberInput.DecrementTrigger>
      </span>
    </NumberInput.Control>
  </NumberInput.Root>;
});
