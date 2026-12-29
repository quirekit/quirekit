import { defaultControlSize, focusFieldSurface } from "@quirekit/ui/shared";
import {
  copyDateRange, copyDateTimeRange, copyTimeRange, dateRangeError, dateTimeRangeError, rangeEndsNextDay,
  timeRangeError, type QuireKitPickerRange, type TimeRangeEndpoint
} from "@quirekit/ui/shared";
import { Fragment, useId, useLayoutEffect, useReducer, useRef, useState } from "react";
import { FieldAction } from "../../fields/shared/action";
import { useControl, useNativeReset } from "../../fields/shared/control";
import { useQuireKitMessages } from "../../providers/context";
import { cx } from "../../shared/classes";
import { useControllable } from "../../shared/state";
import { DateRangePanel } from "../calendar/range";
import { Segments } from "../input/segments";
import { ControlAnchor } from "../surface/anchor";
import { PickerSurface } from "../surface/shell";
import { ClockRangePanel } from "../time/range";
import type { RangeMode } from "./types";

/** @param props - Date, time or date-time range. @returns A pair of independent segment editors and one commit boundary. */
export function RangePicker(props: RangeMode) {
  const { field } = useControl();
  const { kind, settings } = props;
  const { value, defaultValue = { start: null, end: null }, onValueChange, className, label, size = defaultControlSize,
    width = kind === "date-time" ? "640px" : "360px", hideLabel, clearable = true, name, form, leading, placeholderValue,
    disabled = field?.disabled ?? false, readOnly = field?.readOnly ?? false, required = field?.required ?? false,
    invalid = field?.invalid ?? false, description, errorText } = settings;
  const precision = props.kind === "date" ? "minute" : props.settings.granularity ?? (kind === "date-time" ? "second" : "minute");
  const cycle = props.kind === "date" ? 24 : props.settings.hourCycle ?? 24;
  const text = useQuireKitMessages(kind === "date" ? "dateRangePicker" : kind === "time" ? "timeRangePicker" : "dateTimeRangePicker");
  const time = useQuireKitMessages("timeRangePicker");
  const picker = useQuireKitMessages("picker");
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const [model, change] = useControllable(value, defaultValue, onValueChange);
  const [version, remount] = useReducer((count: number) => count + 1, 0);
  const [preview, setPreview] = useState<QuireKitPickerRange>();
  const [focused, activate] = useState<TimeRangeEndpoint>();
  const restoreFocus = useRef(false);
  /** @param next - Proposed endpoints. @returns A parser-validated copy retaining both endpoint identities. */
  const copy = (next: QuireKitPickerRange) => kind === "date" ? copyDateRange(next)
    : kind === "time" ? copyTimeRange(next) : copyDateTimeRange(next, precision);
  const current = copy(model);
  const editable = settings.editable ?? false;
  const [pending, setPending] = useState(false);
  const [session, restart] = useReducer((count: number) => count + 1, 0);
  // A calendar edits the end once its start is known; clocks keep the chosen side until it changes.
  const active = kind === "date" ? pending ? "end" : "start" : focused ?? (current.start && !current.end ? "end" : "start");
  const error = props.kind === "date" ? dateRangeError(current, props.settings, picker) :
    props.kind === "time" ? timeRangeError(current, props.settings, picker) : dateTimeRangeError(current, props.settings, picker);
  const overnight = props.kind === "time" && rangeEndsNextDay(current, props.settings.allowOvernight ?? false);
  const rejected = invalid || !!error;
  const message = rejected ? errorText || error || description : [description, overnight && time.overnight].filter(Boolean).join(" ");
  const labels = { start: settings.startLabel ?? text.startField(label), end: settings.endLabel ?? text.endField(label) };
  const base = kind === "time" ? "qk-time-input" : "qk-date-input";
  const range = "qk-" + kind + "-range-picker";

  /** @param next - Both endpoints, including empty ones. Reset clears any private partial segments. */
  function commit(next: QuireKitPickerRange) {
    change(copy(next));
    remount();
  }
  useNativeReset(root, form, () => { commit(defaultValue); activate(undefined); });
  useLayoutEffect(() => {
    if (restoreFocus.current) root.current?.querySelector<HTMLElement>('[role="spinbutton"], [data-picker-value]')?.focus();
    restoreFocus.current = false;
  }, [version]);

  return <div ref={root} className={cx(base, "qk-layout-wide", className)} role="group" aria-label={label} style={{ maxWidth: width }}>
    <p className={hideLabel ? "sr-only" : base + "__label " + range + "__label"}>
      {label}{required && <span aria-hidden="true"> *</span>}
    </p>
    <PickerSurface kind={kind} range settings={{ ...settings, disabled, readOnly }} endpoint={active}
      onEndpoint={side => { activate(side); setPreview(undefined); restart(); }}
      onClosed={() => {
        setPreview(undefined);
        if (kind === "date" || (kind === "date-time" && !current.start && !current.end)) activate(undefined);
      }}
      field={({ trigger, close, open }) => {
        const actions = <span className={range + "__actions"}>
          {clearable && !disabled && !readOnly && <FieldAction label={text.clear}
            onPointerDown={event => event.preventDefault()} onClick={() => {
              restoreFocus.current = true;
              commit({ start: null, end: null });
              close();
            }} />}
          {trigger}
        </span>;
        return <ControlAnchor>
          <div onMouseDown={event => focusFieldSurface(event, "[role=spinbutton]")} className={cx(base + "__control", range + "__control", range + "__control--" + size)}
            data-invalid={rejected ? "" : undefined} data-disabled={disabled ? "" : undefined}>
            {leading != null && <span className={base + "__adornment"} aria-hidden="true">{leading}</span>}
            {(["start", "end"] as const).map(key => {
              const fields = <>
                {key === "end" && <span className={range + "__separator"} aria-hidden="true">→</span>}
                <Segments key={key + version} kind={kind} endpoint={key} label={labels[key]} disabled={disabled}
                  value={open && preview ? preview[key] : current[key]}
                  formValue={open && preview ? current[key] ?? "" : undefined}
                  readOnly={readOnly} required={required} invalid={rejected} describedBy={message ? id : undefined}
                  granularity={precision} hourCycle={cycle} dateFormat={props.kind === "date" ? props.settings.dateFormat ?? "iso" : "iso"}
                  {...(form && { form })} {...(name && { name: name + "[" + key + "]" })} {...(placeholderValue && { placeholderValue })}
                  activate={() => { if (editable) activate(key); }} active={open && active === key && !(kind === "date" && editable)}
                  onValueChange={next => change(copy({ ...current, [key]: next }))} />
              </>;
              return kind === "date-time" ? <span key={key} className={range + "__endpoint-row"}>
                {fields}{key === "end" && actions}
              </span> : <Fragment key={key}>{fields}</Fragment>;
            })}
            {kind !== "date-time" && actions}
          </div>
        </ControlAnchor>;
      }}
      panel={({ bottom, close }) => {
        const panel = { bottom, close, commit, value: current };
        const identity = JSON.stringify([current.start, current.end, precision, cycle]);
        return props.kind === "date" ? <DateRangePanel key={identity + session} {...panel} settings={props.settings} requested={focused}
          editable={editable} preview={setPreview} onPending={setPending} /> :
          <ClockRangePanel key={identity} {...props} {...panel} preview={setPreview} active={active} activate={activate} labels={labels} />;
      }} />
    {message && <p id={id} className={cx(base + "__message", rejected && base + "__message--invalid")}>{message}</p>}
  </div>;
}
