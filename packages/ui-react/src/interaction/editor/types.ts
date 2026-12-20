import type {
  CreateQuireSelectionGestureOptions, CreateQuireSelectionHandlesOptions, QuireBlockHandlePresentation, QuireTableSize,
  QuireTableSizePickerProps as TableSizeOptions
} from "@quirekit/ui/shared";
import type { HTMLAttributes, Ref } from "react";
import type { QuireButtonProps } from "../../button/types";

/** Host-owned block interactions with the shared fixed-size type mark. */
export interface QuireBlockHandleProps extends QuireBlockHandlePresentation,
  Omit<QuireButtonProps, "children" | "color" | "size" | "variant" | "block" | "leading" | "trailing"> {}

/** Imperative cancellation when the host invalidates document targets. */
export interface QuireSelectionHandle {
  /** End the active gesture without changing the host's committed selection. */
  cancel: () => void;
}

/** Hold and drag on a host-owned selection surface. */
export interface QuireSelectionGestureProps extends Omit<CreateQuireSelectionGestureOptions, "target">,
  Omit<HTMLAttributes<HTMLDivElement>, keyof CreateQuireSelectionGestureOptions> {
  /** Access cancellation without taking over the native target. */
  ref?: Ref<QuireSelectionHandle>;
}

/** Controlled geometry, localized endpoint handles and physical pointer callbacks. */
export interface QuireSelectionHandlesProps extends Omit<CreateQuireSelectionHandlesOptions, "ownerDocument" | "messages">,
  Omit<HTMLAttributes<HTMLDivElement>, keyof CreateQuireSelectionHandlesOptions | "children"> {
  /** Cancel drag or long press when changing the document. */
  ref?: Ref<QuireSelectionHandle>;
}

/** Quick grid and custom table-size form. */
export interface QuireTableSizePickerProps extends TableSizeOptions, Omit<HTMLAttributes<HTMLElement>, "children" | "onSelect"> {
  /** Validated one-based row and column counts. */
  onSelect?: (size: QuireTableSize) => void;
  /** Escape requested by keyboard. */
  onCancel?: () => void;
}
