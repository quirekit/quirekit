import type {
  QuireKitAvatarFallbackSlotProps, QuireKitAvatarGroupItem, QuireKitAvatarGroupItemSlotProps,
  QuireKitAvatarGroupOverflowSlotProps, QuireKitAvatarShape, QuireKitAvatarSize, QuireKitAvatarStatus,
  QuireKitAvatarStatusChangeDetails, QuireKitAvatarStatusSlotProps, QuireKitBadgeColor, QuireKitBadgeSize,
  QuireKitBadgeVariant, QuireKitFileIconProps, QuireKitTagColor, QuireKitTagSize, QuireKitTagVariant
} from "@quirekit/ui/shared";
import type { ComponentPropsWithRef, MouseEvent, ReactNode } from "react";

/** A person's identity with optional image and availability. */
export interface QuireAvatarProps extends Omit<ComponentPropsWithRef<"span">, "children"> {
  /** Accessible person or entity name. */
  name: string;
  /** Image source, omitted to render initials. */
  src?: string | undefined;
  /** Explicit fallback in place of derived initials. */
  fallback?: string | undefined;
  /** Tokenized diameter. */
  size?: QuireKitAvatarSize;
  /** Shape of the image mask. */
  shape?: QuireKitAvatarShape;
  /** Availability announced alongside the name. */
  status?: QuireKitAvatarStatus | undefined;
  /** Native image loading policy. */
  loading?: "lazy" | "eager";
  /** Replaces the fallback text while retaining the image slot. */
  renderFallback?: (context: QuireKitAvatarFallbackSlotProps) => ReactNode;
  /** Custom indicator with the localized status name. */
  renderStatus?: (context: QuireKitAvatarStatusSlotProps) => ReactNode;
  /** Image success or failure, independent of availability. */
  onStatusChange?: (details: QuireKitAvatarStatusChangeDetails) => void;
}

/** Ordered avatars with a count of additional people. */
export interface QuireAvatarGroupProps extends Omit<ComponentPropsWithRef<"div">, "children"> {
  /** People ordered by the host. */
  items: readonly QuireKitAvatarGroupItem[];
  /** Accessible group name. */
  label?: string;
  /** Number of people visible before the overflow indicator. */
  max?: number;
  /** Common size of avatars and overflow. */
  size?: QuireKitAvatarSize;
  /** Renders a visible person. */
  renderItem?: (context: QuireKitAvatarGroupItemSlotProps) => ReactNode;
  /** Replaces the remaining count. */
  renderOverflow?: (context: QuireKitAvatarGroupOverflowSlotProps) => ReactNode;
}

/** Context for associating the host control with a badge description. */
export interface QuireBadgeContext {
  /** Absent while the badge is hidden. */
  descriptionId: string | undefined;
}

/** A standalone or attached count or dot. */
export interface QuireBadgeProps extends Omit<ComponentPropsWithRef<"span">, "children" | "color"> {
  /** Semantic palette. */
  color?: QuireKitBadgeColor;
  /** Indicator surface. */
  variant?: QuireKitBadgeVariant;
  /** Indicator size. */
  size?: QuireKitBadgeSize;
  /** Unabridged count announced to assistive technology. */
  count?: number;
  /** Visual cap only. */
  max?: number;
  /** Show a dot independently of the count. */
  dot?: boolean;
  /** Retain a zero count. */
  showZero?: boolean;
  /** Alternative accessible description. */
  label?: string;
  /** Optional host control. */
  children?: ReactNode | ((context: QuireBadgeContext) => ReactNode);
}

/** A descriptive token with optional host-owned removal. */
export interface QuireTagProps extends Omit<ComponentPropsWithRef<"span">, "color"> {
  /** Semantic palette. */
  color?: QuireKitTagColor;
  /** Surface treatment. */
  variant?: QuireKitTagVariant;
  /** Tokenized height. */
  size?: QuireKitTagSize;
  /** Alternative text for abbreviated content. */
  label?: string;
  /** Registry name used when no leading node is supplied. */
  icon?: string;
  /** Decoration before the content. */
  leading?: ReactNode;
  /** Decoration after the content. */
  trailing?: ReactNode;
  /** Display the remove action. */
  closable?: boolean;
  /** Prevent removal while preserving readability. */
  disabled?: boolean;
  /** Ellipsize constrained content. */
  truncate?: boolean;
  /** CSS width limit capped by the container. */
  maxWidth?: string;
  /** Request removal without changing the host's collection. */
  onClose?: (event: MouseEvent<HTMLButtonElement>) => void;
}

/** Native SVG with a shared file identity. */
export interface QuireFileIconProps extends QuireKitFileIconProps, Omit<ComponentPropsWithRef<"svg">, "name" | "kind" | "size" | "children"> {}
