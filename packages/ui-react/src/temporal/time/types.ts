import type { ReactNode } from "react";
import type { DateTimeDraft, DateTimeRules, TimeRules, QuireKitCalendarDensity, QuireKitPickerRange, TimeRangeEndpoint } from "@quirekit/ui/shared";
import type { QuireDateTimePickerProps, QuireDateTimeRangePickerProps, QuireTimeRangePickerProps, SingleTimeProps } from "../types";

/** Editing one wall-clock field, with optional date and constraints for one specific day. */
export interface ClockProps {
  /** Accessible endpoint name. */
  label: string;
  /** Display clock cycle. */
  cycle: 12 | 24;
  /** Partial selection preserving all individually entered units. */
  draft: DateTimeDraft;
  /** Replace this draft without committing. */
  update: (value: DateTimeDraft) => void;
  /** Time availability independent of the displayed 12/24-hour cycle. */
  rules: TimeRules;
  /** Legal seconds since midnight. */
  allowed: readonly number[];
  /** Mobile presentation. */
  bottom: boolean;
  /** Include a calendar when date constraints are supplied. */
  calendar?: DateTimeRules;
  /** Calendar appearance. */
  density?: QuireKitCalendarDensity;
  /** Focus hint for an empty date. */
  placeholderValue?: string;
  /** First weekday of the calendar. */
  startOfWeek?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
}

/** Shared panel actions. */
export interface ActionProps {
  /** Current selection or recovery instructions. */
  message: string;
  /** Validation failed. */
  invalid: boolean;
  /** Commit unavailable. */
  disabled: boolean;
  /** Optional draft-only shortcuts. */
  footer?: ReactNode;
  /** Apply local civil time to the active draft. */
  now: () => void;
  /** Dismiss the draft. */
  cancel: () => void;
  /** Commit a complete validated selection. */
  confirm: () => void;
}

/** Shared panel state. */
interface PanelProps<Value> {
  /** Current committed model. */
  value: Value;
  /** Show compact controls on the mobile sheet. */
  bottom: boolean;
  /** Reject pending edits. */
  close: () => void;
  /** Publish validated data. */
  commit: (value: Value) => void;
}

/** Scalar panel using the same column editor as ranges. */
export type ClockPanelProps = PanelProps<string | null> & (
  { kind: "time"; settings: SingleTimeProps } | { kind: "date-time"; settings: QuireDateTimePickerProps }
);

/** Range panel with endpoint-specific constraints. */
export type ClockRangeProps = PanelProps<QuireKitPickerRange> & {
  /** Project the panel's selections into the fields until the panel is dismissed. */
  preview: (range: QuireKitPickerRange | undefined) => void;
  /** Active endpoint for the current time action. */
  active: TimeRangeEndpoint;
  /** Change the active endpoint while keeping the two drafts. */
  activate: (value: TimeRangeEndpoint) => void;
  /** Accessible endpoint names. */
  labels: Record<TimeRangeEndpoint, string>;
} & (
  { kind: "time"; settings: QuireTimeRangePickerProps } | { kind: "date-time"; settings: QuireDateTimeRangePickerProps }
);
