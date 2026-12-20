import { dayPeriodLabels, timeOptions, type TimeColumn } from "@quirekit/ui/shared";
import { useLayoutEffect, useMemo, useRef, type CSSProperties } from "react";
import { QuireListbox } from "../../navigation/listbox/listbox";
import { useQuireKitLocale, useQuireKitMessages } from "../../providers/context";
import { cx } from "../../shared/classes";
import type { ClockProps } from "./types";

/** @param props - Partial clock draft and legal times. @returns Listboxes with individually selectable time units. */
export function Columns({ label, cycle, rules, draft, update, allowed, calendar, bottom }: ClockProps) {
  const root = useRef<HTMLDivElement>(null);
  const locale = useQuireKitLocale();
  const text = useQuireKitMessages("picker");
  const periods = useMemo(() => dayPeriodLabels(locale), [locale]);
  const columns: TimeColumn[] = cycle === 12 ? ["period", "hour", "minute"] : ["hour", "minute"];
  if (rules.granularity === "second") columns.push("second");
  useLayoutEffect(() => {
    // Scroll the actual listboxes only. A shortcut must not move the document or its popup anchor.
    root.current?.querySelectorAll<HTMLElement>('[role="listbox"]').forEach(list => {
      const selected = list.querySelector<HTMLElement>('[aria-selected="true"]');
      const rowHeight = selected?.getBoundingClientRect().height;
      if (!selected || !rowHeight) return;
      const preceding = Math.max(0, Math.floor((list.clientHeight / rowHeight - 1) / 2));
      list.scrollTop += selected.getBoundingClientRect().top - list.getBoundingClientRect().top - preceding * rowHeight;
    });
  }, [draft.time]);
  return <div ref={root} className={cx("qk-time-picker__columns", !!calendar && (bottom ? "min-h-0 mx-auto" : "qk-time-picker__columns--calendar"))}
    style={{ "--qk-time-picker-columns": columns.length } as CSSProperties}>
    {columns.map(key => {
      const title = text.columns[key];
      const value = draft.time[key];
      const items = timeOptions(key, draft.time, cycle, allowed, periods, rules);
      return <div key={key} className="qk-time-picker__column">
        <p className="qk-time-picker__heading" aria-hidden="true">{title}</p>
        <QuireListbox hideLabel label={text.part(label, title)} items={items} value={value === null ? [] : [String(value)]}
          typeahead selectOnHighlight={false} itemClass="qk-time-picker__option" contentClass="qk-time-picker__list"
          renderItem={({ item }) => <span className="qk-time-picker__unit">{item.label}</span>}
          onValueChange={values => {
            if (values[0] !== undefined) update({ ...draft, time: { ...draft.time, [key]: Number(values[0]) } });
          }} />
      </div>;
    })}
  </div>;
}
