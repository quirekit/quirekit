import type { QuireDateRangePickerProps, QuireTimeRangePickerProps, QuireDateTimeRangePickerProps } from "../types";

/** The explicit mode determines parser, endpoint policy, and commit boundary. */
export type RangeMode =
  | { kind: "date"; settings: QuireDateRangePickerProps }
  | { kind: "time"; settings: QuireTimeRangePickerProps }
  | { kind: "date-time"; settings: QuireDateTimeRangePickerProps };
