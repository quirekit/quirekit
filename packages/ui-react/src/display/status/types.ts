import type {
  QuireKitProgressShape, QuireKitProgressSize, QuireKitProgressSlotProps, QuireKitProgressTone,
  QuireKitQRCodeActionsSlotProps, QuireKitQRCodeProps, QuireKitShimmerProps
} from "@quirekit/ui/shared";
import type { ComponentPropsWithRef, ComponentPropsWithoutRef, ReactNode, Ref } from "react";

/** A layout reservation while real content is pending. */
export interface QuireSkeletonProps extends ComponentPropsWithRef<"span"> {
  /** Show the placeholder instead of children. */
  loading?: boolean;
  /** CSS width for rectangular placeholders. */
  width?: string;
  /** CSS height, also the diameter for circles. */
  height?: string;
  /** Shape of the reserved box. */
  shape?: "rectangle" | "circle";
  /** Allow motion when user preferences permit. */
  animated?: boolean;
}

/** Text with a decorative moving highlight. */
export interface QuireShimmerProps extends QuireKitShimmerProps, Omit<ComponentPropsWithRef<"span">, "children"> {}

/** Task progress with an accessible label and a normalized visual range. */
export interface QuireProgressProps extends Omit<ComponentPropsWithRef<"div">, "children" | "defaultValue"> {
  /** Name of the task, retained even for visually hidden labels. */
  label: string;
  /** Controlled measurement, null for indeterminate. */
  value?: number | null;
  /** Initial uncontrolled measurement. */
  defaultValue?: number | null;
  /** Lower bound of the visible range. */
  min?: number;
  /** Upper bound of the visible range. */
  max?: number;
  /** Localized number format, percent by default. */
  formatOptions?: Intl.NumberFormatOptions;
  /** Linear bar, circle or compact spinner. */
  shape?: QuireKitProgressShape;
  /** Size of the track. */
  size?: QuireKitProgressSize;
  /** Custom diameter in pixels for a circle or spinner. */
  circleSize?: number;
  /** Custom stroke width in pixels for a circle or spinner. */
  circleThickness?: number;
  /** Progress color. */
  tone?: QuireKitProgressTone;
  /** Keep the label visible. */
  showLabel?: boolean;
  /** Show a formatted value. */
  showValue?: boolean;
  /** Replaces the task label with host content. */
  renderLabel?: (context: QuireKitProgressSlotProps) => ReactNode;
  /** Replaces the formatted value. */
  renderValue?: (context: QuireKitProgressSlotProps) => ReactNode;
  /** Reports task value changes requested by the Ark control. */
  onValueChange?: (value: number | null) => void;
}

/** Imperative export methods and availability of a QR symbol. */
export type QuireQRCodeHandle = QuireKitQRCodeActionsSlotProps;

/** Accessible, lossless QR symbol with optional export controls. */
export interface QuireQRCodeProps extends QuireKitQRCodeProps, Omit<ComponentPropsWithoutRef<"div">, "children"> {
  /** Mounted symbol and export methods. */
  ref?: Ref<QuireQRCodeHandle>;
  /** Host-owned export controls, available in all states. */
  actions?: ReactNode | ((context: QuireQRCodeHandle) => ReactNode);
}
