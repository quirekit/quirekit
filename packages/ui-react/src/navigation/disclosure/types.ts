import type {
  QuireKitAccordionItem, QuireKitAccordionOrientation, QuireKitAccordionSize, QuireKitAccordionVariant,
  QuireKitCollapsibleSize, QuireKitCollapsibleTriggerVariant, QuireKitCollapsibleVariant,
  QuireKitTabsActivationMode, QuireKitTabsItem, QuireKitTabsOrientation, QuireKitTabsSize
} from "@quirekit/ui/shared";
import type { ComponentPropsWithRef, MouseEvent, ReactNode } from "react";

/** Common panel lifetime options, separate from which panels are currently shown. */
interface PanelProps extends Omit<ComponentPropsWithRef<"div">, "children" | "defaultValue" | "id"> {
  /** Stable component identifier used by the generated accessibility links. */
  id?: string;
  /** Defer mounting until the panel first becomes visible. */
  lazyMount?: boolean;
  /** Discard panel contents when hidden. */
  unmountOnExit?: boolean;
}

/** A named set of linked tab buttons and optional panels. */
export interface QuireTabsProps extends PanelProps {
  /** Accessible tab list name. */
  label: string;
  /** Tabs in keyboard order. */
  items: readonly QuireKitTabsItem[];
  /** Controlled tab identity. */
  value?: string;
  /** Initial tab, falling back to the first enabled item. */
  defaultValue?: string;
  /** Requested tab identity. */
  onValueChange?: (value: string) => void;
  /** Show built-in panels, or reference external panels via panelId. */
  renderPanels?: boolean;
  /** Wrap horizontal triggers, highlighting the selected item instead of an indicator. */
  wrap?: boolean;
  /** Explicit activation, including re-selecting the current tab. */
  onTriggerClick?: (value: string, event: MouseEvent<HTMLButtonElement>) => void;
  /** A close request from the button, middle click or Delete; remove the item to complete it and select its neighbour. */
  onClose?: (value: string) => void;
  /** Inset for built-in panel content. */
  contentPadding?: "default" | "none";
  /** Layout and keyboard axis. */
  orientation?: QuireKitTabsOrientation;
  /** Tab button height. */
  size?: QuireKitTabsSize;
  /** Select on focus or explicit activation. */
  activationMode?: QuireKitTabsActivationMode;
  /** Wrap at either end of the list. */
  loopFocus?: boolean;
  /** Custom content inside each tab button. */
  renderTrigger?: (item: QuireKitTabsItem, selected: boolean) => ReactNode;
  /** Custom panel contents. */
  renderContent?: (item: QuireKitTabsItem, selected: boolean) => ReactNode;
}

/** A labelled collection of expandable sections. */
export interface QuireAccordionProps extends PanelProps {
  /** Accessible name for the collection. */
  label: string;
  /** Sections in display order. */
  items: readonly QuireKitAccordionItem[];
  /** Controlled expanded identities. */
  value?: string[];
  /** Initially expanded identities. */
  defaultValue?: string[];
  /** Requested expanded identities. */
  onValueChange?: (value: string[]) => void;
  /** Allow more than one section to remain open. */
  multiple?: boolean;
  /** Permit closing the only expanded section. */
  collapsible?: boolean;
  /** Section layout and keyboard axis. */
  orientation?: QuireKitAccordionOrientation;
  /** Trigger size. */
  size?: QuireKitAccordionSize;
  /** Section border treatment. */
  variant?: QuireKitAccordionVariant;
  /** Disable every section. */
  disabled?: boolean;
  /** Custom content inside the heading. */
  renderTrigger?: (item: QuireKitAccordionItem, expanded: boolean) => ReactNode;
  /** Custom disclosure mark. */
  renderIndicator?: (item: QuireKitAccordionItem, expanded: boolean) => ReactNode;
  /** Custom section body. */
  renderContent?: (item: QuireKitAccordionItem, expanded: boolean) => ReactNode;
}

/** A single disclosure with its own focus return target. */
export interface QuireCollapsibleProps extends PanelProps {
  /** Visible trigger title. */
  title: string;
  /** Secondary text under the title. */
  description?: string;
  /** Controlled visibility. */
  open?: boolean;
  /** Initial visibility. */
  defaultOpen?: boolean;
  /** Requested visibility. */
  onOpenChange?: (open: boolean) => void;
  /** Trigger size. */
  size?: QuireKitCollapsibleSize;
  /** Container border treatment. */
  variant?: QuireKitCollapsibleVariant;
  /** Trigger background treatment. */
  triggerVariant?: QuireKitCollapsibleTriggerVariant;
  /** Chevron position relative to the heading. */
  indicatorPlacement?: "end" | "inline";
  /** Disable the trigger. */
  disabled?: boolean;
  /** Replace the trigger title. */
  trigger?: ReactNode;
  /** Disclosure content. */
  children?: ReactNode;
}
