import {
  completesEndpoint, copyDateTimeRange, copyTimeRange, dateTimeRangeEndpointRules, dateTimeRangeError, dateTimeRangeSummary, rangeEndsNextDay,
  timeRangeEndpointRules, timeRangeError, type DateTimeDraft, type QuireKitPickerRange, type TimeRangeEndpoint
} from "@quirekit/ui/shared";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { QuireSegmented } from "../../fields/choice/radio";
import { QuireTabs } from "../../navigation/disclosure/tabs";
import { useQuireKitMessages } from "../../providers/context";
import { Actions } from "./actions";
import { ClockEditor } from "./editor";
import { clockModel, useCandidates } from "./model";
import type { ClockRangeProps } from "./types";

/** @param props - Both endpoint models, constraints and active side. @returns A panel that commits one complete pair. */
export function ClockRangePanel(props: ClockRangeProps) {
  const { settings, value, labels, active, activate, bottom, commit, close, preview } = props;
  const civil = props.kind === "date-time" ? props.settings : undefined;
  const clock = props.kind === "time" ? props.settings : undefined;
  const { hourCycle: cycle = 24, granularity: precision = civil ? "second" : "minute" } = settings;
  const model = clockModel(!!civil, cycle, precision);
  const [drafts, setDrafts] = useState(() => ({ start: model.read(value.start), end: model.read(value.end) }));
  const root = useRef<HTMLDivElement>(null);
  const advancing = useRef(false);
  const text = useQuireKitMessages("picker");
  const dates = useQuireKitMessages("dateTimeRangePicker");
  const times = useQuireKitMessages("timeRangePicker");
  /** @param next - Supplied pair. @returns Canonical values for the active precision. */
  const copy = (next: QuireKitPickerRange) => civil ? copyDateTimeRange(next, precision) : copyTimeRange(next);
  const selection = { start: model.write(drafts.start), end: model.write(drafts.end) };
  const complete = selection.start !== null && selection.end !== null;
  /** @returns Error text for the selected endpoints under live constraints. */
  const validate = () => civil ? dateTimeRangeError(selection, civil, text) : timeRangeError(selection, clock!, text);
  const error = validate();
  const single = bottom || (civil && civil.rangeLayout !== "dual");
  const panelText = civil ? dates : times;
  const items = [{ value: "start", label: panelText.start }, { value: "end", label: panelText.end }];
  const rules = useMemo(() => ({
    start: civil && dateTimeRangeEndpointRules(civil, "start"),
    end: civil && dateTimeRangeEndpointRules(civil, "end"),
    startTime: clock ? timeRangeEndpointRules(clock, "start") : {},
    endTime: clock ? timeRangeEndpointRules(clock, "end") : {}
  }), [civil, clock]);
  const candidates = {
    start: useCandidates(rules.start, rules.startTime, drafts.start.date),
    end: useCandidates(rules.end, rules.endTime, drafts.end.date)
  };
  const available = !!candidates[active].allowed.length;
  const overnight = rangeEndsNextDay(selection, clock?.allowOvernight ?? false);
  const message = error || (!available ? panelText.noTimes : civil ? dateTimeRangeSummary(selection, dates) :
    !complete ? times.incomplete : overnight ? times.overnight : selection.start + " → " + selection.end);

  // Keep incomplete date and clock units local. Only a changed endpoint updates the field.
  const { start, end } = selection;
  useLayoutEffect(() => {
    if (props.kind === "date-time") {
      preview(start === value.start && end === value.end ? undefined : { start, end });
    }
  }, [props.kind, start, end, value.start, value.end, preview]);

  useLayoutEffect(() => {
    if (advancing.current) root.current?.querySelector<HTMLElement>('[data-part="table-cell-trigger"][tabindex="0"]')?.focus({ preventScroll: true });
    advancing.current = false;
  }, [active]);

  /** @param next - Host-provided working pair, subject to the same final validation as column edits. */
  function setRange(next: QuireKitPickerRange) {
    const normalized = copy(next);
    setDrafts({ start: model.read(normalized.start), end: model.read(normalized.end) });
  }

  /** @param key - Stable endpoint identity. @param draft - Partial working value, without inferred units. */
  function update(key: TimeRangeEndpoint, draft: DateTimeDraft) {
    setDrafts({ ...drafts, [key]: draft });
    if (single && key === "start" && rules.start && completesEndpoint(drafts.start, draft, rules.start, cycle)) {
      advancing.current = true;
      activate("end");
    }
  }

  /** @param key - Active side. @returns Its own field and constraints, independent of ordering errors. */
  function editor(key: TimeRangeEndpoint) {
    const calendar = rules[key];
    return <ClockEditor key={key} {...candidates[key]} draft={drafts[key]} update={next => update(key, next)}
      {...(calendar && { calendar, density: civil?.calendarDensity ?? "comfortable" })}
      {...(civil?.startOfWeek !== undefined && { startOfWeek: civil.startOfWeek })}
      {...(civil?.placeholderValue && { placeholderValue: civil.placeholderValue })}
      label={labels[key]} bottom={bottom} cycle={cycle} />;
  }
  /** @param key - Requested endpoint from the bottom-sheet switch. */
  const choose = (key: string | null) => activate(key === "end" ? "end" : "start");
  return <div className="qk-time-picker__body" ref={root}>
    {single && civil ? <div className="qk-date-time-range-picker__editor">
      {bottom && <QuireSegmented label={dates.endpointSwitch(settings.label)} items={items} equal value={active} onValueChange={choose} />}
      {editor(active)}
    </div> : bottom ? <QuireTabs label={settings.label} className="qk-time-range-picker__tabs" value={active}
      onValueChange={choose} items={items} lazyMount unmountOnExit
      renderContent={(_, selected) => selected && editor(active)} /> :
      <div className="qk-picker__range-editors">
        {(["start", "end"] as const).map(side => <section key={side} onFocus={() => activate(side)} onPointerDown={() => activate(side)}>
          {!civil && <h3 className="qk-picker__endpoint-title">{labels[side]}</h3>}{editor(side)}
        </section>)}
      </div>}
    <Actions message={message} invalid={!!error} disabled={!complete || !!error}
      footer={typeof settings.footer === "function" ? settings.footer({ setRange }) : settings.footer}
      now={() => setDrafts({ ...drafts, [active]: model.now() })} cancel={close}
      confirm={() => { if (complete && !validate()) { commit(copy(selection)); close(); } }} />
  </div>;
}
