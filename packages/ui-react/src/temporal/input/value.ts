import { useDateInput } from "@ark-ui/react/date-input";
import { useLayoutEffect, useMemo, useReducer, useRef, useState } from "react";
import {
  CivilDateTimeFormatter, IsoDateFormatter, StableTimeFormatter, parseCalendarDate, parseCivilDateTime, parseClockTime,
  serializeCivilDateTime, serializeClockTime
} from "@quirekit/ui/shared";
import { useQuireKitLocale } from "../../providers/context";
import type { SegmentedProps } from "./types";

/** @param props - Segment value, precision and permissions. @returns Ark's independent editor and a serializable public value. */
export function useSegments(props: SegmentedProps): { api: ReturnType<typeof useDateInput>; wire: string } {
  const { value, kind, dateFormat = "iso", hourCycle = 24, granularity = "minute", placeholderValue, form, name,
    required, invalid, readOnly, disabled, onValueChange } = props;
  const locale = useQuireKitLocale();
  const parse = kind === "date" ? parseCalendarDate : kind === "time" ? parseClockTime : parseCivilDateTime;
  const date = useMemo(() => parse(value), [parse, value]);
  if (date && "hour" in date && granularity === "minute" && date.second !== 0) {
    throw new TypeError("Minute precision cannot hide non-zero seconds; use granularity=second.");
  }
  const placeholder = useMemo(() => parse(placeholderValue ?? (kind === "time" ? "00:00" :
    kind === "date-time" ? "2000-01-01 00:00:00" : undefined)), [parse, kind, placeholderValue]);
  const formatter = useMemo(() => {
    if (kind === "date") return dateFormat === "iso" ? new IsoDateFormatter() : undefined;
    if (kind === "date-time") return new CivilDateTimeFormatter(locale, granularity, hourCycle);
    return new StableTimeFormatter(locale, {
      hour: "2-digit", minute: "2-digit", ...(granularity === "second" && { second: "2-digit" }),
      hourCycle: hourCycle === 12 ? "h12" : "h23", timeZone: "UTC"
    });
  }, [locale, granularity, hourCycle, dateFormat, kind]);
  const [initial] = useState(() => date ? [date] : []);
  const api = useDateInput({
    locale, defaultValue: initial, formatter, form, name, required, disabled, readOnly, invalid,
    granularity: kind === "date" ? "day" : granularity,
    ...(placeholder && { placeholderValue: placeholder }), ...(kind !== "date" && { timeZone: "UTC", hourCycle })
  });

  // Null is also the public projection of a partial draft. Echoing it to Ark
  // would erase the surviving segments after deleting a single field.
  const approved = date?.toString() ?? "";
  const published = useRef(approved);
  const complete = api.getSegments().every(segment => segment.type === "literal" || !segment.isPlaceholder);
  const candidate = complete ? api.value[0] : undefined;
  const [, reconcile] = useReducer((version: number) => version + 1, 0);
  useLayoutEffect(() => {
    if (approved !== published.current) {
      published.current = approved;
      if (date) api.setValue([date]);
      else api.clearValue();
      return;
    }
    const next = candidate?.toString() ?? "";
    if (disabled || readOnly || next === published.current) return;
    published.current = next;
    onValueChange(serialize(candidate));
    // Reconcile even if a controlled owner rejects the request and never rerenders.
    reconcile();
  });

  /** @param next - Complete editor value. @returns Calendar, time or civil fields without a zone conversion. */
  function serialize(next: typeof date) {
    return kind === "time" ? serializeClockTime(next, granularity) : kind === "date-time" ?
      serializeCivilDateTime(next, granularity) : next?.toString() ?? null;
  }
  return { api, wire: serialize(date) ?? "" };
}
