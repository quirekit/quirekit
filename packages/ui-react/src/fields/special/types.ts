import type {
  QuireKitPinInputProps, QuireKitPinInputValueInvalidDetails, QuireKitRatingProps, QuireKitRatingValueSlotProps,
  QuireKitSliderOrientation, QuireKitSliderOrigin
} from "@quirekit/ui/shared";
import type { HTMLAttributes, InvalidEvent, ReactNode, Ref } from "react";

/** Input cells with a single serialized string and one form validation target. */
export interface QuirePinInputProps extends Omit<QuireKitPinInputProps, "modelValue">,
  Omit<HTMLAttributes<HTMLDivElement>, keyof QuireKitPinInputProps | "defaultValue" | "onInvalid" | "children"> {
  /** Controlled string. */
  value?: string;
  /** Called for each accepted change. */
  onValueChange?: (value: string) => void;
  /** Called once every cell has a valid character. */
  onValueComplete?: (value: string) => void;
  /** Character rejected before changing the model. */
  onValueInvalid?: (details: QuireKitPinInputValueInvalidDetails) => void;
  /** Failed native constraint validation. */
  onInvalid?: (event: InvalidEvent<HTMLInputElement>) => void;
}

/** Programmatic rating control. */
export interface QuireRatingHandle {
  /** Focus the selected star or first keyboard target. */
  focus: () => void;
}

/** Labelled star rating supporting half steps. */
export interface QuireRatingProps extends QuireKitRatingProps,
  Omit<HTMLAttributes<HTMLDivElement>, keyof QuireKitRatingProps | "defaultValue" | "children"> {
  /** Controlled score, zero for no rating. */
  value?: number;
  /** Requested score normalized to the available steps. */
  onValueChange?: (value: number) => void;
  /** Accessible custom score text. */
  renderValue?: (props: QuireKitRatingValueSlotProps) => ReactNode;
  /** Focus target for validation and programmatic use. */
  ref?: Ref<QuireRatingHandle>;
}

/** One or more values on a shared numeric scale. */
export interface QuireSliderProps {
  /** Overall name, also used as the default thumb label. */
  label: string;
  /** Accessible names for individual thumbs. */
  thumbLabels?: readonly string[];
  /** Controlled positions, one per thumb. */
  value?: readonly number[];
  /** Initial positions. */
  defaultValue?: readonly number[];
  /** Requested positions during keyboard and pointer input. */
  onValueChange?: (value: number[]) => void;
  /** Called when an interaction ends. */
  onValueChangeEnd?: (value: number[]) => void;
  /** Lower bound. */
  min?: number;
  /** Upper bound. */
  max?: number;
  /** Smallest increment. */
  step?: number;
  /** Increment for page navigation. */
  largeStep?: number;
  /** Minimum distance between thumbs in step units. */
  minStepsBetweenThumbs?: number;
  /** Physical axis. */
  orientation?: QuireKitSliderOrientation;
  /** Start of the filled part of the track. */
  origin?: QuireKitSliderOrigin;
  /** Show the value alongside the label. */
  showValue?: boolean;
  /** Omit the visible label. */
  hideLabel?: boolean;
  /** Suffix after the last value. */
  unit?: string;
  /** Native submission key. */
  name?: string;
  /** Explicit form association. */
  form?: string;
  /** Prevent focus, interaction and submission. */
  disabled?: boolean;
  /** Preserve focus while preventing edits. */
  readOnly?: boolean;
  /** External validation status. */
  invalid?: boolean;
  /** Additional root class. */
  className?: string;
}
