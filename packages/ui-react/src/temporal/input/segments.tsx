import { DateInput } from "@ark-ui/react/date-input";
import { defaultControlSize, focusFieldSurface, segmentLabel } from "@quirekit/ui/shared";
import { FieldAction } from "../../fields/shared/action";
import { useQuireKitMessages } from "../../providers/context";
import { cx } from "../../shared/classes";
import { useContext } from "react";
import { ControlAnchor, PressField } from "../surface/anchor";
import type { SegmentedProps } from "./types";
import { useSegments } from "./value";

/** @param props - One independently editable field or range endpoint. @returns Named spinbuttons and one serialized input. */
export function Segments(props: SegmentedProps) {
  const { kind, label, endpoint, size = defaultControlSize, hideLabel, required, leading, trailing, disabled, readOnly, clearable, describedBy } = props;
  const { api, wire } = useSegments(props);
  const picker = useQuireKitMessages("picker");
  const text = useQuireKitMessages(kind === "date" ? "dateInput" : kind === "time" ? "timeInput" : "dateTimePicker");
  const base = kind === "time" ? "qk-time-input" : "qk-date-input";
  const range = "qk-" + kind + "-range-picker";
  const canClear = clearable && !disabled && !readOnly;
  const field = useContext(PressField);
  const expanded = !!field?.open && (!endpoint || field.endpoint === endpoint);
  /** @param segment - Rendered field or literal. @returns Width, separator and direction classes shared by both presentations. */
  const classes = (segment: { type: string; text: string }) => cx(base + "__segment", segment.type === "literal" && base + "__literal",
    kind === "date-time" && segment.type === "literal" && segment.text === " " && "qk-date-time-picker__space",
    kind === "date-time" && segment.type === "year" && "qk-date-time-picker__year",
    segment.type === "dayPeriod" && "qk-time-input__period", /^[\u2066-\u2069]+$/.test(segment.text) && "qk-time-input__direction-marker");
  const value = field ? <button type="button" role="combobox" className={base + "__segments qk-picker__value"} data-picker-value=""
    data-endpoint={endpoint} disabled={disabled} aria-label={label} aria-haspopup="dialog" aria-expanded={expanded}
    aria-controls={expanded ? field.panelId : undefined} aria-describedby={describedBy} aria-required={required || undefined}
    aria-readonly={readOnly || undefined} aria-invalid={props.invalid || undefined}>
    {api.getSegments().map((segment, index) => <span key={index} className={classes(segment)} data-type={segment.type}
      data-placeholder-shown={segment.isPlaceholder ? "" : undefined} data-disabled={disabled ? "" : undefined}>{segment.text}</span>)}
  </button> : <DateInput.SegmentGroup className={base + "__segments"}>
    {api.getSegments().map((segment, index) => <DateInput.Segment key={index} segment={segment} className={classes(segment)}
      aria-label={segmentLabel(label, segment.type, picker)} aria-describedby={describedBy} />)}
  </DateInput.SegmentGroup>;
  const control = <DateInput.Control onMouseDown={event => focusFieldSurface(event, "[role=spinbutton]")} className={endpoint ? range + "__endpoint-control" : base + "__control " + base + "__control--" + size}>
    {leading != null && <span className={base + "__adornment"} aria-hidden="true">{leading}</span>}
    {value}
    {!endpoint && (canClear || trailing != null) && <span className={base + "__actions"}>
      {canClear && <FieldAction label={text.clear} onPointerDown={event => event.preventDefault()}
        onClick={() => { api.clearValue(); api.focus(); }} />}
      {trailing}
    </span>}
  </DateInput.Control>;
  return <DateInput.RootProvider value={api} onFocus={props.activate} onPointerDown={props.activate}
    data-active-endpoint={props.active ? "" : undefined}
    className={cx(endpoint && range + "__endpoint", endpoint && range + "__active-endpoint")}>
    <DateInput.Label className={endpoint || hideLabel ? "sr-only" : base + "__label"}>
      {label}{required && !endpoint && <span aria-hidden="true"> *</span>}
    </DateInput.Label>
    {endpoint ? control : <ControlAnchor>{control}</ControlAnchor>}
    <DateInput.HiddenInput value={props.formValue ?? wire} />
  </DateInput.RootProvider>;
}
