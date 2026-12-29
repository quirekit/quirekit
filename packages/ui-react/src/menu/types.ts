import type { QuireKitMenuEntry, QuireKitMenuAnchorPoint, QuireKitMenuInitialFocus, QuireKitMenuLength, QuireKitMenuItemTone } from "@quirekit/ui/shared";
import type { QuirePopoverRootProps } from "../popover/types";
import type { HTMLAttributes, ReactNode, Ref } from "react";
import type { PortalOptions } from "../providers/types";

/** Width constraints applied before collision detection. */
interface Size {
  /** Preferred content width. */
  width?: QuireKitMenuLength | undefined;
  /** Minimum inline size. */
  minWidth?: QuireKitMenuLength | undefined;
  /** Maximum inline size. */
  maxWidth?: QuireKitMenuLength | undefined;
}

/** Action row and optional adornments. */
export interface QuireMenuItemProps extends Omit<HTMLAttributes<HTMLDivElement>, "onSelect"> {
  /** Unique identity within this menu. */
  value: string;
  /** Suppress activation. */
  disabled?: boolean | undefined;
  /** Close the current tree after activation. */
  closeOnSelect?: boolean | undefined;
  /** Align with adjacent leading icons. */
  inset?: boolean;
  /** Semantic action color. */
  tone?: QuireKitMenuItemTone | undefined;
  /** Leading symbol. */
  leading?: ReactNode;
  /** Let long action labels wrap without truncating a qualifier. */
  wrap?: boolean;
  /** Second line of text. */
  description?: ReactNode;
  /** Additional status replacing the shortcut. */
  trailing?: ReactNode;
  /** Key hints. */
  shortcut?: QuireKitMenuEntry["shortcut"];
  /** Enabled item activation. */
  onSelect?: (() => void) | undefined;
}

/** Independent switch inside a menu. */
export interface QuireMenuCheckboxItemProps extends QuireMenuItemProps {
  /** Controlled check state. */
  checked?: boolean;
  /** Initial check state. */
  defaultChecked?: boolean;
  /** Check request. */
  onCheckedChange?: (checked: boolean) => void;
}

/** Group of single choice actions. */
export interface QuireMenuRadioGroupProps extends Omit<HTMLAttributes<HTMLDivElement>, "defaultValue"> {
  /** Visible group heading. */
  label?: ReactNode;
  /** Controlled value. */
  value?: string;
  /** Initial value. */
  defaultValue?: string;
  /** Selection request. */
  onValueChange?: ((value: string) => void) | undefined;
}

/** Data driven menu tree. */
export interface QuireMenuItemsProps {
  /** Entries in display order. */
  items: readonly QuireKitMenuEntry[];
  /** Use when a parent has already resolved restrictions for the entire tree. */
  projected?: boolean;
  /** Rows of an enclosing group's level have icons, so text here starts where theirs does. */
  aligned?: boolean;
  /** Default leaf behavior. */
  closeOnSelect?: boolean | undefined;
  /** Attributes forwarded to descendants. */
  contentProps?: HTMLAttributes<HTMLDivElement> | undefined;
  /** Override the entry icon. */
  renderLeading?: ((item: QuireKitMenuEntry) => ReactNode) | undefined;
  /** One notification per enabled activation. */
  onSelect?: ((value: string) => void) | undefined;
}

/** Floating action surface. */
export interface QuireMenuProps extends Size, PortalOptions, Partial<QuireMenuItemsProps>, Omit<HTMLAttributes<HTMLDivElement>, "onSelect"> {
  /** Exit acknowledgement for adaptive placement. */
  onExitComplete?: (() => void) | undefined;
  /** Classify outside dismissal. */
  onInteractOutside?: QuirePopoverRootProps["onInteractOutside"];
  /** Intercept root dismissal when the current task is busy. */
  onEscapeKeyDown?: QuirePopoverRootProps["onEscapeKeyDown"];
  /** Single trigger accepting Ark event handlers and ref. */
  trigger?: ReactNode;
  /** Viewport origin in the absence of a trigger. */
  anchorPoint?: QuireKitMenuAnchorPoint;
  /** Accessible menu name. */
  ariaLabel?: string;
  /** Force focus onto the navigation surface. */
  initialFocus?: QuireKitMenuInitialFocus;
  /** Wrap keyboard navigation. */
  loopFocus?: boolean;
  /** Match typed label prefixes. */
  typeahead?: boolean;
  /** Preferred side. */
  placement?: NonNullable<QuirePopoverRootProps["positioning"]>["placement"];
  /** Disable to let the host place this surface. */
  positioned?: boolean;
  /** Controlled visibility. */
  open?: boolean;
  /** Initial visibility. */
  defaultOpen?: boolean;
  /** Visibility request. */
  onOpenChange?: ((open: boolean) => void) | undefined;
  /** Highlighted row. */
  onHighlightChange?: (value: string | null) => void;
}

/** A context region with a keyboard and pointer invocation target. */
export interface QuireContextMenuProps extends Omit<QuireMenuProps, "trigger"> {
  /** Accessible region name. */
  label: string;
  /** Region content. */
  trigger: ReactNode | ((state: { open: boolean; disabled: boolean }) => ReactNode);
  /** Stable trigger identity. */
  triggerId?: string;
  /** Allow the native context menu. */
  disabled?: boolean;
  /** Restore unclaimed focus to the region. */
  restoreFocus?: boolean;
}

/** Nested child with its own keyboard surface. */
export interface QuireMenuSubmenuProps extends Size, PortalOptions {
  /** Stable scope identity. */
  id?: string;
  /** Controlled visibility. */
  open?: boolean;
  /** Nested visibility request. */
  onOpenChange?: (open: boolean) => void;
  /** Direct leaf activation. */
  onSelect?: (value: string) => void;
  /** Extra trigger class. */
  triggerClass?: string;
  /** Extra surface class. */
  contentClass?: string;
  /** Label on the parent row. */
  trigger: ReactNode;
  /** Nested menu entries. */
  children?: ReactNode;
  /** Leading symbol. */
  leading?: ReactNode;
  /** Semantic action color. */
  tone?: QuireKitMenuItemTone | undefined;
  /** Reserve leading icon space. */
  inset?: boolean;
  /** Attributes for the child panel. */
  contentProps?: HTMLAttributes<HTMLDivElement> | undefined;
}

/** Mounted Ark content. */
export interface SurfaceProps extends Size, PortalOptions {
  /** Pass-through attributes. */
  contentProps?: HTMLAttributes<HTMLDivElement> | undefined;
  /** Allow a custom host position. */
  positioned?: boolean;
  /** Child layer ordinal. */
  depth: number;
  /** Surface recipe. */
  variant: "context" | "viewport" | "submenu";
  /** Whether the menu opens at a pointer and may fill the free space beside it. */
  atPointer?: boolean;
  /** Whether content can receive input. */
  open: boolean;
  /** Active keyboard surface. */
  ref?: Ref<HTMLDivElement>;
  /** Mounted entries. */
  children?: ReactNode;
}

/** Accessible group of related commands. */
export interface QuireMenuGroupProps extends HTMLAttributes<HTMLDivElement> {
  /** Group element inside the current menu. */
  ref?: Ref<HTMLDivElement> | undefined;
  /** Group heading. */
  label?: ReactNode;
  /** Reserve a column for row icons or selection marks. */
  inset?: boolean;
  /** Decorative heading content. */
  leading?: ReactNode;
  /** Secondary heading content. */
  trailing?: ReactNode;
}
