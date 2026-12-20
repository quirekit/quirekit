import { draftTime } from "@quirekit/ui/shared";
import { useLayoutEffect, useRef, useState } from "react";
import { QuireTabs } from "../../navigation/disclosure/tabs";
import { useQuireKitMessages } from "../../providers/context";
import { QuireCalendar } from "../calendar/calendar";
import { Columns } from "./columns";
import type { ClockProps } from "./types";

/** @param props - Date-time draft with projected clock limits. @returns Columns alone or paired with an inline calendar. */
export function ClockEditor(props: ClockProps) {
  const { draft, calendar, label, density = "comfortable", bottom, startOfWeek, placeholderValue } = props;
  const text = useQuireKitMessages("dateTimePicker");
  const [active, setActive] = useState("date");
  const root = useRef<HTMLDivElement>(null);
  const keyboard = useRef(false);
  useLayoutEffect(() => {
    if (active === "time" && keyboard.current) root.current?.querySelector<HTMLElement>('[role="listbox"]')?.focus({ preventScroll: true });
    keyboard.current = false;
  }, [active]);
  const time = <Columns {...props} />;
  if (!calendar) return time;
  const focused = draft.date ?? placeholderValue?.slice(0, 10);
  const date = <div className="qk-date-time-picker__calendar">
    <QuireCalendar label={text.calendar(label)} density={density} value={draft.date}
      {...(calendar.min && { min: calendar.min.slice(0, 10) })} {...(calendar.max && { max: calendar.max.slice(0, 10) })}
      {...(calendar.isDateUnavailable && { isDateUnavailable: calendar.isDateUnavailable })}
      {...(startOfWeek !== undefined && { startOfWeek })} {...(focused && { defaultFocusedValue: focused })}
      onValueChange={value => {
        if (typeof value !== "string") return;
        props.update({ ...draft, date: value });
        if (bottom && !draftTime(draft.time, props.cycle, props.rules.granularity ?? "second")) {
          keyboard.current = !!root.current?.querySelector(":focus-visible");
          setActive("time");
        }
      }} />
  </div>;
  if (!bottom) return <div className="qk-date-time-picker__desktop">{date}{time}</div>;
  return <div ref={root}>
    <QuireTabs value={active} onValueChange={setActive} className="qk-date-time-picker__tabs" label={text.editor(label)}
      items={[{ value: "date", label: text.dateTab }, { value: "time", label: text.timeTab }]} lazyMount unmountOnExit
      renderContent={(item, selected) => selected ? item.value === "date" ? date : time : null} />
  </div>;
}
