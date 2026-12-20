import type {
  QuireKitAlertColor, QuireKitAlertRole, QuireKitAlertVariant, QuireKitEmptyStateHeadingLevel,
  QuireKitEmptyStateScene, QuireKitEmptyStateSize, QuireKitEmptyStateSlotProps, QuireKitResultProps,
  QuireKitResultSlotProps, QuireKitResultStatus
} from "@quirekit/ui/shared";
import type { ComponentPropsWithRef, ReactNode } from "react";

/** Content or a render callback receiving the effective visual context. */
export type FeedbackSlot<T> = ReactNode | ((context: T) => ReactNode);

/** Inline feedback with optional, controlled dismissal. */
export interface QuireAlertProps extends Omit<ComponentPropsWithRef<"div">, "title" | "role" | "color"> {
  /** Also used as the accessible name. */
  title?: ReactNode;
  /** Main message. */
  description?: ReactNode;
  /** Surface and default icon meaning. */
  color?: QuireKitAlertColor;
  /** Surface treatment. */
  variant?: QuireKitAlertVariant;
  /** Registry name, custom decoration or false to omit. */
  icon?: ReactNode;
  /** Host actions below the message. */
  actions?: ReactNode;
  /** Severity of the live announcement. */
  role?: QuireKitAlertRole;
  /** Show the dismiss action. */
  closable?: boolean;
  /** Accessible dismissal name, falling back to the current locale. */
  closeLabel?: string;
  /** Controlled presence. */
  open?: boolean;
  /** Initial uncontrolled presence. */
  defaultOpen?: boolean;
  /** Requests a visibility change. */
  onOpenChange?: (open: boolean) => void;
  /** Reports explicit dismissal. */
  onClose?: () => void;
}

/** A labelled group explaining why a surface is empty. */
export interface QuireEmptyStateProps extends Omit<ComponentPropsWithRef<"div">, "title" | "children"> {
  /** Group heading or introductory paragraph. */
  title?: FeedbackSlot<QuireKitEmptyStateSlotProps>;
  /** Additional guidance. */
  description?: FeedbackSlot<QuireKitEmptyStateSlotProps>;
  /** Explicit accessible name when the heading is insufficient. */
  label?: string;
  /** Heading rank within the containing document. */
  headingLevel?: QuireKitEmptyStateHeadingLevel;
  /** Density of content and artwork. */
  size?: QuireKitEmptyStateSize;
  /** Built-in illustration or host render context. */
  scene?: QuireKitEmptyStateScene;
  /** Use built-in artwork when no illustration is supplied. */
  illustrated?: boolean;
  /** Custom decorative artwork. */
  illustration?: FeedbackSlot<QuireKitEmptyStateSlotProps>;
  /** Optional recovery or creation actions. */
  actions?: FeedbackSlot<QuireKitEmptyStateSlotProps>;
}

/** Status summary with optional illustration, details and recovery actions. */
export interface QuireResultProps extends Omit<ComponentPropsWithRef<"div">, "title" | "children">,
  Omit<QuireKitResultProps, "title" | "description" | "icon"> {
  /** Heading used to name the group by default. */
  title: FeedbackSlot<QuireKitResultSlotProps>;
  /** Explanation linked to the group. */
  description?: FeedbackSlot<QuireKitResultSlotProps>;
  /** Registry name, custom decoration or false to omit. */
  icon?: FeedbackSlot<QuireKitResultSlotProps>;
  /** Custom artwork takes precedence over the status icon. */
  illustration?: FeedbackSlot<QuireKitResultSlotProps>;
  /** Additional details. */
  children?: FeedbackSlot<QuireKitResultSlotProps>;
  /** Follow-up actions. */
  actions?: FeedbackSlot<QuireKitResultSlotProps>;
}

/** Shared decorative artwork. */
export interface IllustrationProps {
  /** Named illustration in the framework-neutral catalog. */
  scene: QuireKitEmptyStateScene | QuireKitResultStatus;
  /** Size and layout recipe from the host component. */
  className: string;
}
