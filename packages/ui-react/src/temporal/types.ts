import type { ReactNode } from "react";
import type {
  QuireKitCalendarProps, QuireKitCalendarValue, QuireKitDateInputProps, QuireKitTimeInputProps,
  QuireKitDatePickerProps, QuireKitPickerRange, QuireKitPickerValue, QuireKitTimePickerProps,
  QuireKitDateRangePickerProps, QuireKitDateTimePickerProps, QuireKitDateTimeRangePickerProps,
  QuireKitTimeRangePickerProps, QuireKitDateSinglePickerProps, QuireKitTimeSinglePickerProps
} from "@quirekit/ui/shared";

/** Model and React attributes shared by the input and picker adapters. */
type Model<Props, Value> = Omit<Props, "modelValue"> & {
  /** Controlled selection, including an explicit empty value. */
  value?: Value;
  /** Requested selection after editing, clearing or resetting. */
  onValueChange?: (value: Value) => void;
  /** Additional field class. */
  className?: string;
};

/** Inline calendar with optional supporting actions. */
export type QuireCalendarProps = Model<QuireKitCalendarProps, QuireKitCalendarValue> & {
  /** Optional calendar actions. */
  footer?: ReactNode;
};

/** Slots physically inside a segmented control. */
interface Adornments {
  /** Optional decorative content before segments. */
  leading?: ReactNode;
  /** Optional field actions after segments. */
  trailing?: ReactNode;
}

/** Calendar date segments, serialized as YYYY-MM-DD. */
export type QuireDateInputProps = Model<QuireKitDateInputProps, string | null> & Adornments;
/** Time-only segments without timezone conversion. */
export type QuireTimeInputProps = Model<QuireKitTimeInputProps, string | null> & Adornments;

/** Footer content may replace the draft through the appropriate mode's setter. */
type Footer<Action> = ReactNode | ((action: Action) => ReactNode);

/** Field with a controlled or uncontrolled popup. */
type Picker<Props, Value, Action> = Model<Props, Value> & {
  /** Caller-requested panel visibility changes. */
  onOpenChange?: (open: boolean) => void;
  /** Decorative prefix inside the field. */
  leading?: ReactNode;
  /** Shortcut controls inside the panel. */
  footer?: Footer<Action>;
};

/** Date range action committing a validated selection. */
type DateShortcut = { selectRange: (value: QuireKitPickerRange) => void };
/** Time range or date-time range action changing only the draft. */
type RangeShortcut = { setRange: (value: QuireKitPickerRange) => void };
/** Draft setter for one date with a time. */
type DateTimeShortcut = { setDateTime: (value: string) => void };
/** Draft setter for one time. */
type TimeShortcut = { setTime: (value: string) => void };

/** Date picker with a single-date calendar. */
export type SingleDateProps = Picker<QuireKitDateSinglePickerProps, string | null, Record<string, never>>;
/** Time picker with one time draft. */
export type SingleTimeProps = Picker<QuireKitTimeSinglePickerProps, string | null, TimeShortcut>;
/** Date or date-time, selected using explicit mode flags. */
export type QuireDatePickerProps<Range extends boolean = false> = Picker<QuireKitDatePickerProps<Range>, QuireKitPickerValue<Range>,
  Range extends true ? Partial<DateShortcut & RangeShortcut> : Partial<DateTimeShortcut>>;
/** Date range with independently editable endpoints. */
export type QuireDateRangePickerProps = Picker<QuireKitDateRangePickerProps, QuireKitPickerRange, DateShortcut>;
/** Wall-clock date-time with a cancelable draft. */
export type QuireDateTimePickerProps = Picker<QuireKitDateTimePickerProps, string | null, DateTimeShortcut>;
/** Two dates and times committed together. */
export type QuireDateTimeRangePickerProps = Picker<QuireKitDateTimeRangePickerProps, QuireKitPickerRange, RangeShortcut>;
/** Time or time range selected by the range flag. */
export type QuireTimePickerProps<Range extends boolean = false> = Picker<QuireKitTimePickerProps<Range>, QuireKitPickerValue<Range>,
  Range extends true ? RangeShortcut : TimeShortcut>;
/** Time range optionally crossing midnight. */
export type QuireTimeRangePickerProps = Picker<QuireKitTimeRangePickerProps, QuireKitPickerRange, RangeShortcut>;
