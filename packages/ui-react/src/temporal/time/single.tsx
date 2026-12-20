import { dateTimeError, draftTime, normalizeCivilDateTime, timeError } from "@quirekit/ui/shared";
import { useState } from "react";
import { useQuireKitMessages } from "../../providers/context";
import { Actions } from "./actions";
import { ClockEditor } from "./editor";
import { clockModel, useCandidates } from "./model";
import type { ClockPanelProps } from "./types";

/** @param props - Initial value and current restrictions. @returns A cancellable time or civil date-time draft. */
export function ClockPanel(props: ClockPanelProps) {
  const { settings, value, bottom, close, commit } = props;
  const calendar = props.kind === "date-time" ? props.settings : undefined;
  const { hourCycle: cycle = 24, granularity: precision = calendar ? "second" : "minute" } = settings;
  const model = clockModel(!!calendar, cycle, precision);
  const [draft, update] = useState(() => model.read(value));
  const candidates = useCandidates(calendar, settings, draft.date);
  const time = useQuireKitMessages("timePicker");
  const civil = useQuireKitMessages("dateTimePicker");
  const text = useQuireKitMessages("picker");
  const complete = model.write(draft);
  /** @returns Error text for the current draft under live constraints. */
  const validate = () => calendar ? dateTimeError(complete, calendar, text) : timeError(complete, settings, text);
  const error = validate();
  const incomplete = calendar ? civil.draft(draft.date, draftTime(draft.time, cycle, precision)) : time.incomplete;
  const message = error || (!candidates.allowed.length ? calendar ? civil.noTimes : time.noTimes : complete ?? incomplete);
  const footer = props.kind === "time" ? typeof props.settings.footer === "function"
    ? props.settings.footer({ setTime: next => update(model.read(next)) }) : props.settings.footer
    : typeof props.settings.footer === "function" ? props.settings.footer({
      setDateTime: next => update(model.read(normalizeCivilDateTime(next, precision)))
    }) : props.settings.footer;
  return <div className="qk-time-picker__body">
    <ClockEditor {...candidates} label={settings.label} bottom={bottom} draft={draft} update={update} cycle={cycle}
      {...(calendar && { calendar, density: calendar.calendarDensity ?? "comfortable" })}
      {...(calendar?.startOfWeek !== undefined && { startOfWeek: calendar.startOfWeek })}
      {...(calendar?.placeholderValue && { placeholderValue: calendar.placeholderValue })} />
    <Actions message={message} invalid={!!error} disabled={!complete || !!error || !candidates.allowed.length} footer={footer}
      now={() => update(model.now())} cancel={close} confirm={() => { if (complete && !validate()) { commit(complete); close(); } }} />
  </div>;
}
