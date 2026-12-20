import {
  availableTimes, currentCivilDateTime, dateTimeDraft, dateTimeTimeRules, draftDateTime, draftTime, timeDraft,
  type DateTimeDraft, type DateTimeRules, type TimeRules
} from "@quirekit/ui/shared";
import { useMemo } from "react";

/** @param civil - Include calendar fields. @param cycle - Visible hour cycle. @param precision - Smallest editable unit.
 * @returns Conversions that retain absent units in both single and range panels.
 */
export function clockModel(civil: boolean, cycle: 12 | 24, precision: "minute" | "second") {
  /** @param value - Public value or empty draft. @returns Editable date and time units. */
  function read(value: string | null): DateTimeDraft {
    return civil ? dateTimeDraft(value, cycle) : { date: null, time: timeDraft(value, cycle) };
  }
  return {
    read,
    write: (draft: DateTimeDraft) => civil ? draftDateTime(draft, cycle, precision) : draftTime(draft.time, cycle, precision),
    now: () => read(civil ? currentCivilDateTime(precision) : currentCivilDateTime(precision).slice(11))
  };
}

/**
 * Bound candidate enumeration to policy and selected day changes. Editing minutes must not enumerate a whole day again.
 * @param calendar - Date constraints, when applicable.
 * @param clock - Independent time constraints.
 * @param date - Selected day.
 * @returns Precomputed candidates and corresponding rules.
 */
export function useCandidates(calendar: DateTimeRules | undefined, clock: TimeRules, date: string | null) {
  const rules = useMemo(() => calendar ? dateTimeTimeRules(date, calendar) : clock, [calendar, clock, date]);
  const allowed = useMemo(() => availableTimes(rules), [rules]);
  return { rules, allowed };
}
