import type { ComponentPropsWithRef, HTMLAttributes, MouseEvent, KeyboardEvent, ComponentType, ReactNode } from "react";
import type {
  QuireKitToolbarEntry, QuireKitToolbarRow, QuireKitToolbarSizing, QuireKitToolbarMode, QuireKitToolbarPopup,
  QuireKitToolbarPopupPresentation, QuireKitToolbarExecuteEvent, QuireKitToolbarOpenChangeEvent, QuireKitToolbarSplitOverlay,
  QuireKitToolbarDirection, QuireKitToolbarOrientation, QuireKitToolbarToggleState, QuireKitToolbarVariant,
  QuireKitToolbarAlignment, QuireKitToolbarScrollbar
} from "@quirekit/ui/shared";

/** Single-row or vertical toolbar with a single keyboard tab stop. */
export interface QuireToolbarProps extends Omit<HTMLAttributes<HTMLDivElement>, "onSelect" | "onToggle"> {
  /** Accessible name for this toolbar. */
  label: string;
  /** Single row of configured controls. */
  items?: readonly QuireKitToolbarEntry[];
  /** Explicit rows share one focus scope. */
  rows?: readonly QuireKitToolbarRow[];
  /** Host renderers by key. */
  renderers?: QuireKitToolbarRenderers | undefined;
  /** Opaque host context. */
  context?: unknown;
  /** Touch policy. */
  mode?: QuireKitToolbarMode;
  /** Secondary control placement. */
  popupPresentation?: QuireKitToolbarPopupPresentation;
  /** Overflow panel target. */
  overflowPortalTarget?: string | HTMLElement;
  /** Restore focus when overflow closes. */
  overflowRestoreFocus?: boolean;
  /** Sizing policy. */
  sizing?: QuireKitToolbarSizing;
  /** Wrapping width in control units. */
  unitsPerRow?: number;
  /** Custom item fallback. */
  renderItem?: ((scope: QuireKitToolbarRendererScope) => ReactNode) | undefined;
  /** Popup content fallback. */
  renderContent?: ((scope: QuireKitToolbarRendererScope) => ReactNode) | undefined;
  /** One accepted intent. */
  onExecute?: (event: QuireKitToolbarExecuteEvent) => void;
  /** Popup transition request. */
  onOpenChange?: ((event: QuireKitToolbarOpenChangeEvent) => void) | undefined;
  /** Overflow request and trigger. */
  onOverflowOpenChange?: (open: boolean, trigger: HTMLElement | null) => void;
  /** Mounted overflow surface. */
  onOverflowContentElementChange?: (node: HTMLElement | null) => void;
  /** Non-toggle shorthand. */
  onSelect?: (value: string) => void;
  /** Toggle shorthand. */
  onToggle?: (value: string, pressed: boolean) => void;
  /** Layout and owned arrow keys. */
  orientation?: QuireKitToolbarOrientation;
  /** Override inherited writing direction. */
  dir?: QuireKitToolbarDirection;
  /** Wrap arrow navigation. */
  loopFocus?: boolean;
  /** Keep the editor focused on primary mouse press. */
  preserveFocus?: boolean;
  /** Surface treatment. */
  variant?: QuireKitToolbarVariant;
  /** Inline alignment. */
  align?: QuireKitToolbarAlignment;
  /** Behavior in a narrow host. */
  overflow?: "scroll" | "visible" | "collapse" | "menu";
  /** Scrollbar visibility. */
  scrollbar?: QuireKitToolbarScrollbar;
}

/** A named group in the toolbar's keyboard scope. */
export interface QuireToolbarGroupProps extends HTMLAttributes<HTMLDivElement> {
  /** Accessible group name. */
  label: string;
}

/** Toolbar action with managed keyboard focus and a tooltip. */
export interface QuireToolbarActionProps extends Omit<ComponentPropsWithRef<"button">, "title" | "tabIndex"> {
  /** Accessible name and fallback tooltip. */
  label: string;
  /** Optional visible label. */
  text?: string | undefined;
  /** Tooltip override or suppression. */
  tooltip?: string | false | undefined;
  /** Display-only shortcut. */
  shortcut?: readonly string[] | undefined;
  /** Explanation while disabled. */
  disabledReason?: string | undefined;
  /** Optional external description id. */
  describedBy?: string | undefined;
  /** Enabled activation from keyboard or pointer. */
  onActivate?: (event: MouseEvent<HTMLButtonElement>) => void;
}

/** Toggle with controlled or local pressed state. */
export interface QuireToolbarToggleProps extends Omit<QuireToolbarActionProps, "onActivate"> {
  /** Controlled value including a mixed selection. */
  pressed?: QuireKitToolbarToggleState;
  /** Initial local value. */
  defaultPressed?: QuireKitToolbarToggleState;
  /** Proposed next value. */
  onPressedChange?: (pressed: boolean) => void;
  /** Activation after computing the next state. */
  onActivate?: (pressed: boolean, event: MouseEvent<HTMLButtonElement>) => void;
}

/** Renderer command surface scoped to one entry. */
export interface QuireKitToolbarRendererScope {
  /** Current entry including host metadata and parameters. */
  readonly item: QuireKitToolbarEntry;
  /** Stable ancestry within the configured toolbar. */
  readonly path: readonly string[];
  /** Host-owned state snapshot or services; Toolbar never interprets it. */
  readonly context: unknown;
  /** Effective availability, including enclosing groups. */
  readonly disabled: boolean;
  /** Current popup state. */
  readonly expanded: boolean;
  /** Request a popup transition. @param expanded - Requested state. */
  readonly setExpanded: (expanded: boolean) => void;
  /** Request execution. @param payload - Command parameters, defaulting to item.payload. @param nativeEvent - Original native field or action activation. */
  readonly execute: (payload?: unknown, nativeEvent?: Event) => void;
}

export type QuireKitToolbarRenderers = Readonly<Record<string, ComponentType<{ scope: QuireKitToolbarRendererScope }>>>;
export type QuireKitToolbarProps = QuireToolbarProps;

/** Button opening a toolbar popup or external disclosure. */
export interface QuireToolbarDisclosureProps extends Omit<QuireToolbarActionProps, "onActivate"> {
  /** Current popup state. */
  expanded?: boolean;
  /** Initial popup state. */
  defaultExpanded?: boolean;
  /** Requested visibility. */
  onExpandedChange?: (next: boolean) => void;
  /** Disable when a wrapping machine already handles clicks. */
  toggleOnClick?: boolean;
  /** Accessible popup role. */
  popup?: QuireKitToolbarPopup | false;
  /** Controlled region. */
  controls?: string | undefined;
  /** Show a chevron or supply custom artwork. */
  indicator?: ReactNode;
  /** Direct activation. */
  onActivate?: (next: boolean, event: MouseEvent<HTMLButtonElement> | KeyboardEvent<HTMLButtonElement>) => void;
}

/** Text selector within the toolbar. */
export interface QuireToolbarSelectorProps extends QuireToolbarDisclosureProps {
  /** Current displayed value. */
  text: string;
}
export type QuireToolbarColorPickerDisclosureProps = Omit<QuireToolbarActionProps, "text" | "onActivate">;

/** Compact form control in the toolbar. */
export interface QuireToolbarFieldProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** Accessible field name. */
  label: string;
  /** Tooltip eligibility. */
  disabled?: boolean;
  /** Hover text. */
  tooltip?: string | false;
  /** Unavailable explanation. */
  disabledReason?: string;
  /** Suppress tooltip during popup interaction. */
  expanded?: boolean;
  /** Intrinsic width. */
  width?: string;
  /** Control and recommended size. */
  children: ReactNode | ((scope: { size: "sm" }) => ReactNode);
}

/** Independent action and disclosure targets. */
export interface QuireToolbarSplitButtonProps extends Omit<HTMLAttributes<HTMLDivElement>, "onAction" | "onClick"> {
  /** Group label. */
  label: string;
  /** Action name. */
  actionLabel: string;
  /** Disclosure name. */
  disclosureLabel: string;
  /** Action hover text. */
  actionTooltip?: string | false | undefined;
  /** Disclosure hover text. */
  disclosureTooltip?: string | false | undefined;
  /** Unavailable explanation. */
  disabledReason?: string | undefined;
  /** Optional action text. */
  text?: string | undefined;
  /** Optional action toggle state. */
  pressed?: QuireKitToolbarToggleState | undefined;
  /** Popup role. */
  popup?: QuireKitToolbarPopup;
  /** Built-in or external popup. */
  overlay?: QuireKitToolbarSplitOverlay;
  /** Controlled element. */
  controls?: string;
  /** Primary action type. */
  type?: "button" | "submit" | "reset";
  /** Disable both targets. */
  disabled?: boolean;
  /** Disable only the main action. */
  actionDisabled?: boolean | undefined;
  /** Disable only the disclosure. */
  disclosureDisabled?: boolean | undefined;
  /** Description reference. */
  actionDescribedBy?: string;
  /** Popup description reference. */
  disclosureDescribedBy?: string;
  /** Controlled disclosure state. */
  expanded?: boolean;
  /** Initial disclosure state. */
  defaultExpanded?: boolean;
  /** Requested disclosure state. */
  onExpandedChange?: (open: boolean) => void;
  /** Accepted primary action. */
  onAction?: (event: MouseEvent<HTMLButtonElement>) => void;
  /** Secondary target activation. */
  onDisclosure?: (open: boolean) => void;
  /** Custom secondary target. */
  disclosure?: ReactNode;
  /** Custom indicator. */
  indicator?: ReactNode;
  /** Menu rows or popover content. */
  overlayContent?: ReactNode;
  /** Rich action feedback. */
  renderActionTooltip?: () => ReactNode;
}

export type ToolbarConfig = Pick<QuireToolbarProps, "context" | "renderers" | "renderItem" | "renderContent" | "onOpenChange" | "onExecute" | "popupPresentation" | "sizing"> & {
  mobile: boolean; labels: boolean; units: boolean; Toolbar: ComponentType<QuireToolbarProps>;
};
