import type { QuireKitTimeInputProps, TimeRangeEndpoint } from "@quirekit/ui/shared";
import type { ReactNode } from "react";

/** Parser, formatter, naming and CSS family used by a field and both range endpoints. */
export type InputKind = "date" | "time" | "date-time";

/** Shared editor model for full, partial and empty segment values. */
export interface SegmentedProps extends Omit<QuireKitTimeInputProps, "modelValue" | "defaultValue"> {
  /** Physical field and wire format. */
  kind: InputKind;
  /** Current approved value. */
  value: string | null;
  /** Committed native value when a range endpoint is displaying a panel selection. */
  formValue?: string | undefined;
  /** New complete field, or null while incomplete. */
  onValueChange: (next: string | null) => void;
  /** Display ISO fields instead of localized order. */
  dateFormat?: "iso" | "locale";
  /** Decorative prefix. */
  leading?: ReactNode;
  /** Inline actions. */
  trailing?: ReactNode;
  /** Render only this endpoint within a range. */
  endpoint?: TimeRangeEndpoint;
  /** Activate this endpoint before opening or switching the panel. */
  activate?: () => void;
  /** Mark the active end of a range. */
  active?: boolean;
  /** Message associated with individual segments. */
  describedBy?: string | undefined;
}

/** Standalone fields and embedded date-time picker input. */
export interface InputProps extends Omit<SegmentedProps, "value" | "onValueChange" | "formValue" | "endpoint" | "describedBy"> {
  /** Current host value. */
  value?: string | null;
  /** Initial form value. */
  defaultValue?: string | null;
  /** Requested complete or empty selection. */
  onValueChange?: (value: string | null) => void;
  /** Root classes. */
  className?: string;
}
