import type {
  QuireKitCandidateListProps, QuireKitEmojiItem, QuireKitEmojiPickerProps, QuireKitPresetGalleryItem, QuireKitPresetGalleryItemSlotProps
} from "@quirekit/ui/shared";
import type { ComponentPropsWithRef, DragEvent, HTMLAttributes, ReactNode } from "react";

/** Suggestions that keep keyboard ownership with an external editor or input. */
export interface QuireCandidateListProps extends QuireKitCandidateListProps,
  Omit<ComponentPropsWithRef<"div">, "id" | "children" | "onSelect"> {
  /** Enabled choice activated by the pointer. */
  onSelect?: (key: string) => void;
}

/** Single-selection cards or a compact grid of named icons. */
export interface QuirePresetGalleryProps extends Omit<HTMLAttributes<HTMLDivElement>, "defaultValue" | "children" | "onSelect"> {
  /** Accessible name of the grid or group. */
  label: string;
  /** Maintain the accessible name without rendering a visible heading. */
  hideLabel?: boolean;
  /** Cards expose text and descriptions. Icons use visually hidden labels and tooltips. */
  presentation?: "cards" | "icons";
  /** Options in display order, each with a stable value. */
  items: readonly QuireKitPresetGalleryItem[];
  /** Controlled selection, null to clear. */
  value?: string | null;
  /** Initial selection for an uncontrolled gallery. */
  defaultValue?: string | null;
  /** Controlled keyboard candidate independent of the selection. */
  highlightedValue?: string | null;
  /** Requested selection change. */
  onValueChange?: (value: string | null) => void;
  /** Explicit activation including a repeated choice. */
  onSelect?: (value: string) => void;
  /** Keyboard focus or pointer highlight changed. */
  onHighlightChange?: (value: string | null) => void;
  /** Disable all selection targets. */
  disabled?: boolean;
  /** Upper bound for the responsive CSS grid. */
  maxColumns?: number;
  /** Maximum CSS height of the scrolling choices, excluding the label. */
  maxHeight?: string | undefined;
  /** Keep empty columns so switching short groups preserves the size of each card. */
  reserveColumns?: boolean;
  /** CSS length used by the grid to determine how many columns fit. */
  minItemWidth?: string;
  /** Allow dragging enabled cards in the layout with actions. */
  itemDraggable?: boolean;
  /** Called with the drag event and the preset value so the host can populate dataTransfer. */
  onItemDragstart?: (event: DragEvent<HTMLButtonElement>, value: string) => void;
  /** Decorative content for an item's preview. */
  renderPreview?: (state: QuireKitPresetGalleryItemSlotProps) => ReactNode;
  /** Independent controls next to the selection button in card mode. */
  renderActions?: (state: QuireKitPresetGalleryItemSlotProps) => ReactNode;
  /** Replacement for the localized empty state. */
  empty?: ReactNode;
}

/** Localized Unicode search and category browsing with host-owned shortcuts. */
export interface QuireEmojiPickerProps extends Omit<QuireKitEmojiPickerProps, "modelValue">,
  Omit<ComponentPropsWithRef<"section">, "defaultValue" | "children" | "onSelect"> {
  /** Exact selected Unicode sequence, null to clear. */
  value?: string | null;
  /** Initial selection when the host does not control value. */
  defaultValue?: string | null;
  /** Selected sequence, including repeated requests to insert the same emoji. */
  onValueChange?: (value: string) => void;
  /** Activated catalog item including its category and keywords. */
  onSelect?: (item: QuireKitEmojiItem) => void;
}
