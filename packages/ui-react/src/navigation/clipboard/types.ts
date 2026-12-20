import type {
  QuireKitClipboardControlSlotProps, QuireKitClipboardErrorDetails, QuireKitClipboardMode,
  QuireKitClipboardSlotProps, QuireKitClipboardStatusDetails, QuireKitControlSize
} from "@quirekit/ui/shared";
import type { ComponentPropsWithRef, ReactNode } from "react";

/** A confirmed plain-text copy action with optional custom controls. */
export interface QuireClipboardProps extends Omit<ComponentPropsWithRef<"div">, "id" | "children" | "defaultValue"> {
  /** Stable identifier for the clipboard instance. */
  id?: string;
  /** Displayed text and identity of the current feedback. */
  value: string;
  /** Document owning the editor when it runs in another window or frame. */
  ownerDocument?: Document | undefined;
  /** ID of a host status region updated by onStatusChange and onCopyError in place of internal feedback. */
  externalFeedbackId?: string;
  /** Expensive source read only by explicit activation. */
  getValue?: (() => string) | undefined;
  /** Visible field name. */
  label?: string;
  /** Optional name of the copied object for the action's accessible name. */
  target?: string;
  /** Read-only input, static text, standalone icon button or inline icon. */
  mode?: QuireKitClipboardMode;
  /** Explicit standalone button treatment. Plain text otherwise uses an inline icon. */
  variant?: "outline" | "text";
  /** Input and button size. */
  size?: QuireKitControlSize;
  /** Duration of confirmed success feedback in milliseconds. */
  timeout?: number;
  /** Prevent copy requests. */
  disabled?: boolean;
  /** Successful system write. */
  onStatusChange?: (details: QuireKitClipboardStatusDetails) => void;
  /** Rejected write or failed source read. */
  onCopyError?: (details: QuireKitClipboardErrorDetails) => void;
  /** Replace the selectable text. */
  renderContent?: (state: QuireKitClipboardSlotProps) => ReactNode;
  /** Replace only the contents of the built-in button. */
  renderTrigger?: (state: QuireKitClipboardSlotProps) => ReactNode;
  /** Replace the complete button while preserving the guarded copy action. */
  renderControl?: (state: QuireKitClipboardControlSlotProps) => ReactNode;
}
