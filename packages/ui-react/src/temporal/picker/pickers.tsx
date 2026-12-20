import { RangePicker } from "./range";
import { SinglePicker } from "./single";
import type {
  QuireDatePickerProps, QuireDateRangePickerProps, QuireDateTimePickerProps, QuireDateTimeRangePickerProps,
  QuireTimePickerProps, QuireTimeRangePickerProps
} from "../types";

/** @param props - Explicit date, time and range flags. @returns The matching scalar or range picker. */
export function QuireDatePicker(props: QuireDatePickerProps<false> | (QuireDatePickerProps<true> & { range: true })) {
  if (props.range) return props.showTime
    ? <QuireDateTimeRangePicker {...props} granularity={props.granularity ?? "minute"} />
    : <QuireDateRangePicker {...props} />;
  const { isDateTimeUnavailable, footer, ...settings } = props;
  if (props.showTime) return <QuireDateTimePicker {...settings} granularity={props.granularity ?? "minute"} footer={footer}
    {...(isDateTimeUnavailable && { isDateTimeUnavailable: (value: string) => isDateTimeUnavailable(value, "start") })} />;
  return <SinglePicker kind="date" settings={{ ...settings, footer: typeof footer === "function" ? () => footer({}) : footer }} />;
}

/** @param props - Date range with independently editable endpoints. @returns A calendar committing the second valid choice. */
export function QuireDateRangePicker(props: QuireDateRangePickerProps) {
  return <RangePicker kind="date" settings={props} />;
}

/** @param props - Explicit scalar or range clock model. @returns A time picker without calendar conversion. */
export function QuireTimePicker(props: QuireTimePickerProps<false> | (QuireTimePickerProps<true> & { range: true })) {
  if (props.range) return <QuireTimeRangePicker {...props} />;
  const { isTimeUnavailable, ...settings } = props;
  return <SinglePicker kind="time" settings={{ ...settings,
    ...(isTimeUnavailable && { isTimeUnavailable: (value: string) => isTimeUnavailable(value, "start") }) }} />;
}

/** @param props - Start and end times. @returns A confirmed pure-time pair with explicit overnight policy. */
export function QuireTimeRangePicker(props: QuireTimeRangePickerProps) {
  return <RangePicker kind="time" settings={props} />;
}

/** @param props - Calendar plus time. @returns A cancelable civil date-time picker. */
export function QuireDateTimePicker(props: QuireDateTimePickerProps) {
  return <SinglePicker kind="date-time" settings={props} />;
}

/** @param props - One civil date-time per endpoint. @returns A single- or dual-editor panel committing both endpoints together. */
export function QuireDateTimeRangePicker(props: QuireDateTimeRangePickerProps) {
  return <RangePicker kind="date-time" settings={props} />;
}
