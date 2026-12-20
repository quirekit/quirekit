import type { ReactNode } from "react";
import type { QuireKitCalendarDensity, QuireKitDateSinglePickerProps, TimeRangeEndpoint } from "@quirekit/ui/shared";
import type { InputKind } from "../input/types";

/** Surface policy shared by every date and time picker. */
export type PickerSettings = Pick<QuireKitDateSinglePickerProps, "label" | "form" | "disabled" | "readOnly" |
  "open" | "defaultOpen" | "editable" | "openOnFocus" | "presentation"> & {
  /** Visibility request. */
  onOpenChange?: (open: boolean) => void;
  /** Calendar presentation. */
  calendarDensity?: QuireKitCalendarDensity;
  /** Desktop month count for date ranges. */
  numberOfMonths?: 1 | 2;
};

/** Trigger and draft content share one visibility owner. */
export interface SurfaceProps {
  /** Input type controls the trigger, panel width and icon. */
  kind: InputKind;
  /** A range selector rather than a scalar one. */
  range?: boolean;
  /** Host options. */
  settings: PickerSettings;
  /** Side currently edited by a range panel. */
  endpoint?: TimeRangeEndpoint;
  /** Side chosen in the field, or undefined to let the range decide. */
  onEndpoint?: (endpoint: TimeRangeEndpoint | undefined) => void;
  /** Clear session state after the controlled or uncontrolled surface actually closes. */
  onClosed?: () => void;
  /** Resident field content. */
  field: (state: { open: boolean; trigger: ReactNode; close: () => void }) => ReactNode;
  /** Content mounted only while the surface is open. */
  panel: (state: { bottom: boolean; close: () => void }) => ReactNode;
}
