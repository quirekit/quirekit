import { calendarRange, dateRangeError, type QuireKitPickerRange, type TimeRangeEndpoint } from "@quirekit/ui/shared";
import { useLayoutEffect, useState } from "react";
import { useQuireKitMessages } from "../../providers/context";
import type { QuireDateRangePickerProps } from "../types";
import { QuireCalendar } from "./calendar";

/** @param props - Range field and display surface. @returns A partial selection until the second date is accepted. */
export function DateRangePanel({ settings, value, bottom, commit, close, requested, editable, preview, onPending }: {
  settings: QuireDateRangePickerProps; value: QuireKitPickerRange; bottom: boolean;
  commit: (next: QuireKitPickerRange) => void; close: () => void;
  /** Side pressed in a field without typing. */ requested: TimeRangeEndpoint | undefined; /** Typed fields keep their own segments. */ editable: boolean;
  /** Shows a replaced start while its end is pending, without committing it. */ preview: (next: QuireKitPickerRange | undefined) => void;
  /** Reports whether the calendar is waiting for an end. */ onPending: (pending: boolean) => void;
}) {
  const [draft, setDraft] = useState(() => {
    const range = calendarRange(value);
    if (requested === "end") return value.start ? [value.start] : [];
    return requested === "start" && range.length < 2 ? [] : range;
  });
  const pending = draft.length === 1;
  const replaced = !editable && pending && draft[0] !== value.start ? draft[0] : undefined;
  useLayoutEffect(() => { onPending(pending); }, [pending, onPending]);
  useLayoutEffect(() => { preview(replaced === undefined ? undefined : { start: replaced, end: null }); }, [replaced, preview]);
  const [failure, setFailure] = useState("");
  const picker = useQuireKitMessages("picker");
  const text = useQuireKitMessages("dateRangePicker");
  const { label, calendarDensity = "comfortable", numberOfMonths = 2, allowNonContiguousRange = false, footer,
    min, max, timeZone, startOfWeek, isDateUnavailable, placeholderValue } = settings;
  const focused = (requested === "end" ? value.end : null) ?? value.start ?? value.end ?? placeholderValue;

  /** @param next - Calendar selection or host shortcut. */
  function selectRange(next: QuireKitPickerRange) {
    const error = dateRangeError(next, settings, picker) || (!next.start || !next.end ? text.incomplete : "");
    setFailure(error);
    if (error) return;
    commit(next);
    close();
  }

  return <QuireCalendar label={label} selectionMode="range" value={draft} density={calendarDensity}
    numberOfMonths={bottom ? 1 : numberOfMonths} allowNonContiguousRange={allowNonContiguousRange}
    {...(min && { min })} {...(max && { max })} {...(timeZone && { timeZone })} {...(startOfWeek !== undefined && { startOfWeek })}
    {...(isDateUnavailable && { isDateUnavailable })} {...(focused && { defaultFocusedValue: focused })}
    onValueChange={next => {
      if (!Array.isArray(next)) return;
      setDraft([...next]);
      setFailure("");
      if (next.length === 2) selectRange({ start: next[0]!, end: next[1]! });
    }} footer={(failure || draft.length < 2 || footer) && <>
      {(failure || draft.length < 2) && <p className="qk-date-range-picker__status" role="status">
        {failure || (draft.length === 1 ? text.chooseEnd : text.chooseBoth)}
      </p>}
      {typeof footer === "function" ? footer({ selectRange }) : footer}
    </>} />;
}
