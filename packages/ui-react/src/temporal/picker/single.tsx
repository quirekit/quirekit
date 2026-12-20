import { dateTimeError, timeError } from "@quirekit/ui/shared";
import { useControl } from "../../fields/shared/control";
import { useQuireKitMessages } from "../../providers/context";
import { useControllable } from "../../shared/state";
import { QuireCalendar } from "../calendar/calendar";
import { TemporalInput } from "../input/input";
import { PickerSurface } from "../surface/shell";
import { ClockPanel } from "../time/single";
import type { SingleDateProps, SingleTimeProps, QuireDateTimePickerProps } from "../types";

/** @param props - One date, time or wall-clock date-time. @returns The segmented editor plus the appropriate chooser. */
export function SinglePicker(props: { kind: "date"; settings: SingleDateProps } | { kind: "time"; settings: SingleTimeProps }
  | { kind: "date-time"; settings: QuireDateTimePickerProps }) {
  const { field } = useControl();
  const { kind, settings } = props;
  const { value, defaultValue = null, onValueChange, label, min, max, placeholderValue, invalid = field?.invalid ?? false,
    disabled = field?.disabled ?? false, readOnly = field?.readOnly ?? false, clearable = true, errorText,
    width = kind === "date" ? "240px" : kind === "time" ? "200px" : "360px" } = settings;
  const [current, change] = useControllable(value, defaultValue, onValueChange);
  const picker = useQuireKitMessages("picker");
  const error = props.kind === "date" ? current && props.settings.isDateUnavailable?.(current) ? picker.dateUnavailable : ""
    : props.kind === "time" ? timeError(current, props.settings, picker) : dateTimeError(current, props.settings, picker);
  const precision = props.kind === "date" ? "minute" : props.settings.granularity ?? (kind === "time" ? "minute" : "second");
  return <PickerSurface kind={kind} settings={{ ...settings, disabled, readOnly }}
    field={({ trigger }) => <TemporalInput {...settings} kind={kind} width={width} granularity={precision}
      disabled={disabled} readOnly={readOnly} invalid={invalid || !!error} errorText={errorText || error}
      trailing={trigger} value={current} clearable={clearable} onValueChange={change} />}
    panel={({ bottom, close }) => {
      if (props.kind !== "date") {
        const identity = JSON.stringify([current, precision, props.settings.hourCycle]);
        return <ClockPanel key={identity} {...props} value={current} bottom={bottom} close={close} commit={change} />;
      }
      const { startOfWeek, calendarDensity = "comfortable", timeZone, isDateUnavailable, footer } = props.settings;
      const focused = current ?? placeholderValue;
      return <QuireCalendar label={label} value={current} density={calendarDensity}
        {...(min && { min })} {...(max && { max })} {...(timeZone && { timeZone })} {...(startOfWeek !== undefined && { startOfWeek })}
        {...(isDateUnavailable && { isDateUnavailable })} {...(focused && { defaultFocusedValue: focused })}
        onValueChange={next => { if (typeof next === "string") { change(next); close(); } }}
        footer={typeof footer === "function" ? footer({}) : footer} />;
    }} />;
}
