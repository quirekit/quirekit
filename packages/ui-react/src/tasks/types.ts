import type { ReactNode, Ref } from "react";
import type { QuireKitTaskApi, QuireKitTaskPanelProps, QuireKitTaskCancelReason, QuireKitResolvedTaskPresentation,
  QuireKitActionMenuProps, QuireKitActionMenuEntry, QuireKitActionDirectoryProps, QuireKitActionMenuRequest, QuireKitActionMenuActionDetails
} from "@quirekit/ui/shared";

/** Public session notifications and accessible launchers. */
export interface TaskEvents {
  /** Guarded close API. */
  ref?: Ref<QuireKitTaskApi>;
  /** Controlled visibility request. */
  onOpenChange?: (open: boolean) => void;
  /** Effective visibility after owner and host acknowledgement. */
  onVisibilityChange?: (open: boolean) => void;
  /** Uncommitted session end. */
  onCancel?: (details: { reason: QuireKitTaskCancelReason; sessionId: string }) => void;
  /** Focusable launch control. */
  trigger?: ReactNode | ((scope: { open: boolean; disabled: boolean; summary: string; presentation: QuireKitResolvedTaskPresentation | undefined }) => ReactNode);
}

/** Adaptive, focus-managed task surface. */
export interface QuireTaskPanelProps extends QuireKitTaskPanelProps, TaskEvents {
  /** Task-owned content. */
  children?: ReactNode;
  /** Pinned controls. */
  footer?: ReactNode;
  /** Request parent page. */
  onBack?: () => void;
  /** Mounted panel identity. */
  onContentElementChange?: (element: HTMLElement | null) => void;
}

/** Action directory level. */
export interface QuireActionDirectoryProps extends QuireKitActionDirectoryProps {
  /** Filtering request. */
  onQueryChange?: (query: string) => void;
  /** One enabled row was chosen. */
  onActivate?: (value: string) => void;
  /** Row artwork. */
  renderIcon?: ((entry: QuireKitActionMenuEntry) => ReactNode) | undefined;
}

/** Adaptive command tree. */
export interface QuireActionMenuProps extends QuireKitActionMenuProps, TaskEvents {
  /** Successful command and ancestor path. */
  onAction?: (details: QuireKitActionMenuActionDetails) => void;
  /** Current command failure. */
  onError?: (details: { request: QuireKitActionMenuRequest; error: unknown }) => void;
  /** Row artwork. */
  renderIcon?: (entry: QuireKitActionMenuEntry) => ReactNode;
  /** Additional context menu region. */
  context?: ReactNode;
}
