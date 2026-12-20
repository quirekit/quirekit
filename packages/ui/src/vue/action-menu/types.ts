import type { QuireKitActionMenuActionDetails, QuireKitActionMenuRequest } from "../../components/action-menu";
import type { QuireKitTaskCancelReason } from "../../components/task";

/** Single notification owner supplied by the public component. */
export interface ActionMenuCallbacks {
  /** @param open - Requested controlled state. */
  updateOpen(open: boolean): void;
  /** @param open - Actual effective session state. */
  openChange(open: boolean): void;
  /** @param details - Actual cancellation source and session. */
  cancel(details: { readonly reason: QuireKitTaskCancelReason; readonly sessionId: string }): void;
  /** @param details - Successful command notification. */
  action(details: QuireKitActionMenuActionDetails): void;
  /** @param details - Host-visible error for the current request. */
  error(details: { readonly error: unknown; readonly request: QuireKitActionMenuRequest }): void;
}

/** Bottom view snapshot retained by the path owner. */
export interface ActionMenuView {
  /** Complete parent query; omitted by directories without search. */
  readonly query?: string;
  /** Scroll offset of the current directory body. */
  readonly scrollTop: number;
  /** Action that should regain focus on return. */
  readonly focusedValue: string | null;
}

/** Private bottom presentation handle. */
export interface ActionMenuBottomApi {
  /** @returns Current directory scroll and action focus. */
  captureView(): ActionMenuView;
  /** @param view - Previous directory view. @returns Completion after the directory renders and focus is restored. */
  restoreView(view: ActionMenuView): Promise<void>;
}
