import { parseCalendarDate, parseClockTime } from "@quirekit/ui/shared";
import { useId, useReducer, useRef } from "react";
import { useControl, useNativeReset } from "../../fields/shared/control";
import { useQuireKitMessages } from "../../providers/context";
import { cx } from "../../shared/classes";
import { useControllable } from "../../shared/state";
import type { QuireDateInputProps, QuireTimeInputProps } from "../types";
import { Segments } from "./segments";
import type { InputProps } from "./types";

/** @param props - Field, validation and form model. @returns A single segmented field and associated feedback. */
export function TemporalInput(props: InputProps) {
  const { field } = useControl();
  const { kind, value, defaultValue = null, onValueChange, className, min, max, errorText, description, width,
    disabled = field?.disabled ?? false, readOnly = field?.readOnly ?? false, invalid = field?.invalid ?? false,
    required = field?.required ?? false, ...rest } = props;
  const text = useQuireKitMessages("picker");
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const [current, change] = useControllable(value, defaultValue, onValueChange);
  const [version, remount] = useReducer((count: number) => count + 1, 0);
  useNativeReset(root, props.form, () => { change(defaultValue); remount(); });
  const parse = kind === "time" ? parseClockTime : parseCalendarDate;
  const date = kind === "date-time" ? undefined : parse(current);
  const outside = date && ((min && date.compare(parse(min)!) < 0) || (max && date.compare(parse(max)!) > 0));
  const rejected = invalid || !!outside;
  const bounds = outside && (kind === "time" ? text.timeBetween(min ?? "00:00", max ?? "23:59:59") : text.dateBetween(min, max));
  const message = rejected ? errorText || bounds || description : description;
  const base = kind === "time" ? "qk-time-input" : "qk-date-input";
  return <div ref={root} className={cx(base, className)} style={{ width: width ?? (kind === "time" ? "160px" : "200px") }}>
    <Segments key={version} {...rest} kind={kind} value={current} onValueChange={change}
      disabled={disabled} readOnly={readOnly} required={required} invalid={rejected} describedBy={message ? id : undefined} />
    {message && <p id={id} className={cx(base + "__message", rejected && base + "__message--invalid")}>{message}</p>}
  </div>;
}

/** @param props - ISO date and segment preferences. @returns A timezone-independent date input. */
export function QuireDateInput(props: QuireDateInputProps) {
  return <TemporalInput {...props} kind="date" />;
}

/** @param props - Clock value and precision. @returns A time-only input. */
export function QuireTimeInput(props: QuireTimeInputProps) {
  return <TemporalInput {...props} kind="time" />;
}
