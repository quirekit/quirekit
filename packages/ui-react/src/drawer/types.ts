import type { CSSProperties, ReactNode, Ref } from "react";
import type { QuireKitActionSheetAction, QuireKitDrawerRootApi, QuireKitDrawerRootProps, QuireKitDrawerSize } from "@quirekit/ui/shared";
import type { PortalOptions } from "../providers/types";

/** A guarded drawer driven by Ark's physical drag and focus behavior. */
export interface QuireDrawerRootProps extends QuireKitDrawerRootProps {
  /** Imperative close entry using the same guard as Escape. */
  ref?: Ref<QuireKitDrawerRootApi>;
  /** Trigger and surface. */
  children?: ReactNode;
  /** Proposed visibility. */
  onOpenChange?: (open: boolean) => void;
  /** Newly chosen snap point. */
  onSnapPointChange?: (point: number | string | null) => void;
  /** Active trigger when several buttons share one surface. */
  onTriggerValueChange?: (value: string | null) => void;
  /** Completion of exit animation. */
  onExitComplete?: () => void;
}

/** Drawer surface and its task areas. */
export interface QuireDrawerContentProps extends PortalOptions {
  /** Host markers retained on the portalled drawer, including its close trigger. */
  contentAttributes?: Record<`data-${string}`, string>;
  /** Accessible title. */
  title: string;
  /** Optional task instructions. */
  description?: ReactNode;
  /** Task width or bottom panel height. */
  size?: QuireKitDrawerSize;
  /** Allow dragging the body outside guarded tasks. */
  draggable?: boolean;
  /** Show the grabber on drag-enabled surfaces. */
  showGrabber?: boolean;
  /** Show the scrim. */
  showBackdrop?: boolean;
  /** Include a close button. */
  showClose?: boolean;
  /** Override the header for custom task panels. */
  header?: ReactNode;
  /** Extra header controls. */
  headerActions?: ReactNode;
  /** Scrollable body. */
  children?: ReactNode;
  /** Fixed footer. */
  footer?: ReactNode;
  /** Disable interaction with a covered task. */
  contentInert?: boolean;
  /** Content class. */
  className?: string;
  /** Content appearance. */
  style?: CSSProperties;
  /** Scrollable region appearance. */
  bodyStyle?: CSSProperties;
}

/** A bottom drawer with grouped, guarded actions. */
export interface QuireActionSheetProps extends Pick<QuireDrawerRootProps, "open" | "defaultOpen" | "onOpenChange" | "onCloseRequest" | "finalFocusEl"> {
  /** Visible task title. */
  title: string;
  /** Optional explanation. */
  description?: string;
  /** Commands in product order. */
  actions: readonly QuireKitActionSheetAction[];
  /** Optional native opening button. */
  trigger?: ReactNode;
  /** Close after accepted selection. */
  closeOnSelect?: boolean;
  /** Lock pending tasks. */
  busy?: boolean;
  /** Failure feedback. */
  error?: string;
  /** Custom artwork. */
  renderIcon?: (action: QuireKitActionSheetAction) => ReactNode;
  /** Selected identity. */
  onSelect?: (value: string) => void;
}
