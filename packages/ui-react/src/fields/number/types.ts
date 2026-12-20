import type {
  QuireKitInputNumberUnitProps, QuireKitNumberInputProps, QuireKitNumberInputValueChange,
  QuireKitNumberInputFocusChange, QuireKitNumberInputValueInvalid
} from "@quirekit/ui/shared";
import type { AriaAttributes, CSSProperties, Ref } from "react";

/** Locale-aware numeric text entry with native form and accessibility bindings. */
export interface QuireInputNumberProps extends Omit<QuireKitNumberInputProps, "modelValue">, AriaAttributes {
  /** Controlled text including intermediate values such as a minus sign. */
  value?: string;
  /** Requested text plus the parsed numeric value. */
  onValueChange?: (value: string, details: QuireKitNumberInputValueChange) => void;
  /** Numeric text committed by blur or Enter. */
  onValueCommit?: (details: QuireKitNumberInputValueChange) => void;
  /** Current value as focus moves. */
  onFocusChange?: (details: QuireKitNumberInputFocusChange) => void;
  /** Range validation failure. */
  onValueInvalid?: (details: QuireKitNumberInputValueInvalid) => void;
  /** Additional outer class. */
  className?: string;
  /** Additional outer styles. */
  style?: CSSProperties;
  /** Underlying input for focusing and native validity checks. */
  ref?: Ref<HTMLInputElement>;
}

/** A number and a separately selectable unit. Conversion belongs to the caller. */
export interface QuireInputNumberUnitProps extends Omit<QuireKitInputNumberUnitProps, "modelValue" | "unit">,
  Omit<QuireInputNumberProps, keyof QuireKitInputNumberUnitProps | "value" | "defaultValue" | "onValueChange" | "formatOptions"> {
  /** Controlled number, or null for an empty input. */
  value?: number | null;
  /** Starting number for uncontrolled input. */
  defaultValue?: number | null;
  /** Requested numeric change. */
  onValueChange?: (value: number | null) => void;
  /** Controlled unit identifier. */
  unit?: string;
  /** Initially selected unit. */
  defaultUnit?: string;
  /** Requested unit identifier. */
  onUnitChange?: (unit: string) => void;
  /** Optional submission name for the unit, separate from the number. */
  unitName?: string;
}
