import type { LabelHTMLAttributes, ReactNode } from "react";
import type {
  QuireKitCheckboxGroupContext, QuireKitCheckboxGroupItem, QuireKitCheckboxGroupProps,
  QuireKitCheckboxSize, QuireKitCheckboxState, QuireKitRadioGroupItem, QuireKitRadioGroupOrientation,
  QuireKitSegmentedItem, QuireKitSegmentedShape, QuireKitSwitchSize, QuireKitToggleGroupItem, QuireKitToggleGroupProps
} from "@quirekit/ui/shared";

/** Accessible form association shared between choice controls. */
interface ChoiceOptions {
  /** Human-readable name. */
  label: string;
  /** Native form key. */
  name?: string;
  /** Explicit owner form. */
  form?: string;
  /** Disable interaction and submission. */
  disabled?: boolean;
  /** Preserve focus and submission but prevent changes. */
  readOnly?: boolean;
  /** Native required constraint. */
  required?: boolean;
  /** External validation error. */
  invalid?: boolean;
  /** Additional root class. */
  className?: string;
}

/** One checkable input with its own label and description. */
interface CheckOptions<State, Size> extends ChoiceOptions, Pick<LabelHTMLAttributes<HTMLLabelElement>, "style"> {
  /** Host metadata for the visible control, including prose exclusion markers. */
  [attribute: `data-${string}`]: string | number | boolean | undefined;
  /** Controlled checked state. */
  checked?: State;
  /** Initial checked state. */
  defaultChecked?: State;
  /** Requested state after interaction. */
  onCheckedChange?: (checked: State) => void;
  /** Submitted when checked. */
  value?: string;
  /** Optional description associated with the native input. */
  description?: ReactNode;
  /** Shared control scale. */
  size?: Size;
  /** Custom label contents. */
  children?: ReactNode;
}

/** Native checkbox, including mixed state. */
export type QuireCheckboxProps = CheckOptions<QuireKitCheckboxState, QuireKitCheckboxSize> &
  Pick<LabelHTMLAttributes<HTMLLabelElement>, "inert" | "aria-hidden" | "title" | "onDoubleClick">;
/** Two-state switch. */
export type QuireSwitchProps = CheckOptions<boolean, QuireKitSwitchSize>;

/** Common controlled string collection for checkbox and toggle groups. */
export interface ChoiceModel {
  /** Controlled choice identifiers. */
  value?: readonly string[];
  /** Initial identifiers restored after an accepted form reset. */
  defaultValue?: readonly string[] | undefined;
  /** Requested next selection. */
  onValueChange?: (value: string[]) => void;
  /** Additional class name. */
  className?: string;
}

/** Shared, native form-aware projection for all multi-value controls. */
export interface ChoiceStateOptions extends ChoiceModel {
  /** Available identities, validated before the first interaction. */
  items: readonly { value: string }[];
  /** Explicit form owner. */
  form?: string | undefined;
  /** Omit values from native submission. */
  disabled?: boolean | undefined;
  /** Retain values and block edits. */
  readOnly?: boolean | undefined;
  /** Mark a validation failure. */
  invalid?: boolean | undefined;
}

/** Slot outside the group that can operate on all enabled choices. */
type GroupAction = ReactNode | ((context: QuireKitCheckboxGroupContext) => ReactNode);

/** Labelled group with optional bulk selection controls. */
export interface QuireCheckboxGroupProps extends Omit<QuireKitCheckboxGroupProps, "modelValue" | "defaultValue">, ChoiceModel {
  /** Content or control preceding the items. */
  before?: GroupAction;
  /** Content or control after the items. */
  after?: GroupAction;
  /** Custom label for each option. */
  renderItem?: (item: QuireKitCheckboxGroupItem, checked: boolean) => ReactNode;
}

/** One or more independently pressed buttons. */
export interface QuireToggleGroupProps extends Omit<QuireKitToggleGroupProps, "modelValue" | "defaultValue">, ChoiceModel {
  /** Contents inside each button. */
  renderItem?: (item: QuireKitToggleGroupItem, pressed: boolean) => ReactNode;
}

/** Mutually exclusive native radio options. */
interface RadioOptions<Item> extends ChoiceOptions {
  /** Ordered choices. */
  items: readonly Item[];
  /** Controlled choice or no selection. */
  value?: string | null;
  /** Initial selection. */
  defaultValue?: string | null;
  /** Requested choice. */
  onValueChange?: (value: string | null) => void;
  /** Orientation of the list. */
  orientation?: QuireKitRadioGroupOrientation;
  /** Shared control size. */
  size?: QuireKitCheckboxSize;
  /** Visible item contents. */
  renderItem?: (item: Item, selected: boolean) => ReactNode;
}

/** Radio list with a required indicator and optional per-item descriptions. */
export interface QuireRadioGroupProps extends RadioOptions<QuireKitRadioGroupItem> {
  /** Keep an accessible name while hiding the visible label. */
  hideLabel?: boolean;
}

/** Exclusive options with an animated active indicator. */
export interface QuireSegmentedProps extends RadioOptions<QuireKitSegmentedItem> {
  /** Track and indicator corner treatment. */
  shape?: QuireKitSegmentedShape;
  /** Give all segments the same size. */
  equal?: boolean;
}
