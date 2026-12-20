import type {
  QuireKitScrollAreaAxis, QuireKitScrollAreaEdge, QuireKitScrollAreaPosition, QuireKitScrollAreaSize,
  QuireKitScrollAreaVisibility, QuireKitSplitterHandle, QuireKitSplitterHandleSize, QuireKitSplitterHandleSlotProps,
  QuireKitSplitterHandleVariant, QuireKitSplitterOrientation, QuireKitSplitterPanel, QuireKitSplitterPanelChangeDetails,
  QuireKitSplitterPanelSlotProps, QuireKitSplitterResizeDetails
} from "@quirekit/ui/shared";
import type { HTMLAttributes, ReactNode, Ref } from "react";

/** Imperative access to the native scrolling viewport. */
export interface QuireScrollAreaHandle {
  /** Current viewport, or null when detached. */
  getViewportElement: () => HTMLElement | null;
  /** Scroll to native coordinates. */
  scrollTo: (details: ScrollToOptions) => void;
  /** Scroll to a content edge, smoothly by default. */
  scrollToEdge: (edge: QuireKitScrollAreaEdge, behavior?: ScrollBehavior) => void;
}

/** Native scrolling viewport with independently drawn tracks. */
export interface QuireScrollAreaProps extends Omit<HTMLAttributes<HTMLDivElement>, "onScroll"> {
  /** Host access to measurements and scrolling commands. */
  ref?: Ref<QuireScrollAreaHandle>;
  /** Axes with custom scrollbars. */
  axis?: QuireKitScrollAreaAxis;
  /** Always show overflowing tracks, or reveal on interaction. */
  scrollbarVisibility?: QuireKitScrollAreaVisibility;
  /** Thickness of the tracks. */
  size?: QuireKitScrollAreaSize;
  /** Giving a label creates a focusable region. */
  label?: string;
  /** Additional classes on the scrollable viewport. */
  viewportClass?: string;
  /** Additional classes on its content. */
  contentClass?: string;
  /** Current coordinates after each native scroll. */
  onScroll?: (position: QuireKitScrollAreaPosition) => void;
}

/** Resizable panel group with optional declarative size ownership. */
export interface QuireSplitterProps extends Omit<HTMLAttributes<HTMLDivElement>, "children" | "onResize"> {
  /** Imperative sizing and collapse commands. */
  ref?: Ref<QuireKitSplitterHandle>;
  /** Accessible panel group name. */
  label: string;
  /** Stable panel metadata and constraints. */
  panels: readonly QuireKitSplitterPanel[];
  /** Controlled percentages in DOM order. */
  size?: number[];
  /** Initial panel percentages. */
  defaultSize?: number[];
  /** Requested controlled percentages. */
  onSizeChange?: (size: number[]) => void;
  /** Direction of panel placement and keyboard resizing. */
  orientation?: QuireKitSplitterOrientation;
  /** Number of percentage points per keyboard step. */
  keyboardResizeBy?: number;
  /** Visual handle thickness. */
  handleSize?: QuireKitSplitterHandleSize;
  /** Handle appearance, independent of the hit area. */
  handleVariant?: QuireKitSplitterHandleVariant;
  /** Disable the resize triggers. */
  disabled?: boolean;
  /** Draw a border around the panel group. */
  bordered?: boolean;
  /** The first resize in a gesture or command. */
  onResizeStart?: () => void;
  /** Latest size and active pointer trigger. */
  onResize?: (details: QuireKitSplitterResizeDetails) => void;
  /** Final size after a resize. */
  onResizeEnd?: (details: QuireKitSplitterResizeDetails) => void;
  /** A panel entered the collapsed state. */
  onCollapse?: (details: QuireKitSplitterPanelChangeDetails) => void;
  /** A panel left the collapsed state. */
  onExpand?: (details: QuireKitSplitterPanelChangeDetails) => void;
  /** Render each resizable region. */
  renderPanel?: (context: QuireKitSplitterPanelSlotProps) => ReactNode;
  /** Render the indicator of the resize trigger. */
  renderHandle?: (context: QuireKitSplitterHandleSlotProps) => ReactNode;
}
