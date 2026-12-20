import type { ComponentPropsWithRef, ReactNode } from "react";
import type { QuireKitControlSize, QuireKitInputType, QuireKitTextareaResize, QuireKitTextareaVariant } from "@quirekit/ui/shared";

/** Common native text model and visual options. */
interface TextOptions {
  /** Controlled text. Empty string represents a cleared field. */
  value?: string;
  /** Initial, resettable text. */
  defaultValue?: string;
  /** Invoked for typed text and the clear action. */
  onValueChange?: (value: string) => void;
  /** Invoked on the native change event. */
  onValueCommit?: (value: string) => void;
  /** Size from the control scale. */
  size?: QuireKitControlSize;
  /** External validation error. */
  invalid?: boolean;
  /** Outer container width. */
  width?: number | string;
}

/** Single-line input with optional password, clear and adornment controls. */
export interface QuireInputProps extends TextOptions,
  Omit<ComponentPropsWithRef<"input">, keyof TextOptions | "type" | "children"> {
  /** Text-compatible native input type. */
  type?: QuireKitInputType;
  /** Show a clear action when editable and nonempty. */
  clearable?: boolean;
  /** Leading adornment. */
  leading?: ReactNode;
  /** Trailing adornment. */
  trailing?: ReactNode;
  /** Inline text alignment. */
  textAlign?: "start" | "center" | "end";
  /** Show the password reveal button. */
  visibilityToggle?: boolean;
  /** Controlled password visibility. */
  visible?: boolean;
  /** Initial password visibility. */
  defaultVisible?: boolean;
  /** Requested password visibility. */
  onVisibleChange?: (visible: boolean) => void;
}

/** Native multiline text control. */
export interface QuireTextareaProps extends TextOptions,
  Omit<ComponentPropsWithRef<"textarea">, keyof TextOptions | "children"> {
  /** Independent surface or embedded in a larger control. */
  variant?: QuireKitTextareaVariant;
  /** Follow text content up to the configured row limit. */
  autoResize?: boolean;
  /** Last visible row before internal scrolling. */
  maxRows?: number;
  /** Native resize handle policy when autoResize is off. */
  resize?: QuireKitTextareaResize;
  /** Show the UTF-16 code unit count used by native maxLength. */
  showCount?: boolean;
}
