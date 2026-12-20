import { DatePicker } from "@ark-ui/react/date-picker";
import {
  announceCalendarDay, findUnavailableRangeDate, parseCalendarDate, parseCalendarSelection, serializeCalendarSelection
} from "@quirekit/ui/shared";
import { useEffect, useMemo, useState, type CSSProperties, type KeyboardEvent, type MouseEvent } from "react";
import { useQuireKitLocale, useQuireKitMessages } from "../../providers/context";
import { cx } from "../../shared/classes";
import { useControllable } from "../../shared/state";
import type { QuireCalendarProps } from "../types";
import { Days, Periods } from "./views";

/** @param props - Selection mode, date limits and grid density. @returns A locale-aware inline calendar. */
export function QuireCalendar({ value, defaultValue = null, onValueChange, selectionMode = "single", density = "comfortable",
  label, className, numberOfMonths = 1, fixedWeeks = true, readOnly = false, disabled = false, defaultFocusedValue,
  min, max, allowNonContiguousRange, isDateUnavailable, footer, ...rest }: QuireCalendarProps) {
  const locale = useQuireKitLocale();
  const text = useQuireKitMessages("calendar");
  const picker = useQuireKitMessages("picker");
  const [selected, change] = useControllable(value, defaultValue, onValueChange);
  const [blocked, setBlocked] = useState<string>();
  const locked = disabled || readOnly;
  const contiguous = selectionMode === "range" && !allowNonContiguousRange;
  const dates = useMemo(() => parseCalendarSelection(selected, selectionMode), [selected, selectionMode]);
  const unavailable = useMemo(() => contiguous ? findUnavailableRangeDate(dates, isDateUnavailable) : undefined,
    [dates, contiguous, isDateUnavailable]);
  useEffect(() => { setBlocked(undefined); }, [selected, contiguous, isDateUnavailable]);
  const errorDate = blocked ?? unavailable;

  /** @param event - Reject inaccessible intervals before Ark advances its internal range-selection phase. */
  function guard(event: MouseEvent | KeyboardEvent) {
    if (locked || !contiguous || dates.length !== 1 || !isDateUnavailable) return;
    if ("key" in event && event.key !== "Enter" && event.key !== " ") return;
    const cell = (event.target as Element).closest('[data-part="table-cell-trigger"][data-view="day"]');
    const date = cell?.getAttribute("data-value");
    if (!date || cell?.getAttribute("aria-disabled") === "true") return;
    const pair = [dates[0]!, parseCalendarDate(date)!].sort((a, b) => a.compare(b));
    const conflict = findUnavailableRangeDate(pair, isDateUnavailable);
    if (!conflict) return;
    event.preventDefault();
    event.stopPropagation();
    setBlocked(conflict);
  }
  return <DatePicker.Root {...rest} locale={locale} role="group" aria-label={label} inline value={dates}
    selectionMode={selectionMode} invalid={!!errorDate} fixedWeeks={fixedWeeks} numOfMonths={numberOfMonths}
    disabled={disabled} readOnly={readOnly} min={parseCalendarDate(min)} max={parseCalendarDate(max)}
    defaultFocusedValue={parseCalendarDate(defaultFocusedValue)}
    isDateUnavailable={date => isDateUnavailable?.(date.toString()) ?? false}
    translations={{ dayCell: state => announceCalendarDay(state, text), prevTrigger: text.previous,
      nextTrigger: text.next, viewTrigger: text.switchView }}
    style={{ "--qk-calendar-month-count": numberOfMonths } as CSSProperties}
    className={cx("qk-calendar", "qk-calendar--" + density, className)}
    onClickCapture={guard} onKeyDownCapture={guard} onValueChange={details => {
      if (locked) return;
      const conflict = contiguous ? findUnavailableRangeDate(details.value, isDateUnavailable) : undefined;
      setBlocked(conflict);
      if (!conflict) change(serializeCalendarSelection(details.value, selectionMode));
    }}>
    <DatePicker.Label className="sr-only">{label}</DatePicker.Label>
    <Days months={numberOfMonths} locked={locked} />
    <Periods view="month" locked={locked} />
    <Periods view="year" locked={locked} />
    {errorDate && <p className="qk-calendar__error" role="status">{picker.rangeIncludesUnavailable(errorDate)}</p>}
    {footer != null && <div className="qk-calendar__footer">{footer}</div>}
  </DatePicker.Root>;
}
