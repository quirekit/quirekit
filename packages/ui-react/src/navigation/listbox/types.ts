import type {
  QuireKitListDensity, QuireKitListboxGroup, QuireKitListboxHighlightChangeDetails, QuireKitListboxItem,
  QuireKitListboxItemSlotProps, QuireKitListboxLayout, QuireKitListboxSelectionMode, QuireKitListboxValueChangeDetails
} from "@quirekit/ui/shared";
import type { ComponentPropsWithRef, ReactNode } from "react";

/** A named list or grid with independent selection and keyboard highlight. */
export interface QuireListboxProps extends Omit<ComponentPropsWithRef<"div">, "children" | "defaultValue" | "onSelect"> {
  /** Visible or visually hidden label. */
  label: string;
  /** Current visible items. Values are unique, stable identifiers. */
  items: readonly QuireKitListboxItem[];
  /** Controlled selection including temporarily filtered values. */
  value?: readonly string[];
  /** Initial uncontrolled selection. */
  defaultValue?: readonly string[];
  /** Requested selection and known items in the selection. */
  onValueChange?: (value: string[], details: QuireKitListboxValueChangeDetails) => void;
  /** Controlled keyboard candidate or null to clear. */
  highlightedValue?: string | null;
  /** Initial candidate, falling back to the first enabled selected item. */
  defaultHighlightedValue?: string | null;
  /** A new keyboard candidate, independent of committed selection. */
  onHighlightChange?: (value: string | null, details: QuireKitListboxHighlightChangeDetails) => void;
  /** Explicit activation in single mode, even when selecting the same value. */
  onSelect?: (value: string) => void;
  /** Single, multiple or extended selection. */
  selectionMode?: QuireKitListboxSelectionMode;
  /** Linear list or two-dimensional grid. */
  layout?: QuireKitListboxLayout;
  /** Required positive integer for grid navigation. */
  columnCount?: number;
  /** Maximum CSS height of the scrolling choices, excluding the label. */
  maxHeight?: string | undefined;
  /** Item spacing. */
  density?: QuireKitListDensity;
  /** Disable all item activation. */
  disabled?: boolean;
  /** Wrap navigation within the current axis. */
  loopFocus?: boolean;
  /** Type characters to locate an option. */
  typeahead?: boolean;
  /** Commit the value while navigating by keyboard. */
  selectOnHighlight?: boolean;
  /** Permit clearing a selection. */
  deselectable?: boolean;
  /** Prevent the select-all shortcut. */
  disallowSelectAll?: boolean;
  /** Keep an accessible label without taking up visual space. */
  hideLabel?: boolean;
  /** Additional classes on options. */
  itemClass?: string;
  /** Additional classes on the listbox. */
  contentClass?: string;
  /** Option contents inside the existing focus and selection owner. */
  renderItem?: (context: QuireKitListboxItemSlotProps) => ReactNode;
  /** Replace each group's visible label. */
  renderGroupLabel?: (group: QuireKitListboxGroup) => ReactNode;
  /** Replace the localized empty state. */
  empty?: ReactNode;
}
