import type { HTMLAttributes, ReactNode } from "react";
import type {
  FieldFeedbackOptions, QuireKitFieldSlotProps, QuireKitFieldStatus, QuireKitFieldsetAppearance,
  QuireKitFieldsetOrientation, QuireKitFieldsetSlotProps, QuireKitSpaceGap
} from "@quirekit/ui/shared";

/** One labelled input and a single prioritized feedback channel. */
export interface QuireFieldProps extends FieldFeedbackOptions, Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** Always visible input label. */
  label: string;
  /** Explicit native control identity taking precedence over id. */
  controlId?: string;
  /** Native required constraint. */
  required?: boolean;
  /** Inline size of the containing field. */
  width?: string | number;
  /** Content adjacent to the label. */
  meta?: ReactNode;
  /** The input or a render function for explicit binding. */
  children: ReactNode | ((props: QuireKitFieldSlotProps) => ReactNode);
  /** Custom feedback preserving the selected channel. */
  renderMessage?: (status: QuireKitFieldStatus) => ReactNode;
}

/** Native fieldset with accessible legend and group validation. */
export interface QuireFieldsetProps extends Omit<HTMLAttributes<HTMLFieldSetElement>, "children"> {
  /** Visible or screen-reader-only title. */
  legend: string;
  /** Leave the legend accessible, omitting its custom content. */
  legendHidden?: boolean;
  /** Normal group guidance. */
  description?: string;
  /** Validation guidance taking precedence over the description. */
  errorText?: string;
  /** Arrangement of fields. */
  orientation?: QuireKitFieldsetOrientation;
  /** Shared semantic spacing. */
  gap?: QuireKitSpaceGap;
  /** Outline or plain presentation. */
  appearance?: QuireKitFieldsetAppearance;
  /** Inline size of the group. */
  width?: string | number;
  /** Whether the group has a validation error. */
  invalid?: boolean;
  /** Native disabling of descendant controls. */
  disabled?: boolean;
  /** Custom visible legend. */
  renderLegend?: (state: QuireKitFieldsetSlotProps) => ReactNode;
  /** Actions adjacent to the visible legend. */
  meta?: ReactNode | ((state: QuireKitFieldsetSlotProps) => ReactNode);
  /** Custom group feedback. */
  renderMessage?: (state: QuireKitFieldsetSlotProps) => ReactNode;
  /** Group content. */
  children?: ReactNode | ((state: QuireKitFieldsetSlotProps) => ReactNode);
}
