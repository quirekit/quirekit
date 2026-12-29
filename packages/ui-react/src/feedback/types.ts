import type { CreateToasterReturn, ToastOptions, ToastPromiseOptions } from "@ark-ui/react/toast";
import type { QuireKitInspectorSize, QuireKitInspectorVariant, QuireKitInspectorSlotProps, QuireKitToastAppearance, QuireKitPopconfirmProps } from "@quirekit/ui/shared";
import type { ReactNode } from "react";
export type { CreateToasterProps as QuireKitCreateToasterProps } from "@ark-ui/react/toast";
export type QuireKitToastContent = ReactNode;
export type QuireKitToaster = CreateToasterReturn<QuireKitToastContent>;
export type QuireKitToastOptions = ToastOptions;
export type QuireKitToastPromiseOptions<T> = ToastPromiseOptions<T, QuireKitToastContent>;

/** Notification group. */
export interface QuireToasterProps {
  /** Scoped Ark store. */
  toaster: QuireKitToaster;
  /** Show the visual status. */
  showIcon?: boolean;
  /** Outline or filled presentation. */
  appearance?: QuireKitToastAppearance;
  /** Custom visual signal. */
  renderIcon?: (scope: { toast: ToastOptions; iconName: string }) => ReactNode;
}

/** Synchronous or asynchronous confirmation. */
export interface QuirePopconfirmProps extends Omit<QuireKitPopconfirmProps, "description"> {
  /** Explanation of the effect. */
  description?: ReactNode;
  /** Trigger accepting a ref. */
  children: ReactNode;
  /** Requested visibility. */
  onOpenChange?: (open: boolean) => void;
  /** Explicit or outside dismissal. */
  onCancel?: () => void;
  /** Accepted action. */
  onConfirm?: () => void;
  /** Failure notification for the active session only. */
  onConfirmError?: (error: unknown) => void;
}

/** A named set of inspector controls. */
export interface QuireInspectorSectionProps {
  /** Shared workspace layout classes for the section or its enclosing inspector. */
  className?: string;
  /** Visible heading. */
  title: string;
  /** Section identity. */
  id?: string;
  /** Explanation of this group. */
  description?: string;
  /** Group actions. */
  actions?: ReactNode;
  /** Controls. */
  children?: ReactNode;
  /** Heading annotation. */
  statusText?: string;
}

/** Attribute inspector. */
export interface QuireInspectorProps extends Omit<QuireInspectorSectionProps, "statusText" | "children"> {
  /** Content receiving the effective state. */
  children?: ReactNode | ((scope: QuireKitInspectorSlotProps) => ReactNode);
  /** Alternate title. */
  heading?: ReactNode;
  /** Alternate status. */
  renderStatus?: (scope: QuireKitInspectorSlotProps) => ReactNode;
  /** Footer actions. */
  footer?: ReactNode;
  /** Density. */
  size?: QuireKitInspectorSize;
  /** Standalone or embedded. */
  variant?: QuireKitInspectorVariant;
  /** Panel width. */
  width?: number | string;
  /** Unmount the region. */
  hidden?: boolean;
  /** Busy indication. */
  busy?: boolean;
  /** Mixed selection. */
  mixed?: boolean;
  /** Disabled appearance. */
  disabled?: boolean;
  /** Error with highest priority. */
  errorText?: string;
  /** Override busy message. */
  busyText?: string;
  /** Override mixed message. */
  mixedText?: string;
  /** Unavailable explanation. */
  disabledReason?: string;
}
