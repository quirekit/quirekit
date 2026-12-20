import { defaultControlSize } from "@quirekit/ui/shared";
import { PinInput } from "@ark-ui/react/pin-input";
import { useId, useRef, useState, type SyntheticEvent } from "react";
import { useQuireKitMessages } from "../../providers/context";
import { cx } from "../../shared/classes";
import { useControl, useNativeReset } from "../shared/control";
import type { QuirePinInputProps } from "./types";

const pattern = { numeric: "[0-9]", alphabetic: "[a-zA-Z]", alphanumeric: "[a-zA-Z0-9]" };

/** @param props - Cell policy and native form association. @returns A short code controlled through a single string. */
export function QuirePinInput(props: QuirePinInputProps) {
  const { field, input } = useControl();
  const { id, length = 4, type = "numeric", value, defaultValue = "", size = defaultControlSize, label, className,
    disabled = field?.disabled ?? false, readOnly = field?.readOnly ?? false,
    required = field?.required ?? false, invalid = field?.invalid ?? false, placeholder = "", form, name,
    otp = false, mask = false, sanitizeValue, onValueChange, onValueComplete, onValueInvalid, onInvalid,
    "aria-describedby": description, "aria-errormessage": error, ...rest } = props;
  const messages = useQuireKitMessages("pinInput");
  const count = Number.isInteger(length) && length > 0 ? length : 4;
  const machineId = "qk-pin-" + useId();
  const title = props["aria-label"] ?? label ?? messages.label;
  const hidden = useRef<HTMLInputElement>(null);
  const [cells, setCells] = useState(() => (value ?? defaultValue).split(""));
  // Keep empty cells between filled positions when a controlled host echoes the same string.
  const characters = value === undefined || value === cells.join("") ? cells : value.split("");
  useNativeReset(hidden, form, () => {
    const next = defaultValue.slice(0, count);
    setCells(next.split(""));
    onValueChange?.(next);
  });

  /** @param event - Destructive key, edit or paste handled before the cell machine. */
  function guard(event: SyntheticEvent) {
    if (!disabled && !readOnly) return;
    if ("key" in event && !["Backspace", "Delete", "Enter"].includes(String(event.key))) return;
    event.preventDefault();
    event.stopPropagation();
  }
  return <PinInput.Root {...rest} key={count + ":" + (form ?? "")} id={machineId}
    ids={{ root: machineId + "-root", hiddenInput: machineId + "-value",
      input: index => index === "0" ? id ?? field?.ids.control ?? machineId + "-0" : machineId + "-" + index }}
    name={name} form={form} count={count} value={characters.slice(0, count)} type={type} placeholder={placeholder}
    disabled={disabled} readOnly={readOnly} required={required} invalid={invalid} otp={otp} mask={mask} sanitizeValue={sanitizeValue}
    selectOnFocus autoSubmit={false} blurOnComplete={false}
    translations={{ inputLabel: (index, length) => messages.cell(title, index, length) }}
    role="group" aria-label={title} className={cx("qk-pin-input", "qk-pin-input--" + size, className)}
    onKeyDownCapture={guard} onBeforeInputCapture={guard} onPasteCapture={guard}
    onValueChange={details => {
      if (disabled || readOnly) return;
      setCells([...details.value]);
      onValueChange?.(details.valueAsString);
    }} onValueComplete={details => onValueComplete?.(details.valueAsString)} onValueInvalid={onValueInvalid}>
    <PinInput.Control className="qk-pin-input__control">
      {Array.from({ length: count }, (_, index) => <PinInput.Input key={index} index={index}
        aria-describedby={description ?? input?.["aria-describedby"]} aria-errormessage={error ?? input?.["aria-errormessage"]}
        inputMode={type === "numeric" ? "numeric" : "text"} aria-required={required || undefined} className="qk-pin-input__input" />)}
    </PinInput.Control>
    <PinInput.HiddenInput ref={hidden} pattern={pattern[type] + "{" + count + "}"} onInvalid={event => {
      event.preventDefault();
      onInvalid?.(event);
      hidden.current?.parentElement?.querySelector<HTMLInputElement>('[data-part="input"]')?.focus();
    }} />
  </PinInput.Root>;
}
